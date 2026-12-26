import { Request, Response } from "express";
import {
  getAllSellerApplications,
  getSellerApplicationById,
  approveSellerApplication,
  rejectSellerApplication,
  getMySellerApplication,
} from "./seller.service.js";
import {
  getAllSellers,
  getSellerDetail,
  suspendSeller,
} from "./seller.service.js";

/**
 * GET /api/v1/admin/seller-applications — Review queue (EP-SEL-03).
 */
export const getAllSellerApplicationsController = async (req: Request, res: Response) => {
  try {
    const result = await getAllSellerApplications(req.query);
    res.status(200).json({ success: true, data: result.applications, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch seller applications", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/admin/seller-applications/:id — Application detail (EP-SEL-04).
 */
export const getSellerApplicationByIdController = async (req: Request, res: Response) => {
  try {
    const application = await getSellerApplicationById(req.params.id as string);
    if (!application) {
      res.status(404).json({ success: false, message: "Application not found", code: "NOT_FOUND" });
      return;
    }
    res.status(200).json({ success: true, data: { application, applicant: application.userId } });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch application", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/sellers/seller-applications/me — My seller application (EP-SEL-02).
 */
export const getMySellerApplicationController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const application = await getMySellerApplication(userId);
    if (!application) {
      res.status(200).json({ success: false, data: null });
      return;
    }
    res.status(200).json({ success: true, data: application });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch application", error: (error as Error).message });
  }
};

/**
 * PATCH /api/v1/admin/seller-applications/:id/approve — Approve application (EP-SEL-05).
 */
export const approveSellerApplicationController = async (req: Request, res: Response) => {
  try {
    const adminId = (req as any).user?.id;
    const { note } = req.body;
    const result = await approveSellerApplication(req.params.id as string, adminId, note);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Application not found") {
      res.status(404).json({ success: false, message: "Application not found", code: "NOT_FOUND" });
    } else if (msg === "Application already decided") {
      res.status(409).json({ success: false, message: "Application already decided", code: "CONFLICT" });
    } else {
      res.status(500).json({ success: false, message: "Failed to approve application", error: msg });
    }
  }
};

/**
 * PATCH /api/v1/admin/seller-applications/:id/reject — Reject application (EP-SEL-06).
 */
export const rejectSellerApplicationController = async (req: Request, res: Response) => {
  try {
    const adminId = (req as any).user?.id;
    const { reason } = req.body;
    const result = await rejectSellerApplication(req.params.id as string, adminId, reason);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Application not found") {
      res.status(404).json({ success: false, message: "Application not found", code: "NOT_FOUND" });
    } else if (msg === "Application already decided") {
      res.status(409).json({ success: false, message: "Application already decided", code: "CONFLICT" });
    } else {
      res.status(500).json({ success: false, message: "Failed to reject application", error: msg });
    }
  }
};

/**
 * GET /api/v1/admin/sellers — List all sellers (EP-ADM-01).
 */
export const getAllSellersController = async (req: Request, res: Response) => {
  try {
    const result = await getAllSellers(req.query);
    res.status(200).json({ success: true, data: result.sellers, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch sellers", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/admin/sellers/:id — Seller detail (EP-ADM-02).
 */
export const getSellerDetailController = async (req: Request, res: Response) => {
  try {
    const { page = 1 } = req.query;
    const result = await getSellerDetail(req.params.id as string, parseInt(page as string, 10));
    if (!result) {
      res.status(404).json({ success: false, message: "Seller not found", code: "NOT_FOUND" });
      return;
    }
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch seller detail", error: (error as Error).message });
  }
};

/**
 * PATCH /api/v1/admin/sellers/:id/suspend — Suspend/reinstate seller (EP-ADM-03).
 */
export const suspendSellerController = async (req: Request, res: Response) => {
  try {
    const { action, reason } = req.body;
    if (!action || !["suspend", "reinstate"].includes(action)) {
      res.status(400).json({ success: false, message: "Invalid action", code: "VALIDATION_ERROR" });
      return;
    }
    const result = await suspendSeller(req.params.id as string, action, reason);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Seller not found") {
      res.status(404).json({ success: false, message: "Seller not found", code: "NOT_FOUND" });
    } else {
      res.status(500).json({ success: false, message: "Failed to process action", error: msg });
    }
  }
};
