import { Payment } from "./payment.model.js";
import { Order } from "../orders/order.model.js";
import { User } from "../auth/auth.model.js";

/**
 * Get all payment transactions for admin (EP-ADM-07).
 */
export const getAllTransactions = async (params: any) => {
  const { page = 1, limit = 20, status, method, from, to } = params;

  const match: any = {};
  if (status) match.status = status;
  if (method) match.method = method;
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [payments, total] = await Promise.all([
    Payment.find(match)
      .populate("orderId", "buyerId sellerId")
      .populate({
        path: "orderId",
        populate: [
          { path: "buyerId", select: "name" },
          { path: "sellerId", select: "name" },
        ],
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10)),
    Payment.countDocuments(match),
  ]);

  const totalPaid = payments.reduce((sum, p) => sum + (p.status === "paid" ? p.amount : 0), 0);

  return {
    payments,
    meta: { page: parseInt(page, 10), limit: parseInt(limit, 10), total, totalPages: Math.ceil(total / parseInt(limit, 10)) },
    revenue: { totalPaid, currency: "BDT" },
  };
};
