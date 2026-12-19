import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import { getBuyerOverviewController } from "./buyer-dashboard.controller.js";

const buyerRouter = Router();

// All buyer dashboard routes require authentication and user role
buyerRouter.use(authenticate, authorize(["user"]));

/**
 * GET /api/v1/analytics/buyer — Buyer dashboard overview (BUY-009).
 */
buyerRouter.get("/analytics/buyer", getBuyerOverviewController);

export default buyerRouter;