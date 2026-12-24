import { Request, Response } from "express";
import {
  getSellerOverview,
  getSellerListings,
  getSellerListingDetail,
  createSellerListing,
  updateSellerListing,
  deleteSellerListing,
  getSellerSales,
  getSellerSaleDetail,
  updateOrderStatus,
  getSellerPurchases,
  getSellerProfile,
  updateSellerProfile,
} from "./seller-dashboard.service.js";

/**
 * GET /api/v1/seller/overview — Seller dashboard overview (SD-002, ANL-001).
 */
export const getSellerOverviewController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const data = await getSellerOverview(sellerId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch seller overview", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/seller/listings — List seller's own listings (SD-003).
 */
export const getSellerListingsController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const result = await getSellerListings(sellerId, req.query as any);
    res.status(200).json({ success: true, data: result.listings, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch listings", error: (error as Error).message });
  }
};

/**
 * POST /api/v1/seller/listings — Create listing (SD-005).
 */
export const createSellerListingController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const listing = await createSellerListing(sellerId, req.body);
    res.status(201).json({ success: true, data: listing });
  } catch (error) {
    const msg = (error as Error).message;
    res.status(400).json({ success: false, message: msg || "Failed to create listing" });
  }
};

/**
 * GET /api/v1/seller/listings/:id — Get listing detail (SD-004).
 */
export const getSellerListingDetailController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const listing = await getSellerListingDetail(sellerId, req.params.id as string as string);
    if (!listing) {
      res.status(404).json({ success: false, message: "Listing not found", code: "NOT_FOUND" });
      return;
    }
    res.status(200).json({ success: true, data: listing });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch listing", error: (error as Error).message });
  }
};

/**
 * PATCH /api/v1/seller/listings/:id — Update listing (SD-006).
 */
export const updateSellerListingController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    // console.log(req.params.id);
    const listing = await updateSellerListing(sellerId, req.params.id as string, req.body);
    res.status(200).json({ success: true, data: listing });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Listing not found or not owned by this seller") {
      res.status(404).json({ success: false, message: msg, code: "NOT_FOUND" });
    } else {
      res.status(400).json({ success: false, message: msg });
    }
  }
};

/**
 * DELETE /api/v1/seller/listings/:id — Delete listing (SD-004).
 */
export const deleteSellerListingController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const result = await deleteSellerListing(sellerId, req.params.id as string);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Listing not found or not owned by this seller") {
      res.status(404).json({ success: false, message: msg, code: "NOT_FOUND" });
    } else {
      res.status(500).json({ success: false, message: msg });
    }
  }
};

/**
 * GET /api/v1/seller/sales — List seller's sales orders (SD-007).
 */
export const getSellerSalesController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const result = await getSellerSales(sellerId, req.query as any);
    res.status(200).json({ success: true, data: result.orders, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch sales", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/seller/sales/:id — Order detail view.
 */
export const getSellerSaleDetailController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const order = await getSellerSaleDetail(sellerId, req.params.id as string);
    if (!order) {
      res.status(404).json({ success: false, message: "Order not found", code: "NOT_FOUND" });
      return;
    }
    res.status(200).json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch order", error: (error as Error).message });
  }
};

/**
 * PATCH /api/v1/seller/sales/:id/status — Update order status (SD-008).
 */
export const updateOrderStatusController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const { status } = req.body;
    if (!status || !["shipped", "refunded"].includes(status)) {
      res.status(400).json({ success: false, message: "Invalid status", code: "VALIDATION_ERROR" });
      return;
    }
    const order = await updateOrderStatus(sellerId, req.params.id as string, status as "shipped" | "refunded");
    res.status(200).json({ success: true, data: order });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg.includes("not found") || msg.includes("Not found")) {
      res.status(404).json({ success: false, message: msg, code: "NOT_FOUND" });
    } else {
      res.status(400).json({ success: false, message: msg });
    }
  }
};

/**
 * GET /api/v1/seller/purchases — List seller's purchases as buyer (SD-009).
 */
export const getSellerPurchasesController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const purchases = await getSellerPurchases(sellerId);
    res.status(200).json({ success: true, data: purchases });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch purchases", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/seller/profile — Get seller profile (SD-010).
 */
export const getSellerProfileController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const profile = await getSellerProfile(sellerId);
    res.status(200).json({ success: true, data: profile });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Seller profile not found") {
      res.status(404).json({ success: false, message: msg, code: "NOT_FOUND" });
    } else {
      res.status(500).json({ success: false, message: msg });
    }
  }
};

/**
 * PATCH /api/v1/seller/profile — Update seller profile (SD-010).
 */
export const updateSellerProfileController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const profile = await updateSellerProfile(sellerId, req.body);
    res.status(200).json({ success: true, data: profile });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Seller profile not found") {
      res.status(404).json({ success: false, message: msg, code: "NOT_FOUND" });
    } else {
      res.status(400).json({ success: false, message: msg });
    }
  }
};