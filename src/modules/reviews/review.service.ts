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
