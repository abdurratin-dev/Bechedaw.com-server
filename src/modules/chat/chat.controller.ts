import { Request, Response } from "express";
import {
  chatService,
  ChatValidationError,
  ChatUpstreamError,
} from "./chat.service.js";
import type { AuthUser } from "../../middlewares/authenticate.js";

/**
 * POST /api/v1/chat — Bechedaw AI endpoint.
 *
 * The route is behind `authenticate`, so `req.user` is loaded from MongoDB
 * by the auth middleware — the role used for role-aware assistance is
 * database-authoritative and never taken from the request body (Phase 4).
 *
 * Response contract is unchanged: `{ success: true, data: "<markdown text>" }`.
 */
export const chatController = async (req: Request, res: Response) => {
  try {
    const user = (req as Request & { user?: AuthUser }).user;
    const body = (req.body ?? {}) as { message?: unknown; history?: unknown };

    if (typeof body.message !== "string" || !body.message.trim()) {
      res.status(400).json({
        success: false,
        message: "Message is required",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    const reply = await chatService({
      message: body.message,
      history: body.history,
      user,
    });

    res.status(200).json({
      success: true,
      data: reply,
    });
  } catch (error) {
    const err = error as Error & { status?: number; code?: string };

    if (err instanceof ChatValidationError || err instanceof ChatUpstreamError) {
      res.status(err.status).json({
        success: false,
        message: err.message,
        code: err.code,
      });
      return;
    }

    // Unexpected internal error — generic message, no stack exposure.
    console.error("Chat request failed:", err.name, err.message);
    res.status(500).json({
      success: false,
      message: "Failed to process chat message",
      code: "INTERNAL",
    });
  }
};
