import { Request, Response } from "express";
import { Transaction } from "./transection.model.js";
import { Order } from "../orders/order.model.js";

/**
 * GET /api/v1/transactions/v1/admin
 * Fetch all transactions with buyer/seller info and revenue summary
 */
export const getTransectionController = async (req: Request, res: Response) => {
  try {
    // Fetch all transactions with populated order info (buyer & seller)
    const transactions = await Transaction.find({})
      .populate({
        path: "orderId",
        select: "buyerId sellerId amount paymentStatus",
        populate: [
          { path: "buyerId", select: "name" },
          { path: "sellerId", select: "name" },
        ],
      })
      .sort({ createdAt: -1 })
      .lean();

    // Transform transactions to match frontend expected format
    const transactionRows = transactions.map((tx: any) => ({
      transactionId: tx.transactionId,
      orderId: tx.orderId._id || tx.orderId,
      buyerName: tx.orderId.buyerId?.name || "Unknown Buyer",
      sellerName: tx.orderId.sellerId?.name || "Unknown Seller",
      amount: tx.orderId?.amount || tx.amount,
      method: tx.method,
      status: tx.status,
      createdAt: tx.createdAt,
    }));

    // Calculate total revenue from paid transactions
    const paidTransactions = transactions.filter(
      (tx: any) => tx.orderId?.paymentStatus === "paid"
    );
    console.log(paidTransactions);
    const totalPaid = paidTransactions.reduce(
      (sum: number, tx: any) => sum + (tx.orderId?.amount || tx.amount || 0),
      0
    );

    const revenue = {
      totalPaid,
      currency: "BDT",
    };

    res.status(200).json({
      success: true,
      data: transactionRows,
      revenue,
    });
  } catch (error) {
    console.error("Transaction fetch error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch transactions",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};
