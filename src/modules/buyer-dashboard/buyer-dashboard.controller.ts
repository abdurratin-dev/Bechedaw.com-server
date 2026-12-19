import { Request, Response } from "express";
import { getBuyerOverview } from "./buyer-dashboard.service.js";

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