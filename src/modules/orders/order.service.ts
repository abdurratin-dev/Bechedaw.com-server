import mongoose from "mongoose";
import { Order } from "./order.model.js";
import { Listing } from "../listing/listing.model.js";
import { User } from "../auth/auth.model.js";

/**
 * Get all orders with search/filter/pagination for admin (EP-ADM-04).
 */
export const getAllOrders = async (params: any) => {
  const {
    page = 1,
    limit = 20,
    q,
    status,
    paymentStatus,
    from,
    to,
    sort = "createdAt_desc",
  } = params;

  const match: any = {};

  // Search by order ID or buyer/seller name
  if (q) {
    match.$or = [
      { _id: new mongoose.Types.ObjectId(q) },
    ];
    // Try to match by buyer/seller name via lookup later
  }

  if (status) match.status = status;
  if (paymentStatus) match.paymentStatus = paymentStatus;
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }

  const sortOrder: any = {};
  if (sort === "createdAt_desc") sortOrder.createdAt = -1;
  else if (sort === "createdAt_asc") sortOrder.createdAt = 1;
  else if (sort === "amount_desc") sortOrder.amount = -1;
  else if (sort === "amount_asc") sortOrder.amount = 1;

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [orders, total] = await Promise.all([
    Order.find(match)
      .populate("buyerId", "name email")
      .populate("sellerId", "name email")
      .populate("listingId", "title")
      .sort(sortOrder)
      .skip(skip)
      .limit(parseInt(limit, 10)),
    Order.countDocuments(match),
  ]);

  return {
    orders,
    meta: { page: parseInt(page, 10), limit: parseInt(limit, 10), total, totalPages: Math.ceil(total / parseInt(limit, 10)) },
  };
};

/**
 * Get order detail by ID (EP-ADM-05).
 */
export const getOrderById = async (orderId: string) => {
  return Order.findById(orderId)
    .populate("buyerId", "name email phone address")
    .populate("sellerId", "name email businessName")
    .populate("listingId", "title price condition images location")
    .lean();
};

/**
 * Handle refund request (EP-ADM-06).
 */
export const refundOrder = async (orderId: string, reason: string) => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  if (order.paymentStatus !== "paid") {
    throw new Error("Order is not paid");
  }

  if (!["confirmed", "shipped", "delivered"].includes(order.status)) {
    throw new Error("Order is not refundable");
  }

  // Update order status
  order.status = "refunded";
  order.paymentStatus = "refunded";
  await order.save();

  return { orderId: order._id, status: order.status, paymentStatus: order.paymentStatus, reason };
};
