import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getWishlistController,
  addToWishlistController,
  removeFromWishlistController,
} from "./wishlist.controller.js";

const wishlistRouter = Router();

// Wishlist is a buyer capability: User/Seller (as buyer) only — EP-WIS-*.
// The actor is always `req.user` from `authenticate`; everything is
// scoped to the caller's own wishlist (no cross-user access).
wishlistRouter.use(authenticate, authorize(["user", "seller"]));

/**
 * GET /api/v1/wishlist — list caller's saved listings (EP-WIS-01).
 */
wishlistRouter.get("/", getWishlistController);

/**
 * POST /api/v1/wishlist/:listingId — save a listing, idempotent (EP-WIS-02).
 */
wishlistRouter.post("/:listingId", addToWishlistController);

/**
 * DELETE /api/v1/wishlist/:listingId — remove a listing, idempotent (EP-WIS-03).
 */
wishlistRouter.delete("/:listingId", removeFromWishlistController);

export default wishlistRouter;
