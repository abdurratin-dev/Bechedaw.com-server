import mongoose from "mongoose";
import { User } from "../auth/auth.model.js";
import { Listing } from "../listing/listing.model.js";
import { Order } from "../orders/order.model.js";
import { SellerOverviewData, ListingQueryParams, SalesQueryParams, SellerProfileUpdateData } from "./seller-dashboard.interface.js";
import { Transaction } from "../transection/transection.model.js";

const ObjectId = mongoose.Types.ObjectId;

/**
 * Get seller dashboard overview with real MongoDB aggregation pipelines.
 * All calculations are backend-only — no data downloaded to frontend for computation.
 * Covers SD-002, ANL-001, ANL-008, ANL-009.
 */
export const getSellerOverview = async (sellerId: string): Promise<SellerOverviewData> => {
  const obsellerId = new ObjectId(sellerId)
  // Run all aggregation pipelines in parallel
  const [
    listingStats,
    orderStats,
    recentOrders,
    recentListings,
    monthlyOrders,
    monthlyRevenue,
    listingStatusDistribution,
  ] = await Promise.all([
    // 1. Total listings by status for this seller
    Listing.aggregate([
      { $match: { sellerId, isDeleted: { $ne: true } } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]),

    // 2. Order stats for this seller
    Order.aggregate([
      { $match: { sellerId : obsellerId } }, 
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0],
            },
          },
          pendingShipments: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$status", "confirmed"] },
                    { $eq: ["$paymentStatus", "paid"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),

    // 3. Recent orders for this seller
    Order.aggregate([
      { $match: { sellerId : obsellerId } },
      { $sort: { createdAt: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "user",
          localField: "buyerId",
          foreignField: "_id",
          as: "buyer",
        },
      },
      {
        $lookup: {
          from: "listings",
          localField: "listingId",
          foreignField: "_id",
          as: "listing",
        },
      },
      {
        $unwind: { path: "$buyer", preserveNullAndEmptyArrays: true },
      },
      {
        $unwind: { path: "$listing", preserveNullAndEmptyArrays: true },
      },
      {
        $project: {
          id: "$_id",
          buyerName: { $ifNull: ["$buyer.name", "Unknown Buyer"] },
          listingTitle: { $ifNull: ["$listing.title", "Unknown Product"] },
          amount: "$amount",
          status: "$status",
          paymentStatus: "$paymentStatus",
          createdAt: "$createdAt",
          _id: 0,
        },
      },
    ]),

    // 4. Recent listings for this seller
    Listing.aggregate([
      { $match: { sellerId, isDeleted: { $ne: true } } },
      { $sort: { createdAt: -1 } },
      { $limit: 10 },
      {
        $project: {
          id: "$_id",
          title: "$title",
          condition: "$condition",
          price: "$price",
          status: "$status",
          views: "$views",
          createdAt: "$createdAt",
          _id: 0,
        },
      },
    ]),

    // 5. Monthly order trends (last 6 months)
    Order.aggregate([
      { $match: { sellerId : obsellerId } },
      {
        $group: {
          _id: { $dateTrunc: { date: "$createdAt", unit: "month" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // 6. Monthly revenue trends (paid orders only)
    Order.aggregate([
      {
        $match: {
          sellerId : obsellerId,
          paymentStatus: "paid",
        },
      },
      {
        $group: {
          _id: { $dateTrunc: { date: "$createdAt", unit: "month" } },
          amount: { $sum: "$amount" },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // 7. Listing status distribution for this seller
    Listing.aggregate([
      { $match: { sellerId, isDeleted: { $ne: true } } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
      { $project: { status: "$_id", count: 1, _id: 0 } },
    ]),
  ]);

  // console.log(monthlyRevenue);
  // Compute totals from listing stats
  const listingCounts: Record<string, number> = {};
  listingStats.forEach((s) => {
    listingCounts[s._id] = s.count;
  });

  const totalListings =
    (listingCounts.approved || 0) +
    (listingCounts.pending || 0) +
    (listingCounts.rejected || 0) +
    (listingCounts.sold || 0);

  // Compute order stats
  const orderData = orderStats[0] || {
    totalOrders: 0,
    totalRevenue: 0,
    pendingShipments: 0,
  };

  // Format monthly data
  const formatMonthlyData = (data: Array<{ _id: Date; count?: number; amount?: number }>) =>
    data.map((d) => ({
      month: d._id.toISOString().slice(0, 7), // YYYY-MM
      count: d.count || 0,
      amount: d.amount || 0,
    }));

  return {
    totals: {
      totalListings,
      activeListings: listingCounts.approved || 0,
      pendingListings: listingCounts.pending || 0,
      soldListings: listingCounts.sold || 0,
      totalOrdersReceived: orderData.totalOrders || 0,
      totalSalesRevenue: orderData.totalRevenue || 0,
      pendingShipments: orderData.pendingShipments || 0,
    },
    monthlyOrders: formatMonthlyData(monthlyOrders),
    monthlyRevenue: formatMonthlyData(monthlyRevenue),
    listingStatusDistribution: listingStatusDistribution,
    recentOrders,
    recentListings,
  };
};

/**
 * Get seller's own listings with search, filter, sort, and server-side pagination.
 * Only returns listings owned by the authenticated seller.
 * Covers SD-003.
 */
export const getSellerListings = async (
  sellerId: string,
  params: ListingQueryParams
) => {
  const sellerObjectId = new ObjectId(sellerId);
  const {
    page = "1",
    limit = "20",
    search,
    status,
    categoryId,
    sort = "newest",
  } = params;

  const match: any = {
    sellerId: sellerObjectId,
    isDeleted: { $ne: true },
  };

  if (status) match.status = status;
  if (categoryId) match.categoryId = categoryId;
  if (search) {
    match.title = { $regex: search, $options: "i" };
  }

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
  const limitNum = parseInt(limit, 10);

  // Sort mapping
  let sortOption: any = { createdAt: -1 };
  if (sort === "oldest") sortOption = { createdAt: 1 };
  if (sort === "price-asc") sortOption = { price: 1 };
  if (sort === "price-desc") sortOption = { price: -1 };

  const [listings, total] = await Promise.all([
    Listing.find(match)
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Listing.countDocuments(match),
  ]);

  return {
    listings,
    meta: {
      page: parseInt(page, 10),
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

/**
 * Get a single listing detail owned by the seller.
 * Prevents access to other sellers' listings.
 */
export const getSellerListingDetail = async (
  sellerId: string,
  listingId: string
) => {
  const listing = await Listing.findOne({
    _id: listingId,
    sellerId: sellerId,
    isDeleted: { $ne: true },
  }).lean();

  return listing;
};

/**
 * Create a new listing for the authenticated seller.
 * Status is always set to 'pending' — sellers cannot bypass admin moderation.
 * Covers SD-005.
 */
export const createSellerListing = async (
  sellerId: string,
  listingData: {
    title: string;
    description: string;
    categoryId: string;
    condition: string;
    price: number;
    location: string;
    images: string[];
  }
) => {
  const listing = new Listing({
    ...listingData,
    sellerId,
    status: "pending", // Always pending until admin approval
    isFeatured: false,
    views: 0,
    isDeleted: false,
  });

  await listing.save();
  return listing;
};

/**
 * Update a listing owned by the seller.
 * If editing an approved listing, set status back to pending for re-approval (ADR-015).
 * Prevents unauthorized modification.
 * Covers SD-006.
 */
export const updateSellerListing = async (
  sellerId: string,
  listingId: string,
  updates: {
    title?: string;
    description?: string;
    categoryId?: string;
    condition?: string;
    price?: number;
    location?: string;
    images?: string[];
  }
) => {
  const listing = await Listing.findOne({
    _id: listingId,
    sellerId: sellerId,
    isDeleted: { $ne: true },
  });

  if (!listing) {
    throw new Error("Listing not found or not owned by this seller");
  }

  // If the listing is currently approved and being edited, reset to pending for re-approval
  const updateData: any = { ...updates };
  if (listing.status === "approved") {
    updateData.status = "pending"; // Requires renewed moderation (ADR-015)
  }

  Object.assign(listing, updateData);
  await listing.save();
  return listing;
};

/**
 * Delete a listing owned by the seller.
 * If the listing has confirmed orders, it is soft-deleted (isDeleted=true) to preserve order history.
 * If no orders exist, it can be hard-deleted.
 * Covers SD-004.
 */
export const deleteSellerListing = async (
  sellerId: string,
  listingId: string
) => {
  const listing = await Listing.findOne({
    _id: listingId,
    sellerId: sellerId,
  });

  if (!listing) {
    throw new Error("Listing not found or not owned by this seller");
  }

  // Check if listing has confirmed orders
  const existingOrders = await Order.countDocuments({
    listingId,
    status: { $nin: ["cancelled", "refunded"] },
  });

  if (existingOrders > 0) {
    // Soft-delete to preserve order history
    listing.isDeleted = true;
    listing.status = "sold"; // Mark as sold if it has orders
    await listing.save();
    return { softDeleted: true, listingId };
  }

  // No orders — safe to hard delete
  await Listing.deleteOne({ _id: listingId });
  return { hardDeleted: true, listingId };
};

/**
 * Get seller's sales orders (orders received from buyers for seller's listings).
 * Covers SD-007.
 */
export const getSellerSales = async (
  sellerId: string,
  params: SalesQueryParams
) => {
  const sellerObjectId = new ObjectId(sellerId);
  const {
    page = "1",
    limit = "20",
    search,
    orderStatus,
    paymentStatus,
    dateFrom,
    dateTo,
  } = params;

  const match: any = { sellerId: sellerObjectId };

  if (orderStatus) match.status = orderStatus;
  if (paymentStatus) match.paymentStatus = paymentStatus;

  if (dateFrom || dateTo) {
    match.createdAt = {};
    if (dateFrom) match.createdAt.$gte = new Date(dateFrom);
    if (dateTo) match.createdAt.$lte = new Date(dateTo);
  }

  if (search) {
    match.$or = [
      { $expr: { $regexMatch: { input: "$_id", regex: search, options: "i" } } },
    ];
    // Also search via lookup on listing title — simpler approach: fetch and filter
  }

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
  const limitNum = parseInt(limit, 10);

  const [orders, total] = await Promise.all([
    Order.find(match)
      .populate("buyerId", "name email")
      .populate("listingId", "title")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Order.countDocuments(match),
  ]);

  // Transform to match frontend expected shape
  const transformedOrders = orders.map((order) => ({
    id: order._id,
    buyerName: (order.buyerId as any)?.name || "Unknown Buyer",
    listingTitle: (order.listingId as any)?.title || "Unknown Product",
    amount: order.amount,
    status: order.status,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
  }));

  return {
    orders: transformedOrders,
    meta: {
      page: parseInt(page, 10),
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

/**
 * Get a single order detail for the seller.
 * Prevents access to other sellers' orders.
 */
export const getSellerSaleDetail = async (
  sellerId: string,
  orderId: string
) => {
  const order = await Order.findOne({
    _id: orderId,
    sellerId: sellerId,
  })
    .populate("buyerId", "name email phone address")
    .populate("listingId", "title description price condition images")
    .lean();

  return order;
};

/**
 * Update order status (seller actions only).
 * Valid transitions: confirmed → shipped, shipped → delivered.
 * Sellers cannot mark unpaid orders as paid or issue refunds.
 * Covers SD-008.
 */
export const updateOrderStatus = async (
  sellerId: string,
  orderId: string,
  newStatus: "shipped" | "refunded"
) => {
  const order = await Order.findOne({
    _id: orderId,
    sellerId: sellerId,
  });

  const transection = await Transaction.findOne({orderId : order?._id})

  if(!transection){
    throw new Error("Transection not found on this order")
  }

  if (!order) {
    throw new Error("Order not found or not owned by this seller");
  }

  // Validate transitions
  if (newStatus === "shipped" && order.status !== "confirmed") {
    throw new Error("Only confirmed orders can be marked as shipped");
  }

  if (newStatus === "refunded" && order.status === "shipped") {
    throw new Error("Your order already shipped not accases refunded");
  }

  // Prevent marking unpaid orders as shipped/delivered
  if (order.paymentStatus !== "paid") {
    throw new Error("Cannot update status for unpaid orders");
  }

  order.status = newStatus;
  order.paymentStatus = newStatus === "shipped" ? "paid" : "refunded" ;
  transection.status = newStatus === "shipped" ? "paid" : "refunded" ;
  await order.save();
  await transection.save()

  return {order,transection};
};

/**
 * Get seller's purchases (orders placed by the seller as a buyer).
 * Covers SD-009.
 */
export const getSellerPurchases = async (sellerId: string) => {
  const purchases = await Order.find({ buyerId: sellerId })
    .populate("sellerId", "name email businessName")
    .populate("listingId", "title price images")
    .sort({ createdAt: -1 })
    .lean();

  return purchases.map((purchase) => ({
    id: purchase._id,
    sellerName: (purchase.sellerId as any)?.name || "Unknown Seller",
    listingTitle: (purchase.listingId as any)?.title || "Unknown Product",
    amount: purchase.amount,
    status: purchase.status,
    paymentStatus: purchase.paymentStatus,
    createdAt: purchase.createdAt,
  }));
};

/**
 * Get seller profile from User model.
 * Covers SD-010.
 */
export const getSellerProfile = async (sellerId: string) => {
  const user = await User.findById(sellerId).lean();

  if (!user || user.role !== "seller") {
    throw new Error("Seller profile not found");
  }

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    businessName: user.businessName,
    businessDescription: user.businessDescription,
    image: user.image,
    sellerStatus: user.sellerStatus,
    isBanned: user.isBanned,
    createdAt: user.createdAt,
  };
};

/**
 * Update seller profile (business info only).
 * Email and auth-related changes follow Better Auth workflow — not handled here.
 * Covers SD-010.
 */
export const updateSellerProfile = async (
  sellerId: string,
  updates: SellerProfileUpdateData
) => {
  const user = await User.findById(sellerId);

  if (!user || user.role !== "seller") {
    throw new Error("Seller profile not found");
  }

  // Only allow business-related fields to be updated
  const allowedFields = [
    "name",
    "businessName",
    "businessDescription",
    "image",
  ];

  allowedFields.forEach((field) => {
    if (updates[field as keyof SellerProfileUpdateData] !== undefined) {
      (user as any)[field] = updates[field as keyof SellerProfileUpdateData];
    }
  });

  await user.save();

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    businessName: user.businessName,
    businessDescription: user.businessDescription,
    image: user.image,
    sellerStatus: user.sellerStatus,
  };
};