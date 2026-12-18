import { Request, Response } from "express";
import { getAllOrders, getOrderById, refundOrder } from "./order.service.js";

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
