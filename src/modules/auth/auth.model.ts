import mongoose from "mongoose";

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [255, "Email cannot exceed 255 characters"],
    },
    role: {
      type: String,
      enum: ["user", "seller", "admin"],
      default: "user",
      required: true,
    },
    sellerStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      required: false,
    },
    isBanned: {
      type: Boolean,
      default: false,
      required: true,
    },
    image: {
      type: String,
      default: null,
    },
    businessName: {
      type: String,
      default: null,
      trim: true,
      maxlength: [120, "Business name cannot exceed 120 characters"],
    },
    businessDescription: {
      type: String,
      default: null,
      trim: true,
      maxlength: [1000, "Business description cannot exceed 1000 characters"],
    },
  },
  {
    timestamps: true,
  }
);

export const User = mongoose.model("User", userSchema,'user');
