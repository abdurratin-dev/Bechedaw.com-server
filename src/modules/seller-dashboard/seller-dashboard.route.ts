import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize, requireApprovedSeller } from "../../middlewares/rbac.js";
import {
  getSellerOverviewController,
  getSellerListingsController,
  createSellerListingController,
  getSellerListingDetailController,
  updateSellerListingController,
  deleteSellerListingController,
  getSellerSalesController,
  getSellerSaleDetailController,
  updateOrderStatusController,
  getSellerPurchasesController,
  getSellerProfileController,
  updateSellerProfileController,
} from "./seller-dashboard.controller.js";

const sellerRouter = Router();

// All seller dashboard routes require authentication
sellerRouter.use(authenticate);

// Require approved seller status for all seller dashboard routes
sellerRouter.use(requireApprovedSeller);

/**
 * GET /api/v1/seller/overview — Seller dashboard overview (SD-002, ANL-001).
 */
sellerRouter.get("/overview", getSellerOverviewController);

/**
 * GET /api/v1/seller/listings — List seller's own listings with search/filter/pagination (SD-003).
 */
sellerRouter.get("/listings", getSellerListingsController);

/**
 * POST /api/v1/seller/listings — Create listing (saved as pending) (SD-005).
 */
sellerRouter.post("/listings", createSellerListingController);

/**
 * GET /api/v1/seller/listings/:id — Get listing detail (SD-004).
 */
sellerRouter.get("/listings/:id", getSellerListingDetailController);

/**
 * PATCH /api/v1/seller/listings/:id — Update listing (owner only) (SD-006).
 */
sellerRouter.patch("/listings/:id", updateSellerListingController);

/**
 * DELETE /api/v1/seller/listings/:id — Delete listing (preserve order history) (SD-004).
 */
sellerRouter.delete("/listings/:id", deleteSellerListingController);

/**
 * GET /api/v1/seller/sales — List seller's sales orders (SD-007).
 */
sellerRouter.get("/sales", getSellerSalesController);

/**
 * GET /api/v1/seller/sales/:id — Order detail view.
 */
sellerRouter.get("/sales/:id", getSellerSaleDetailController);

/**
 * PATCH /api/v1/seller/sales/:id/status — Update order status (valid transitions only) (SD-008).
 */
sellerRouter.patch("/sales/:id/status", updateOrderStatusController);

/**
 * GET /api/v1/seller/purchases — List seller's purchases as buyer (SD-009).
 */
sellerRouter.get("/purchases", getSellerPurchasesController);

/**
 * GET /api/v1/seller/profile — Get seller profile (SD-010).
 */
sellerRouter.get("/profile", getSellerProfileController);

/**
 * PATCH /api/v1/seller/profile — Update seller profile (SD-010).
 */
sellerRouter.patch("/profile", updateSellerProfileController);

export default sellerRouter;