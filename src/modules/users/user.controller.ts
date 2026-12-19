import { Request, Response } from "express";
import { User } from "../auth/auth.model.js";
import { Order } from "../orders/order.model.js";
import { Listing } from "../listing/listing.model.js";
import { Review } from "../reviews/review.model.js";
import {
  getAllUsers,
  getUserById,
  getUserOrders,
  banUser,
  unbanUser,
  promoteToSeller,
  getUserProfile,
  updateUserProfile,
} from "./user.service.js";

/**
 * GET /api/v1/admin/users — List/search users (EP-USR-01).
 */
export const getAllUsersController = async (req: Request, res: Response) => {
  try {
    const result = await getAllUsers(req.query);
    res.status(200).json({ success: true, data: result.users, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch users", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/admin/users/:id — User detail (EP-USR-02).
 */
export const getUserByIdController = async (req: Request, res: Response) => {
  try {
    const user = await getUserById(req.params.id as string);
    if (!user) {
      res.status(404).json({ success: false, message: "User not found", code: "NOT_FOUND" });
      return;
    }
    // Compute stats
    const [ordersCount, listingsCount, reviewsCount] = await Promise.all([
      Order.countDocuments({ buyerId: user._id }),
      (Listing as any).countDocuments({ sellerId: user._id }),
      Review.countDocuments({ reviewerId: user._id }),
    ]);
    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          sellerStatus: user.sellerStatus,
          isBanned: user.isBanned,
          createdAt: user.createdAt,
        },
        stats: { orders: ordersCount, listings: listingsCount, reviews: reviewsCount },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch user", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/admin/users/:id/orders — User's orders (EP-USR-03).
 */
export const getUserOrdersController = async (req: Request, res: Response) => {
  try {
    const result = await getUserOrders(req.params.id as string, req.query);
    res.status(200).json({ success: true, data: result.orders, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch user orders", error: (error as Error).message });
  }
};

/**
 * PATCH /api/v1/admin/users/:id/ban — Ban user (EP-USR-04).
 */
export const banUserController = async (req: Request, res: Response) => {
  try {
    const { reason } = req.body;
    const result = await banUser(req.params.id as string, reason);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "User not found") {
      res.status(404).json({ success: false, message: "User not found", code: "NOT_FOUND" });
    } else if (msg === "User is already banned") {
      res.status(409).json({ success: false, message: "User is already banned", code: "CONFLICT" });
    } else if (msg === "Cannot ban an admin") {
      res.status(422).json({ success: false, message: "Cannot ban an admin", code: "UNPROCESSABLE" });
    } else {
      res.status(500).json({ success: false, message: "Failed to ban user", error: msg });
    }
  }
};

/**
 * PATCH /api/v1/admin/users/:id/unban — Unban user (EP-USR-05).
 */
export const unbanUserController = async (req: Request, res: Response) => {
  try {
    const result = await unbanUser(req.params.id as string);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "User not found") {
      res.status(404).json({ success: false, message: "User not found", code: "NOT_FOUND" });
    } else if (msg === "User is not banned") {
      res.status(409).json({ success: false, message: "User is not banned", code: "CONFLICT" });
    } else {
      res.status(500).json({ success: false, message: "Failed to unban user", error: msg });
    }
  }
};

/**
 * PATCH /api/v1/admin/users/:id/promote-seller — Promote to seller (EP-USR-06).
 */
export const promoteToSellerController = async (req: Request, res: Response) => {
  try {
    const { businessName, businessDescription } = req.body;
    const result = await promoteToSeller(req.params.id as string, businessName, businessDescription);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "User not found") {
      res.status(404).json({ success: false, message: "User not found", code: "NOT_FOUND" });
    } else if (msg === "User is already a seller") {
      res.status(409).json({ success: false, message: "User is already a seller", code: "CONFLICT" });
    } else if (msg === "Cannot promote a banned user") {
      res.status(422).json({ success: false, message: "Cannot promote a banned user", code: "UNPROCESSABLE" });
    } else {
      res.status(500).json({ success: false, message: "Failed to promote user", error: msg });
    }
  }
};

/**
 * GET /api/v1/users/profile — Get user profile (EP-PRF-01).
 */
export const getUserProfileController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const profile = await getUserProfile(userId);
    res.status(200).json({ success: true, data: profile });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "User not found") {
      res.status(404).json({ success: false, message: "User not found", code: "NOT_FOUND" });
    } else {
      res.status(500).json({ success: false, message: msg });
    }
  }
};

/**
 * PATCH /api/v1/users/profile — Update user profile (EP-PRF-02).
 */
export const updateUserProfileController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const { name, profileImage, phone, address } = req.body;

    // Validate at least one field is provided
    if (!name && !profileImage && !phone && !address) {
      res.status(400).json({ success: false, message: "At least one field is required", code: "VALIDATION_ERROR" });
      return;
    }

    const profile = await updateUserProfile(userId, { name, profileImage, phone, address });
    res.status(200).json({ success: true, data: profile });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to update profile", error: (error as Error).message });
  }
};
