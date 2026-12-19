import mongoose from "mongoose";
import { Review } from "./review.model.js";
import { User } from "../auth/auth.model.js";
import { Listing } from "../listing/listing.model.js";
import { Order } from "../orders/order.model.js";

/**
 * Get all reviews for admin moderation (EP-REV-04).
 */
export const getAllReviews = async (params: any) => {
  const { page = 1, limit = 20, sellerId, listingId, minRating, maxRating, q, sort = "createdAt_desc" } = params;

  const match: any = {};
  if (sellerId) match.sellerId = sellerId;
  if (listingId) match.listingId = listingId;
  if (minRating || maxRating) {
    match.rating = {};
    if (minRating) match.rating.$gte = parseInt(minRating, 10);
    if (maxRating) match.rating.$lte = parseInt(maxRating, 10);
  }
  if (q) match.comment = { $regex: q, $options: "i" };

  const sortOrder: any = {};
  if (sort === "newest") sortOrder.createdAt = -1;
  else if (sort === "highest") sortOrder.rating = -1;
  else if (sort === "lowest") sortOrder.rating = 1;
  else sortOrder.createdAt = -1;

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [reviews, total] = await Promise.all([
    Review.find(match)
      .populate("reviewerId", "name")
      .populate("sellerId", "name businessName")
      .populate("listingId", "title")
      .sort(sortOrder)
      .skip(skip)
      .limit(parseInt(limit, 10)),
    Review.countDocuments(match),
  ]);

  return {
    reviews,
    meta: { page: parseInt(page, 10), limit: parseInt(limit, 10), total, totalPages: Math.ceil(total / parseInt(limit, 10)) },
  };
};

/**
 * Remove a review (EP-REV-05).
 */
export const removeReview = async (reviewId: string) => {
  const review = await Review.findByIdAndDelete(reviewId);
  if (!review) {
    throw new Error("Review not found");
  }
  return { deleted: true, id: reviewId };
};

/**
 * Get user's own reviews with pagination (EP-REV-03).
 * Scope is forced to reviewerId = caller.
 */
export const getUserReviews = async (
  userId: string,
  params: any
) => {
  const { page = 1, limit = 20 } = params;

  const match: any = { reviewerId: new mongoose.Types.ObjectId(userId) };

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [reviews, total] = await Promise.all([
    Review.find(match)
      .populate("listingId", "title images")
      .populate("sellerId", "name businessName")
      .populate("orderId", "status amount")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10))
      .lean(),
    Review.countDocuments(match),
  ]);

  return {
    reviews,
    meta: { page: parseInt(page, 10), limit: parseInt(limit, 10), total, totalPages: Math.ceil(total / parseInt(limit, 10)) },
  };
};

/**
 * Create a review for a delivered order (EP-REV-01).
 * Constraints: order must be delivered, buyer owns the order, one review per order.
 */
export const createReview = async (
  userId: string,
  reviewData: {
    orderId: string;
    rating: number;
    comment?: string;
  }
) => {
  const { orderId, rating, comment } = reviewData;

  // Verify order exists and is delivered
  const order = await Order.findById(orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  // Check ownership: only buyer can review
  if (String(order.buyerId) !== userId) {
    throw new Error("Not owner");
  }

  // Check order is delivered
  if (order.status !== "delivered") {
    throw new Error("Review not allowed");
  }

  // Check for duplicate review (unique orderId index will also catch this)
  const existingReview = await Review.findOne({ orderId });
  if (existingReview) {
    throw new Error("Duplicate review");
  }

  // Get listing and seller info from order
  const listingId = order.listingId;
  const sellerId = order.sellerId;

  const review = new Review({
    orderId,
    reviewerId: userId,
    sellerId,
    listingId,
    rating,
    comment: comment || "",
  });

  await review.save();

  // Populate for response
  await review.populate("listingId", "title images");
  await review.populate("sellerId", "name businessName");

  return review;
};
