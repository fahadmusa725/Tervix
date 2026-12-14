import mongoose from "mongoose";

const globalForMongoose = globalThis as unknown as {
  mongooseConn: Promise<typeof mongoose> | null;
};

export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not defined");
  }

  if (!globalForMongoose.mongooseConn) {
    globalForMongoose.mongooseConn = mongoose
      .connect(uri, {
        bufferCommands: false,
      })
      .catch((err) => {
        globalForMongoose.mongooseConn = null;
        throw err;
      });
  }

  return globalForMongoose.mongooseConn;
}
