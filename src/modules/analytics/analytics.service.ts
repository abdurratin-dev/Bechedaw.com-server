import mongoose from "mongoose";
import { User } from "../auth/auth.model.js";
import { Listing } from "../listing/listing.model.js";
import { Order } from "../orders/order.model.js";
import { Payment } from "../payments/payment.model.js";
import { SellerApplication } from "../sellers/sellerApplication.model.js";
import { Review } from "../reviews/review.model.js";
import { Category } from "../category/category.model.js";
import { Transaction } from "../transection/transection.model.js";

/**
 * Get admin overview statistics using aggregation pipelines.
 * Covers AD-002, ANL-001, ANL-002, ANL-003, ANL-004, ANL-005, ANL-006, ANL-010.
 */
export const getAdminOverview = async (months = 12) => {
  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);

  // Total users, sellers, listings, orders, revenue in parallel
  const [
    totalUsers,
    sellerStats,
    listingStats,
    orderStats,
    revenueStats,
    monthlyOrders,
    monthlyRevenue,
    listingStatusDistribution,
    popularCategories,
    sellerApplicationStats,
  ] = await Promise.all([
    // Total users
    User.countDocuments({}),

    // Seller stats: pending + approved
    User.aggregate([
      { $match: { role: "seller" } },
      { $group: { _id: "$sellerStatus", count: { $sum: 1 } } },
    ]),

    // Listing stats by status
    Listing.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),

    // Order stats
    Order.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          total: { $sum: "$amount" },
        },
      },
    ]),

    // Revenue stats (paid payments only)
    Payment.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),

    // Monthly order trends
    Order.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateTrunc: { date: "$createdAt", unit: "month" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // Monthly revenue trends
    Transaction.aggregate([
      { $match: { status: "paid", createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateTrunc: { date: "$createdAt", unit: "month" } },
          amount: { $sum: "$amount" },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // Listing status distribution
    Listing.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $project: { status: "$_id", count: 1, _id: 0 } },
    ]),

    // Popular categories by listing count
    Category.aggregate([
      {
        $lookup: {
          from: "listings",
          localField: "_id",
          foreignField: "categoryId",
          as: "listings",
        },
      },
      {
        $project: {
          name: 1,
          listingCount: {
            $size: {
              $filter: {
                input: "$listings",
                as: "l",
                cond: { $eq: ["$$l.isDeleted", false] },
              },
            },
          },
        },
      },
      { $sort: { listingCount: -1 } },
      { $limit: 10 },
    ]),

    // Seller application stats
    SellerApplication.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  // Compute totals
  const totalOrders = orderStats.reduce((sum, s) => sum + s.count, 0) || 0;
  const totalRevenue = revenueStats[0]?.total || 0;

  const sellerCounts = sellerStats.reduce(
    (acc, s) => {
      acc[s._id] = s.count;
      return acc;
    },
    {} as Record<string, number>,
  );

  const listingCounts = listingStats.reduce(
    (acc, s) => {
      acc[s._id] = s.count;
      return acc;
    },
    {} as Record<string, number>,
  );

  return {
    totals: {
      users: totalUsers,
      sellers: {
        pending: sellerCounts.pending || 0,
        approved: sellerCounts.approved || 0,
      },
      listings: {
        active: listingCounts.approved || 0,
        pending: listingCounts.pending || 0,
        sold: listingCounts.sold || 0,
      },
      orders: totalOrders,
      revenue: totalRevenue,
    },
    monthlyOrders,
    monthlyRevenue,
    listingStatusDistribution,
    popularCategories,
    sellerApplications: sellerApplicationStats,
  };
};

/**
 * Get seller application analytics (pending counts + approval trends).
 * Covers ANL-007.
 */
export const getSellerApplicationAnalytics = async (months = 12) => {
  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);

  const [byStatus, monthlyDecisions] = await Promise.all([
    SellerApplication.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    SellerApplication.aggregate([
      {
        $match: {
          status: { $in: ["approved", "rejected"] },
          reviewedAt: { $gte: startDate },
        },
      },
      {
        $group: {
          _id: { $dateTrunc: { date: "$reviewedAt", unit: "month" } },
          approved: {
            $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] },
          },
          rejected: {
            $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  return {
    byStatus: byStatus.reduce(
      (acc, s) => {
        acc[s._id] = s.count;
        return acc;
      },
      {} as Record<string, number>,
    ),
    monthlyDecisions,
  };
};

/**
 * Get per-seller statistics (ANL-001).
 */
export const getSellerStats = async () => {
  return Order.aggregate([
    {
      $group: {
        _id: "$sellerId",
        totalOrders: { $sum: 1 },
        totalRevenue: {
          $sum: {
            $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0],
          },
        },
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "seller",
      },
    },
    {
      $unwind: "$seller",
    },
    {
      $project: {
        sellerId: "$_id",
        sellerName: "$seller.name",
        sellerEmail: "$seller.email",
        totalOrders: 1,
        totalRevenue: 1,
        _id: 0,
      },
    },
    { $sort: { totalRevenue: -1 } },
  ]);
};
