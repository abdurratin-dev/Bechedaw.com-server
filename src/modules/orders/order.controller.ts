import { Request, Response } from "express";
import {
  getAllOrders,
  getOrderById,
  refundOrder,
  getUserOrders,
  getUserOrderById,
  markOrderAsDelivered,
  createOrder,
} from "./order.service.js";

/**
 * GET /api/v1/admin/orders — Admin order management (EP-ADM-04).
 */
export const getAllOrdersController = async (req: Request, res: Response) => {
  try {
    const result = await getAllOrders(req.query);
    res.status(200).json({ success: true, data: result.orders, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch orders", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/admin/orders/:id — Order detail (EP-ADM-05).
 */
export const getOrderByIdController = async (req: Request, res: Response) => {
  try {
    const order = await getOrderById(req.params.id as string);
    if (!order) {
      res.status(404).json({ success: false, message: "Order not found", code: "NOT_FOUND" });
      return;
    }
    res.status(200).json({ success: true, data: { order } });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch order", error: (error as Error).message });
  }
};

/**
 * PATCH /api/v1/admin/orders/:id/refund — Handle refund request (EP-ADM-06).
 */
export const refundOrderController = async (req: Request, res: Response) => {
  try {
    const { reason } = req.body;
    if (!reason || reason.trim().length === 0) {
      res.status(400).json({ success: false, message: "Reason is required", code: "VALIDATION_ERROR" });
      return;
    }
    const result = await refundOrder(req.params.id as string, reason.trim());
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Order not found") {
      res.status(404).json({ success: false, message: "Order not found", code: "NOT_FOUND" });
    } else if (msg === "Order is not paid") {
      res.status(422).json({ success: false, message: "Order is not paid", code: "UNPROCESSABLE" });
    } else if (msg === "Order is not refundable") {
      res.status(422).json({ success: false, message: "Order is not refundable", code: "UNPROCESSABLE" });
    } else {
      res.status(500).json({ success: false, message: "Failed to process refund", error: msg });
    }
  }
};

/**
 * POST /api/v1/orders — Create order (buyer) (EP-ORD-01).
 */
export const createOrderController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const { listingId, shippingAddress } = req.body;

    if (!listingId || !shippingAddress) {
      res.status(400).json({ success: false, message: "Listing ID and shipping address are required", code: "VALIDATION_ERROR" });
      return;
    }

    const order = await createOrder(userId, { listingId, shippingAddress });
    res.status(201).json({ success: true, data: order });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Listing not found") {
      res.status(404).json({ success: false, message: "Listing not found", code: "NOT_FOUND" });
    } else if (msg === "Listing is not available for purchase") {
      res.status(409).json({ success: false, message: "Listing is not available for purchase", code: "CONFLICT" });
    } else if (msg === "Cannot purchase your own listing") {
      res.status(403).json({ success: false, message: "Cannot purchase your own listing", code: "FORBIDDEN" });
    } else {
      res.status(500).json({ success: false, message: "Failed to create order", error: msg });
    }
  }
};

/**
 * GET /api/v1/orders — My Orders (buyer's own orders) (EP-ORD-02).
 */
export const getUserOrdersController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const result = await getUserOrders(userId, req.query as any);
    res.status(200).json({ success: true, data: result.orders, meta: result.meta });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch orders", error: (error as Error).message });
  }
};

/**
 * GET /api/v1/orders/:id — Order detail (buyer or seller) (EP-ORD-04).
 */
export const getUserOrderByIdController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const userRole = (req as any).user?.role;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const order = await getUserOrderById(req.params.id as string, userId, userRole);
    res.status(200).json({ success: true, data: { order } });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Order not found") {
      res.status(404).json({ success: false, message: "Order not found", code: "NOT_FOUND" });
    } else if (msg === "Not owner") {
      res.status(403).json({ success: false, message: "Not owner", code: "NOT_OWNER" });
    } else {
      res.status(500).json({ success: false, message: "Failed to fetch order", error: msg });
    }
  }
};

/**
 * PATCH /api/v1/orders/:id/deliver — Mark order as delivered (buyer) (EP-ORD-06).
 */
export const markOrderAsDeliveredController = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: "Authentication required", code: "UNAUTHENTICATED" });
      return;
    }
    const result = await markOrderAsDelivered(req.params.id as string, userId);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Order not found") {
      res.status(404).json({ success: false, message: "Order not found", code: "NOT_FOUND" });
    } else if (msg === "Not owner") {
      res.status(403).json({ success: false, message: "Not owner", code: "NOT_OWNER" });
    } else if (msg === "Only shipped orders can be marked as delivered") {
      res.status(409).json({ success: false, message: "Only shipped orders can be marked as delivered", code: "CONFLICT" });
    } else if (msg === "Cannot mark unpaid order as delivered") {
      res.status(422).json({ success: false, message: "Cannot mark unpaid order as delivered", code: "UNPROCESSABLE" });
    } else {
      res.status(500).json({ success: false, message: "Failed to mark order as delivered", error: msg });
    }
  }
};
