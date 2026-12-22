import mongoose from "mongoose";
const { Schema } = mongoose;

const listingSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      minlength: [5, "Title must be at least 5 characters"],
      maxlength: [120, "Title cannot exceed 120 characters"],
      trim: true,
    },

    description: {
      type: String,
      required: [true, "Description is required"],
      minlength: [10, "Description must be at least 10 characters"],
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },

    images: {
      type: [String],
      required: [true, "At least one image is required"],
    },

    price: {
      type: Number, // Mongoose doesn't have a specific 'Double', Number handles it
      required: [true, "Price is required"],
      validate: {
        validator: (value: number) => {
          return value > 0;
        },
        message: "Price must be greater than 0",
      },
    },

    categoryId: {
      type: String,
      required: [true, "Category ID is required"],
      ref: "Category", // Reference to Category model
    },

    condition: {
      type: String,
      required: [true, "Condition is required"],
      enum: {
        values: ["new", "like-new", "used", "refurbished"],
        message: "Condition must be one of: new, like-new, used, refurbished",
      },
    },

    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
    },

    sellerId: {
      type: String,
      required: [true, "Seller ID is required"],
      ref: "User", // Reference to User model
    },

    status: {
      type: String,
      required: true,
      default: "pending",
      enum: {
        values: ["pending", "approved", "rejected", "sold", "active"],
        message:
          "Status must be one of: pending, approved, rejected, sold, active",
      },
    },

    isFeatured: {
      type: Boolean,
      required: true,
      default: false,
    },

    views: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "Views cannot be negative"],
    },

    isDeleted: {
      type: Boolean,
      required: true,
      default: false,
    },
    sold: {
      type: Number,
      required: true,
      default: 1,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for seller dashboard queries
listingSchema.index({ sellerId: 1, isDeleted: 1 });
listingSchema.index({ sellerId: 1, status: 1 });
listingSchema.index({ sellerId: 1, createdAt: -1 });
listingSchema.index({ categoryId: 1 });

export const Listing = mongoose.model("Listing", listingSchema);
