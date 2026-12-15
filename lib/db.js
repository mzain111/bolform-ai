import mongoose from "mongoose";

const cached =
  global._bolformMongoose ||
  (global._bolformMongoose = { conn: null, promise: null });

/**
 * Establishes and reuses a cached Mongoose connection across serverless invocations.
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not configured.");
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, {
      bufferCommands: false,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}
