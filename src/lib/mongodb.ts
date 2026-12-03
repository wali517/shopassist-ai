import mongoose from 'mongoose';

const SAFE_CONFIG_ERROR =
  'Missing or invalid MONGODB_URI environment variable. Set a valid mongodb:// or mongodb+srv:// connection string.';

export function sanitizeMongoError(err: unknown): Error {
  const message = err instanceof Error ? err.message : String(err || 'MongoDB connection failed');
  const redacted = message.replace(/(mongodb(?:\+srv)?:\/\/)([^@\s/]+)@/gi, '$1***:***@');
  const safeErr = new Error(redacted);
  if (err instanceof Error && err.name) {
    safeErr.name = err.name;
  }
  return safeErr;
}

export function getMongoUri(): string {
  const raw = process.env.MONGODB_URI;
  const cleaned = (raw || '')
    .trim()
    .replace(/^MONGODB_URI\s*=\s*/i, '')
    .replace(/^['"]|['"]$/g, '')
    .trim();

  if (!cleaned || (!cleaned.startsWith('mongodb://') && !cleaned.startsWith('mongodb+srv://'))) {
    throw new Error(SAFE_CONFIG_ERROR);
  }

  if (/\s/.test(cleaned)) {
    throw new Error(SAFE_CONFIG_ERROR);
  }

  const withoutScheme = cleaned.replace(/^mongodb(?:\+srv)?:\/\//i, '');
  const authorityAndPath = withoutScheme.split(/[/?]/)[0] || '';
  const hostPart = authorityAndPath.includes('@')
    ? authorityAndPath.slice(authorityAndPath.lastIndexOf('@') + 1)
    : authorityAndPath;

  if (!hostPart || hostPart.startsWith(':') || hostPart.endsWith(':')) {
    throw new Error(SAFE_CONFIG_ERROR);
  }

  return cleaned;
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  uri: string | null;
  listenersAttached?: boolean;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? {
  conn: null,
  promise: null,
  uri: null,
  listenersAttached: false,
};
global.mongooseCache = cached;

function attachConnectionListeners(): void {
  if (cached.listenersAttached) return;
  cached.listenersAttached = true;

  mongoose.connection.on('disconnected', () => {
    cached.conn = null;
    cached.promise = null;
  });

  mongoose.connection.on('error', () => {
    cached.conn = null;
    cached.promise = null;
  });
}

export async function connectDB(): Promise<typeof mongoose> {
  const uri = getMongoUri();
  const readyState = mongoose.connection.readyState;

  if (cached.conn && readyState === 1 && cached.uri === uri) {
    return cached.conn;
  }

  // Clear stale cache/promise if disconnected (0), disconnecting (3), or URI changed
  if ((readyState !== 1 && readyState !== 2) || cached.uri !== uri) {
    cached.conn = null;
    cached.promise = null;
  }

  if (!cached.promise) {
    attachConnectionListeners();
    cached.uri = uri;
    cached.promise = mongoose.connect(uri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      minPoolSize: 0,
    });
  }

  try {
    const conn = await cached.promise;
    if (mongoose.connection.readyState !== 1) {
      cached.conn = null;
      cached.promise = null;
      throw new Error('MongoDB connection is not ready after connect attempt.');
    }
    cached.conn = conn;
    return conn;
  } catch (err) {
    cached.promise = null;
    cached.conn = null;
    cached.uri = null;
    throw sanitizeMongoError(err);
  }
}

export default connectDB;
