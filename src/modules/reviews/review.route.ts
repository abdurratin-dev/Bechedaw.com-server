import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAllReviewsController,
  removeReviewController,
} from "./review.controller.js";

const reviewsRouter = Router();

// All admin review routes require authentication and admin role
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
