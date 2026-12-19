import mongoose from "mongoose";
import { User } from "../auth/auth.model.js";
import { Listing } from "../listing/listing.model.js";
import { Order } from "../orders/order.model.js";
import { Review } from "../reviews/review.model.js";

export interface BuyerOverviewData {
  totals: {
    totalOrders: number;
    totalSpent: number;
    wishlistCount: number;
  };
  recentOrders: Array<{
    id: string;
    listing: { id: string; title: string };
    amount: number;
    status: string;
    paymentStatus: string;
    createdAt: Date;
  }>;
  recentReviews: Array<{
    id: string;
    orderId: string;
    listing: { id: string; title: string };
    seller: { id: string; name: string };
    rating: number;
    comment: string;
    createdAt: Date;
  }>;
}

/**
 * Get buyer dashboard overview statistics using MongoDB aggregation pipelines.
 * Covers BUY-009, ANL-001, ANL-008, ANL-009.
 * All calculations are backend-only — no data downloaded to frontend for computation.
 */
export const getBuyerOverview = async (userId: string): Promise<BuyerOverviewData> => {
  const userObjectId = new mongoose.Types.ObjectId(userId);

  // Run all aggregation pipelines in parallel
  const [
    orderStats,
    recentOrders,
    recentReviews,
    wishlistCount,
  ] = await Promise.all([
    // 1. Total orders and total spent for this buyer
    Order.aggregate([
      { $match: { buyerId: userObjectId } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalSpent: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0],
            },
          },
        },
      },
    ]),

    // 2. Recent orders for this buyer
    Order.aggregate([
      { $match: { buyerId: userObjectId } },
      { $sort: { createdAt: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "listings",
          localField: "listingId",
          foreignField: "_id",
          as: "listing",
        },
      },
      {
        $unwind: { path: "$listing", preserveNullAndEmptyArrays: true },
      },
      {
        $project: {
          id: "$_id",
          listing: {
            id: "$listing._id",
            title: "$listing.title",
          },
          amount: "$amount",
          status: "$status",
          paymentStatus: "$paymentStatus",
          createdAt: "$createdAt",
          _id: 0,
        },
      },
    ]),

    // 3. Recent reviews by this buyer
    Review.aggregate([
      { $match: { reviewerId: userObjectId } },
      { $sort: { createdAt: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "listings",
          localField: "listingId",
          foreignField: "_id",
          as: "listing",
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "sellerId",
          foreignField: "_id",
          as: "seller",
        },
      },
      {
        $unwind: { path: "$listing", preserveNullAndEmptyArrays: true },
      },
      {
        $unwind: { path: "$seller", preserveNullAndEmptyArrays: true },
      },
      {
        $project: {
          id: "$_id",
          orderId: "$orderId",
          listing: {
            id: "$listing._id",
            title: "$listing.title",
          },
          seller: {
            id: "$seller._id",
            name: "$seller.name",
          },
          rating: "$rating",
          comment: "$comment",
          createdAt: "$createdAt",
          _id: 0,
        },
      },
    ]),

    // 4. Wishlist count from user document
    User.findById(userObjectId, { wishlist: 1 }).lean(),
  ]);

  const orderData = orderStats[0] || { totalOrders: 0, totalSpent: 0 };
  const wishlistArray = (wishlistCount as any)?.wishlist || [];

  return {
    totals: {
      totalOrders: orderData.totalOrders || 0,
      totalSpent: orderData.totalSpent || 0,
      wishlistCount: wishlistArray.length || 0,
    },
    recentOrders,
    recentReviews,
  };
};