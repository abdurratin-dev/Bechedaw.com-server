import mongoose from "mongoose";
import { User } from "../auth/auth.model.js";
import { Order } from "../orders/order.model.js";
import { Listing } from "../listing/listing.model.js";
import { Review } from "../reviews/review.model.js";

/**
 * Get all users with search/filter/pagination for admin (EP-USR-01).
 */
export const getAllUsers = async (params: any) => {
  const { page = 1, limit = 20, q, role, sort = "createdAt_desc" } = params;

  const match: any = {};
  if (role) match.role = role;
  if (q) {
    match.$or = [
      { name: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
    ];
  }

  const sortOrder: any = {};
  if (sort === "createdAt_desc") sortOrder.createdAt = -1;
  else if (sort === "createdAt_asc") sortOrder.createdAt = 1;
  else if (sort === "name_asc") sortOrder.name = 1;
  else if (sort === "name_desc") sortOrder.name = -1;

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [users, total] = await Promise.all([
    User.find(match).sort(sortOrder).skip(skip).limit(parseInt(limit, 10)),
    User.countDocuments(match),
  ]);

  return {
    users,
    meta: { page: parseInt(page, 10), limit: parseInt(limit, 10), total, totalPages: Math.ceil(total / parseInt(limit, 10)) },
  };
};

/**
 * Get user detail with derived counts (EP-USR-02).
 */
export const getUserById = async (userId: string) => {
  return User.findById(userId).lean();
};

/**
 * Get user's orders (EP-USR-03).
 */
export const getUserOrders = async (userId: string, params: any) => {
  const { page = 1, limit = 20, status } = params;
  const match: any = { buyerId: userId };
  if (status) match.status = status;

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [orders, total] = await Promise.all([
    Order.find(match)
      .populate("listingId", "title")
      .sort({ createdAt: -1 })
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
 * Ban user (EP-USR-04).
 */
export const banUser = async (userId: string, reason?: string) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new Error("User not found");
  }
  if (user.role === "admin") {
    throw new Error("Cannot ban an admin");
  }
  if (user.isBanned) {
    throw new Error("User is already banned");
  }

  user.isBanned = true;
  await user.save();
  return { id: user._id, isBanned: user.isBanned };
};

/**
 * Unban user (EP-USR-05).
 */
export const unbanUser = async (userId: string) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new Error("User not found");
  }
  if (!user.isBanned) {
    throw new Error("User is not banned");
  }

  user.isBanned = false;
  await user.save();
  return { id: user._id, isBanned: user.isBanned };
};

/**
 * Promote user to seller (EP-USR-06).
 */
export const promoteToSeller = async (userId: string, businessName?: string, businessDescription?: string) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new Error("User not found");
  }
  if (user.role === "seller") {
    throw new Error("User is already a seller");
  }
  if (user.isBanned) {
    throw new Error("Cannot promote a banned user");
  }

  user.role = "seller";
  user.sellerStatus = "approved";
  if (businessName) user.businessName = businessName;
  if (businessDescription) user.businessDescription = businessDescription;
  await user.save();

  return { id: user._id, role: user.role, sellerStatus: user.sellerStatus };
};
