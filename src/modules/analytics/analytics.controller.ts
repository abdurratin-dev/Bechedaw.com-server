import { Request, Response } from "express";
import {
  getAdminOverview,
  getSellerApplicationAnalytics,
  getSellerStats,
} from "./analytics.service.js";
import { getBuyerOverview } from "../buyer-dashboard/buyer-dashboard.service.js";

/**
 * GET /api/v1/analytics/admin
 * Admin dashboard overview statistics (AD-002, ANL-001…010).
 */
export const getAdminOverviewController = async (req: Request, res: Response) => {
  try {
    const months = req.query.months ? parseInt(req.query.months as string, 10) : 12;
    const data = await getAdminOverview(months);
    res.status(200).json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch admin overview", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/analytics/admin/seller-applications
 * Seller application analytics (ANL-007).
 */
export const getSellerApplicationAnalyticsController = async (req: Request, res: Response) => {
  try {
    const months = req.query.months ? parseInt(req.query.months as string, 10) : 12;
    const data = await getSellerApplicationAnalytics(months);
    res.status(200).json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch seller application analytics", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/analytics/seller
 * Seller dashboard overview (SD-002).
 */
export const getSellerStatsController = async (req: Request, res: Response) => {
  try {
    const sellerId = (req as any).user?.id;
    if (!sellerId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const data = await getSellerStats();
    // Filter to this seller only
    const sellerData = data.find((s: any) => s.sellerId === sellerId) || {
      sellerId,
      totalOrders: 0,
      totalRevenue: 0,
    };
    res.status(200).json({ success: true, data: sellerData });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch seller stats", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/analytics/buyer — Buyer dashboard overview (BUY-009).
 */
export const getBuyerOverviewController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const data = await getBuyerOverview(userId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch buyer overview", error: (error as Error).message });
  }
};
