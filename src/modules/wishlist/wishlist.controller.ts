import type { Request, Response } from "express";
import {
  getWishlist,
  addListing,
  removeListing,
  WishlistError,
} from "./wishlist.service.js";
import type { AuthUser } from "../../middlewares/authenticate.js";

/**
 * Wishlist controllers (EP-WIS-01..03).
 *
 * The actor always comes from `req.user` — set by the `authenticate`
 * middleware from the verified JWT + MongoDB record. No user id is ever
 * read from the body or query (SEC-006 / docs/08 §11.2).
 */

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

const getAuthUser = (req: Request): AuthUser | undefined =>
  (req as Request & { user?: AuthUser }).user;

/** Single place that maps thrown errors to the documented response shape. */
const respondError = (res: Response, error: unknown): void => {
  if (error instanceof WishlistError) {
    res.status(error.status).json({
      success: false,
      message: error.message,
      code: error.code,
    });
    return;
  }
  // Log the cause server-side without leaking internals to the client.
  console.error(
    "Wishlist request failed:",
    (error as Error).name,
    (error as Error).message,
  );
  res.status(500).json({
    success: false,
    message: "Wishlist request failed",
    code: "INTERNAL",
  });
};

/**
 * GET /api/v1/wishlist — list the caller's saved listings (EP-WIS-01).
 * Query: `page`, `limit` (clamped server-side).
 */
export const getWishlistController = async (req: Request, res: Response) => {
  try {
    const user = getAuthUser(req);
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
        code: "UNAUTHENTICATED",
      });
      return;
    }

    const { items, meta } = await getWishlist(
      user.id,
      req.query.page,
      req.query.limit,
    );

    res.status(200).json({ success: true, data: items, meta });
  } catch (error) {
    respondError(res, error);
  }
};

/**
 * POST /api/v1/wishlist/:listingId — save a listing (EP-WIS-02).
 * Idempotent: repeating the call returns 200 again (never 409).
 */
export const addToWishlistController = async (req: Request, res: Response) => {
  try {
    const user = getAuthUser(req);
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
        code: "UNAUTHENTICATED",
      });
      return;
    }

    // Express 5 types params as `string | string[]` — narrow before use.
    const { listingId } = req.params;
    if (typeof listingId !== "string" || !OBJECT_ID_RE.test(listingId)) {
      res.status(400).json({
        success: false,
        message: "Invalid listing id",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    const data = await addListing(user.id, listingId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    respondError(res, error);
  }
};

/**
 * DELETE /api/v1/wishlist/:listingId — remove a listing (EP-WIS-03).
 * Idempotent: removing an absent id is a harmless no-op → 200.
 */
export const removeFromWishlistController = async (
  req: Request,
  res: Response,
) => {
  try {
    const user = getAuthUser(req);
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
        code: "UNAUTHENTICATED",
      });
      return;
    }

    // Express 5 types params as `string | string[]` — narrow before use.
    const { listingId } = req.params;
    if (typeof listingId !== "string" || !OBJECT_ID_RE.test(listingId)) {
      res.status(400).json({
        success: false,
        message: "Invalid listing id",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    const data = await removeListing(user.id, listingId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    respondError(res, error);
  }
};
