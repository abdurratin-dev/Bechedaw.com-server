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

// ===== User-scoped review routes =====
// These must come BEFORE the admin middleware

/**
 * GET /api/v1/reviews/me — My Reviews (EP-REV-03).
 */
reviewsRouter.get("/me", authenticate, authorize(["user", "seller"]), getUserReviewsController);

/**
 * POST /api/v1/reviews — Submit review for delivered order (EP-REV-01).
 */
reviewsRouter.post("/", authenticate, authorize(["user", "seller"]), createReviewController);

// ===== Admin review routes (require admin role) =====
reviewsRouter.use(authenticate, authorize(["admin"]));

/**
 * GET /api/v1/admin/reviews — List all reviews (EP-REV-04).
 */
reviewsRouter.get("/", getAllReviewsController);

/**
 * DELETE /api/v1/admin/reviews/:id — Remove review (EP-REV-05).
 */
reviewsRouter.delete("/:id", removeReviewController);

export default reviewsRouter;