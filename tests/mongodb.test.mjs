import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import mongoose from 'mongoose';
import { connectDB, getMongoUri, sanitizeMongoError } from '../.test-dist/mongodb.js';

function readDevMongoUriFromEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return null;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (key === 'MONGODB_URI') {
      return trimmed.slice(eq + 1).trim();
    }
  }
  return null;
}

const DEV_MONGO_URI = process.env.MONGODB_URI || readDevMongoUriFromEnvLocal();

async function resetMongooseState() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (global.mongooseCache) {
    global.mongooseCache.conn = null;
    global.mongooseCache.promise = null;
    global.mongooseCache.uri = null;
  }
}

test('1. Missing MONGODB_URI throws safe configuration error', async () => {
  await resetMongooseState();
  const prev = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;
  try {
    assert.throws(() => getMongoUri(), /Missing or invalid MONGODB_URI/);
    await assert.rejects(() => connectDB(), /Missing or invalid MONGODB_URI/);
  } finally {
    if (prev !== undefined) process.env.MONGODB_URI = prev;
  }
});

test('2. Empty MONGODB_URI throws safe configuration error', async () => {
  await resetMongooseState();
  const prev = process.env.MONGODB_URI;
  process.env.MONGODB_URI = '   ';
  try {
    assert.throws(() => getMongoUri(), /Missing or invalid MONGODB_URI/);
    await assert.rejects(() => connectDB(), /Missing or invalid MONGODB_URI/);
  } finally {
    if (prev !== undefined) process.env.MONGODB_URI = prev;
    else delete process.env.MONGODB_URI;
  }
});

test('3. Invalid URI scheme or malformed URI throws safe configuration error', async () => {
  await resetMongooseState();
  const prev = process.env.MONGODB_URI;
  const invalidValues = [
    'http://localhost:27017/test',
    'postgres://user:pass@localhost:5432/db',
    'mongodb://',
    'mongodb+srv://',
    'mongodb://user:pass@',
    'mongodb://host with spaces/db',
  ];
  try {
    for (const val of invalidValues) {
      process.env.MONGODB_URI = val;
      assert.throws(() => getMongoUri(), /Missing or invalid MONGODB_URI/, `Expected rejection for ${val}`);
    }
  } finally {
    if (prev !== undefined) process.env.MONGODB_URI = prev;
    else delete process.env.MONGODB_URI;
  }
});

test('sanitizeMongoError redacts credentials from error messages', () => {
  const err = sanitizeMongoError(new Error('Failed to connect to mongodb+srv://secretuser:secretpass@cluster0.example.net/db'));
  assert.doesNotMatch(err.message, /secretuser/);
  assert.doesNotMatch(err.message, /secretpass/);
  assert.match(err.message, /\*\*\*:\*\*\*@cluster0\.example\.net/);
});

test('4. Validly formatted but unreachable MongoDB URI rejects cleanly and clears cache', async () => {
  await resetMongooseState();
  const prev = process.env.MONGODB_URI;
  // Use a closed local port with short timeout via query param so test finishes fast
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27999/ShopAssistAITest?serverSelectionTimeoutMS=500&connectTimeoutMS=500';
  try {
    await assert.rejects(() => connectDB());
    assert.equal(global.mongooseCache?.promise, null);
    assert.equal(global.mongooseCache?.conn, null);
  } finally {
    await resetMongooseState();
    if (prev !== undefined) process.env.MONGODB_URI = prev;
    else delete process.env.MONGODB_URI;
  }
});

test(
  '5-9. Live dev MongoDB: connect, concurrent requests, reuse, retry after failure, and reconnect after disconnect',
  { skip: !DEV_MONGO_URI },
  async () => {
    const prev = process.env.MONGODB_URI;
    try {
      // 8. Failed connection followed by a successful retry
      await resetMongooseState();
      process.env.MONGODB_URI = 'mongodb://127.0.0.1:27999/ShopAssistAITest?serverSelectionTimeoutMS=500&connectTimeoutMS=500';
      await assert.rejects(() => connectDB());

      // Now set real dev URI and retry
      process.env.MONGODB_URI = DEV_MONGO_URI;
      const firstConn = await connectDB();
      assert.equal(firstConn.connection.readyState, 1);

      // 7. Connection reuse
      const reusedConn = await connectDB();
      assert.equal(reusedConn, firstConn);
      assert.equal(reusedConn.connection.readyState, 1);

      // 9. Disconnection followed by reconnection
      await mongoose.disconnect();
      assert.equal(mongoose.connection.readyState, 0);
      const reconnected = await connectDB();
      assert.equal(reconnected.connection.readyState, 1);

      // 6. Concurrent connection requests share a single in-flight promise
      await resetMongooseState();
      const [c1, c2, c3] = await Promise.all([connectDB(), connectDB(), connectDB()]);
      assert.equal(c1.connection.readyState, 1);
      assert.equal(c1, c2);
      assert.equal(c2, c3);
    } finally {
      await resetMongooseState();
      if (prev !== undefined) process.env.MONGODB_URI = prev;
      else delete process.env.MONGODB_URI;
    }
  }
);
