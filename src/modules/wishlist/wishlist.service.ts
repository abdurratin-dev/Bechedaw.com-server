import mongoose from "mongoose";
import { User } from "../auth/auth.model.js";
import { Listing } from "../listing/listing.model.js";

/**
 * Wishlist service (EP-WIS-01..03, WF-17, BUY-021).
 *
 * Favorites live in `users.wishlist` as an array of Listing ids with
 * set semantics:
 *   - add    → `$addToSet` (idempotent — repeat is a harmless 200)
 *   - remove → `$pull`     (idempotent — absent id is a harmless 200)
 *
 * Everything is scoped to the authenticated caller (token subject);
 * no client-supplied user id is ever accepted (SEC-006).
 *
 * Reads project listing cards for live ids only — deleted listings and
 * ids that no longer resolve are silently skipped (orphan-id assumption,
 * docs/05 §9 · docs/07 WF-17).
 */

/** Only publicly visible listings may appear in a wishlist (same rule as browse). */
const PUBLIC_STATUS = ["approved", "active"] as const;

const LISTING_CARD_FIELDS =
  "title description price condition location images views isFeatured status categoryId sellerId createdAt";

const DEFAULT_LIMIT = 12;
const MIN_LIMIT = 1;
const MAX_LIMIT = 100;

/** Typed error carrying the HTTP status the controller should answer with. */
export class WishlistError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "WishlistError";
    this.status = status;
    this.code = code;
  }
}

export interface WishlistMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GetWishlistResult {
  items: Array<Record<string, unknown>>;
  meta: WishlistMeta;
}

/** Clamp pagination input (docs/05 §9: "pagination clamp"). */
const clampPagination = (page: unknown, limit: unknown) => {
  const parsedPage = Math.floor(Number(page));
  const parsedLimit = Math.floor(Number(limit));
  return {
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    limit: Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, MIN_LIMIT), MAX_LIMIT)
      : DEFAULT_LIMIT,
  };
};

/**
 * EP-WIS-01 — list the caller's saved listings as listing cards.
 * Orphaned/invalid ids and non-public listings are skipped silently;
 * pagination is computed over the surviving items so pages stay full.
 */
export const getWishlist = async (
  userId: string,
  page: unknown,
  limit: unknown,
): Promise<GetWishlistResult> => {
  const { page: safePage, limit: safeLimit } = clampPagination(page, limit);

  const user = await User.findById(userId)
    .select("wishlist")
    .lean<{ wishlist?: unknown[] }>();

  if (!user) {
    throw new WishlistError("User not found", 404, "NOT_FOUND");
  }

  // Preserve insertion order; drop malformed ids and duplicates defensively.
  const rawIds = Array.isArray(user.wishlist) ? user.wishlist : [];
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const raw of rawIds) {
    const id = String(raw);
    if (mongoose.isValidObjectId(id) && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }

  // Wishlists are small: resolve all live matches once, then re-order by
  // the wishlist array so the returned page follows save order.
  const docs =
    ids.length > 0
      ? await Listing.find({
          _id: { $in: ids },
          isDeleted: { $ne: true },
          status: { $in: PUBLIC_STATUS },
        })
          .select(LISTING_CARD_FIELDS)
          .lean()
      : [];

  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
  const items = ids
    .map((id) => byId.get(id))
    .filter((doc): doc is NonNullable<typeof doc> => doc !== undefined);

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const currentPage = Math.min(safePage, totalPages);
  const start = (currentPage - 1) * safeLimit;

  return {
    items: items.slice(start, start + safeLimit),
    meta: { page: currentPage, limit: safeLimit, total, totalPages },
  };
};

/**
 * EP-WIS-02 — save a listing (idempotent via `$addToSet`).
 * Validation: valid ObjectId, listing exists and is publicly visible.
 */
export const addListing = async (
  userId: string,
  listingId: string,
): Promise<{ listingId: string; added: true; wishlistCount: number }> => {
  const listing = await Listing.findOne({
    _id: listingId,
    isDeleted: { $ne: true },
    status: { $in: PUBLIC_STATUS },
  })
    .select("_id")
    .lean();

  if (!listing) {
    throw new WishlistError("Listing not found", 404, "NOT_FOUND");
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $addToSet: { wishlist: listingId } },
    { new: true },
  )
    .select("wishlist")
    .lean<{ wishlist?: unknown[] }>();

  if (!user) {
    throw new WishlistError("User not found", 404, "NOT_FOUND");
  }

  return {
    listingId,
    added: true,
    wishlistCount: (user.wishlist || []).length,
  };
};

/**
 * EP-WIS-03 — remove a listing (idempotent via `$pull`).
 * Removing an id that is not saved is a harmless no-op → 200.
 */
export const removeListing = async (
  userId: string,
  listingId: string,
): Promise<{ listingId: string; added: false; wishlistCount: number }> => {
  const user = await User.findByIdAndUpdate(
    userId,
    { $pull: { wishlist: listingId } },
    { new: true },
  )
    .select("wishlist")
    .lean<{ wishlist?: unknown[] }>();

  if (!user) {
    throw new WishlistError("User not found", 404, "NOT_FOUND");
  }

  return {
    listingId,
    added: false,
    wishlistCount: (user.wishlist || []).length,
  };
};
