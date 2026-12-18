import { User } from "./auth.model.js";

/**
 * Find a user by their Better Auth user ID (the JWT `sub` claim).
 * The Better Auth user ID is stored in MongoDB as the `_id` field.
 */
export const findUserById = async (userId: string) => {
  return User.findById(userId).lean();
};

/**
 * Update a user's role and seller status (admin/trusted backend only).
 */
export const updateUserRole = async (
  userId: string,
  role: "user" | "seller" | "admin",
  sellerStatus?: "pending" | "approved" | "rejected"
) => {
  return User.findByIdAndUpdate(
    userId,
    { role, sellerStatus, updatedAt: new Date() },
    { new: true }
  ).lean();
};

/**
 * Ban or unban a user (admin only).
 */
export const setUserBanStatus = async (userId: string, isBanned: boolean) => {
  return User.findByIdAndUpdate(
    userId,
    { isBanned, updatedAt: new Date() },
    { new: true }
  ).lean();
};
