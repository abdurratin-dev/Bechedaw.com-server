import { Request, Response } from "express";
import { getAllReviews, removeReview } from "./review.service.js";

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
