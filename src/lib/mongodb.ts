import mongoose from 'mongoose';

function getMongoUri(): string {
  const raw = process.env.MONGODB_URI;
  const cleaned = (raw || '')
    .trim()
    .replace(/^MONGODB_URI\s*=\s*/i, '')
    .replace(/^['"]|['"]$/g, '')
    .trim();

  if (!cleaned || (!cleaned.startsWith('mongodb://') && !cleaned.startsWith('mongodb+srv://'))) {
    throw new Error(
      'Missing or invalid MONGODB_URI environment variable. Set a valid mongodb:// or mongodb+srv:// connection string.'
    );
  }
  return cleaned;
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? { conn: null, promise: null };
global.mongooseCache = cached;

export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }
  if (mongoose.connection.readyState === 0) {
    cached.conn = null;
  }

  if (!cached.promise) {
    const uri = getMongoUri();
    cached.promise = mongoose.connect(uri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    cached.conn = null;
    throw err;
  }
  return cached.conn;
}

export default connectDB;
