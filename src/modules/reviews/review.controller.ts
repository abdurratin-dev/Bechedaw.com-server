import { Request, Response } from "express";
import {
  getAllReviews,
  removeReview,
  getUserReviews,
  createReview,
} from "./review.service.js";

/**
 * GET /api/v1/admin/reviews — List all reviews (EP-REV-04).
 */
export const getAllReviewsController = async (req: Request, res: Response) => {
  try {
    const result = await getAllReviews(req.query);
    res.status(200).json({ success: true, data: result.reviews, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch reviews", error: (error as Error).message });
  }
};

/**
 * DELETE /api/v1/admin/reviews/:id — Remove review (EP-REV-05).
 */
export const removeReviewController = async (req: Request, res: Response) => {
  try {
    const result = await removeReview(req.params.id as string);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Review not found") {
      res.status(404).json({ success: false, message: "Review not found", code: "NOT_FOUND" });
    } else {
      res.status(500).json({ success: false, message: "Failed to remove review", error: msg });
    }
  }
};

/**
 * GET /api/v1/reviews/me — My Reviews (buyer's own reviews) (EP-REV-03).
 */
export const getUserReviewsController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const result = await getUserReviews(userId, req.query as any);
    res.status(200).json({ success: true, data: result.reviews, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch reviews", error: (error as Error).message });
  }
};

/**
 * POST /api/v1/reviews — Submit review for delivered order (EP-REV-01).
 */
export const createReviewController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const { orderId, rating, comment } = req.body;

    if (!orderId || !rating) {
      res.status(400).json({ success: false, message: "Order ID and rating are required", code: "VALIDATION_ERROR" });
      return;
    }

    const review = await createReview(userId, { orderId, rating, comment });
    res.status(201).json({ success: true, data: review });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Order not found") {
      res.status(404).json({ success: false, message: "Order not found", code: "NOT_FOUND" });
    } else if (msg === "Not owner") {
      res.status(403).json({ success: false, message: "Not owner", code: "NOT_OWNER" });
    } else if (msg === "Review not allowed") {
      res.status(422).json({ success: false, message: "Review not allowed - order must be delivered", code: "REVIEW_NOT_ALLOWED" });
    } else if (msg === "Duplicate review") {
      res.status(409).json({ success: false, message: "Review already exists for this order", code: "DUPLICATE_REVIEW" });
    } else {
      res.status(500).json({ success: false, message: "Failed to create review", error: msg });
    }
  }
};
