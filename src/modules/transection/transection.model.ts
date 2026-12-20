import mongoose from "mongoose";
import { Schema } from "mongoose";

const transactionSchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: [true, "Order ID is required"],
      unique: true,
    },
    transactionId: {
      type: String,
      required: [true, "Transaction ID is required"],
      unique: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      validate: {
        validator: (value: number) => value > 0,
        message: "Amount must be greater than 0",
      },
    },
    method: {
      type: String,
      required: [true, "Payment method is required"],
      enum: ["stripe", "sslcommerz"], 
      default : "stripe",
    },
    status: {
      type: String,
      required: true,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
  },
  {
    timestamps: true, 
  }
);

export const Transaction = mongoose.model("Transaction", transactionSchema);
