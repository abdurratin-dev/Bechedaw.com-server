import { Request, Response } from "express";
import { getAllTransactions } from "./payment.service.js";

/**
 * GET /api/v1/admin/transactions — View all transactions (EP-ADM-07).
 */
export const getAllTransactionsController = async (req: Request, res: Response) => {
  try {
    const result = await getAllTransactions(req.query);
    res.status(200).json({ success: true, data: result.payments, meta: result.meta, revenue: result.revenue });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch transactions", error: (error as Error).message });
  }
};
