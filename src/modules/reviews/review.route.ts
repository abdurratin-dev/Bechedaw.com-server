import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAllReviewsController,
  removeReviewController,
} from "./review.controller.js";
import {
  getUserReviewsController,
  createReviewController,
} from "./review.controller.js";

const reviewsRouter = Router();

// ===== Public review routes =====
// These must come BEFORE the auth middleware

/**
 * GET /api/v1/reviews — List all reviews (public, supports listingId filter) (EP-REV-04).
 */
reviewsRouter.get("/v1/admin",authenticate,authorize(["admin"]), getAllReviewsController);

/**
 * DELETE /api/v1/admin/reviews/:id — Remove review (EP-REV-05).
 */
reviewsRouter.delete("/:id", removeReviewController);

// ===== User-scoped review routes (require authentication) =====
reviewsRouter.use(authenticate, authorize(["user", "seller"]));

/**
 * GET /api/v1/reviews/me — My Reviews (EP-REV-03).
 */
reviewsRouter.get("/me", getUserReviewsController);

/**
 * POST /api/v1/reviews — Submit review for delivered order (EP-REV-01).
 */
reviewsRouter.post("/", createReviewController);

export default reviewsRouter;