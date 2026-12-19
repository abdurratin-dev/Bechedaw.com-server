import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAdminOverviewController,
  getSellerApplicationAnalyticsController,
  getSellerStatsController,
  getBuyerOverviewController,
} from "./analytics.controller.js";

const analyticsRouter = Router();

// All analytics routes require authentication
analyticsRouter.use(authenticate);

/**
 * GET /api/v1/analytics/admin — Admin dashboard overview (Admin only)
 */
analyticsRouter.get("/admin", authorize(["admin"]), getAdminOverviewController);

/**
 * GET /api/v1/analytics/admin/seller-applications — Seller application analytics (Admin only)
 */
analyticsRouter.get(
  "/admin/seller-applications",
  authorize(["admin"]),
  getSellerApplicationAnalyticsController
);

/**
 * GET /api/v1/analytics/seller — Seller dashboard overview (Seller approved only)
 */
analyticsRouter.get("/seller", authorize(["seller"]), getSellerStatsController);

/**
 * GET /api/v1/analytics/buyer — Buyer dashboard overview (User/Seller as buyer)
 */
analyticsRouter.get("/buyer", authorize(["user", "seller"]), getBuyerOverviewController);

export default analyticsRouter;
