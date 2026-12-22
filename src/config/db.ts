import mongoose from "mongoose";
import env from "./env.js";
const connectDB = async (): Promise<void> => {
  try {
    await mongoose.connect(env.MONGODB_URI,{
      dbName : "bechedaw_com",
    });
    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    throw error;
  }
};
mongoose.connection.on("connected", () => {
  console.log("Mongoose connected to MongoDB");
});
mongoose.connection.on("disconnected", () => {
  console.warn("Mongoose disconnected from MongoDB");
});
mongoose.connection.on("error", (error) => {
  console.error("Mongoose connection error:", error);
});
export default connectDB;
