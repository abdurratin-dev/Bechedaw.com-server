import mongoose from "mongoose";
import { Order } from "./order.model.js";
import { Listing } from "../listing/listing.model.js";
import { stripe } from "../../config/stripe.js";
import env from "../../config/env.js";
import { randomBytes } from "crypto";
import { ObjectId } from "mongodb";
import { Transaction } from "../transection/transection.model.js";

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
    match.$or = [{ _id: new mongoose.Types.ObjectId(q) }];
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
    meta: {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      total,
      totalPages: Math.ceil(total / parseInt(limit, 10)),
    },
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
  const quary = { orderId: new ObjectId(orderId) };
  if (!order) {
    throw new Error("Order not found");
  }

  if (order.paymentStatus !== "paid") {
    throw new Error("Order is not paid");
  }

  if (!["confirmed","shipped", "delivered"].includes(order.status)) {
    throw new Error("Order is not refundable");
  }

  // Update order status
  order.status = "refunded";
  order.paymentStatus = "refunded";
  await order.save();

  const updateTransection = await Transaction.updateOne(quary, {
    $set: { status: "refunded" },
  });
  return {
    orderId: order._id,
    status: order.status,
    paymentStatus: order.paymentStatus,
    data : updateTransection,
    reason,
  };
};

/**
 * Create a new order (EP-ORD-01).
 * Buyer creates an order for a listing.
 * Never trusts client-supplied price — retrieves price from DB.
 */
export const createOrder = async (
  buyerId: string,
  orderData: {
    listingId: string;
    shippingAddress: {
      fullName: string;
      phone: string;
      street: string;
      city: string;
      postalCode?: string;
    };
  },
) => {
  const { listingId, shippingAddress } = orderData;

  // Verify listing exists
  const listing = await Listing.findById(listingId);
  if (!listing) {
    throw new Error("Listing not found");
  }

  // Check if listing is available for purchase
  if (!["approved", "active"].includes(listing.status)) {
    throw new Error("Listing is not available for purchase");
  }

  // Prevent buyer from purchasing their own listing
  if (String(listing.sellerId) === buyerId) {
    throw new Error("Cannot purchase your own listing");
  }

  // Create the order — price is taken from DB, never from client
  const order = new Order({
    buyerId,
    sellerId: listing.sellerId,
    listingId,
    amount: listing.price,
    status: "pending",
    paymentStatus: "unpaid",
    shippingAddress,
  });

  const createOrder = await order.save();

  function generateTransactionId(): string {
    const prefix = "TXN";
    const timestamp = Date.now().toString(36).toUpperCase();
    const randomPart = randomBytes(4).toString("hex").toUpperCase();

    return `${prefix}-${timestamp}-${randomPart}`;
  }
  const transaction = new Transaction({
    orderId: createOrder._id,
    transactionId: generateTransactionId(),
    amount: createOrder.amount,
  });

  const createTransaction = await transaction.save();

  const session = await stripe.checkout.sessions.create({
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: listing.title,
            description: listing.description,
          },

          unit_amount: listing.price * 100,
        },
        quantity: 1,
      },
    ],
    success_url: `${env.BETTER_AUTH_URL}/payments/success?orderId=ord-${createTransaction.transactionId}`,
    cancel_url: `${env.BETTER_AUTH_URL}/payments/cancel`,
    mode: "payment",
    metadata: {
      orderId: createOrder._id.toString(),
      transactionId: createTransaction.transactionId,
      userId: buyerId,
      mode: "payment",
    },
  });

  const respons = {
    order,
    redirectUrl: session.url,
  };
  return respons;
};

/**
 * Get user's own orders with search/filter/pagination (EP-ORD-02).
 * Scope is forced to buyerId = caller.
 */
export const getUserOrders = async (userId: string, params: any) => {
  const {
    page = 1,
    limit = 20,
    search,
    status,
    paymentStatus,
    sort = "createdAt_desc",
  } = params;

  const match: any = { buyerId: new mongoose.Types.ObjectId(userId) };

  if (status) match.status = status;
  if (paymentStatus) match.paymentStatus = paymentStatus;
  if (search) {
  const mainSearch = search.includes("-") ? search.split("-")[1] : search
  match._id = new ObjectId(mainSearch)
  }

  const sortOrder: any = {};
  if (sort === "createdAt_desc") sortOrder.createdAt = -1;
  else if (sort === "createdAt_asc") sortOrder.createdAt = 1;

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [orders, total] = await Promise.all([
    Order.find(match)
      .populate("listingId", "title images")
      .sort(sortOrder)
      .skip(skip)
      .limit(parseInt(limit, 10))
      .lean(),
    Order.countDocuments(match),
  ]);

  return {
    orders,
    meta: {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      total,
      totalPages: Math.ceil(total / parseInt(limit, 10)),
    },
  };
};

/**
 * Get order detail by ID with ownership check (EP-ORD-04).
 * Only buyer or seller of the order can access.
 */
export const getUserOrderById = async (
  orderId: string,
  userId: string,
  userRole: string,
) => {
  const order = await Order.findById(orderId)
    .populate("buyerId", "name email phone address")
    .populate("sellerId", "name email businessName")
    .populate("listingId", "title price condition images location description")
    .lean();

  if (!order) {
    throw new Error("Order not found");
  }

  // Check ownership: buyer or seller of the order, or admin
  const isBuyer =
    order.buyerId && String(order.buyerId._id || order.buyerId) === userId;
  const isSeller =
    order.sellerId && String(order.sellerId._id || order.sellerId) === userId;

  if (userRole !== "admin" && !isBuyer && !isSeller) {
    throw new Error("Not owner");
  }

  return order;
};

/**
 * Mark order as delivered by buyer (EP-ORD-06).
 * Valid transition: shipped -> delivered.
 */
export const markOrderAsDelivered = async (orderId: string, userId: string) => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  // Check ownership: only buyer can mark as delivered
  if (String(order.buyerId) !== userId) {
    throw new Error("Not owner");
  }

  // Validate transition: shipped -> delivered
  if (order.status !== "shipped") {
    throw new Error("Only shipped orders can be marked as delivered");
  }

  // Prevent marking unpaid orders as delivered
  if (order.paymentStatus !== "paid") {
    throw new Error("Cannot mark unpaid order as delivered");
  }

  order.status = "delivered";
  await order.save();

  return { orderId: order._id, status: order.status, reviewEligible: true };
};
