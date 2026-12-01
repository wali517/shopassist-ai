import mongoose from 'mongoose';

const DEFAULT_MONGODB_URI =
  'mongodb+srv://Shopassist:Shopassist123@cluster0.caugnds.mongodb.net/ShopAssistAI?retryWrites=true&w=majority';

function normalizeMongoUri(raw?: string): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/^MONGODB_URI\s*=\s*/i, '')
    .replace(/^['"]|['"]$/g, '')
    .trim();
  if (cleaned.startsWith('mongodb://') || cleaned.startsWith('mongodb+srv://')) {
    return cleaned;
  }
  return DEFAULT_MONGODB_URI;
}

const MONGODB_URI = normalizeMongoUri(process.env.MONGODB_URI);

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
    cached.promise = mongoose.connect(MONGODB_URI, {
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
