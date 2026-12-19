import { Request } from "express";
import { Listing } from "./listing.model.js";

/**
 * Get listings with optional query params for public browse or admin view.
 * By default, only approved/active listings are shown for public browsing.
 */
export const getListingService = async (query?: any) => {
  const match: any = { isDeleted: { $ne: true } };

  // Default: only show publicly visible listings
  if (query?.status) {
    match.status = query.status;
  } else {
    match.status = { $in: ["approved", "active"] };
  }

  // Public filters
  if (query?.categoryId) match.categoryId = query.categoryId;
  if (query?.condition) match.condition = query.condition;
  if (query?.minPrice || query?.maxPrice) {
    match.price = {};
    if (query.minPrice) match.price.$gte = parseFloat(query.minPrice);
    if (query.maxPrice) match.price.$lte = parseFloat(query.maxPrice);
  }
  if (query?.location) match.location = { $regex: query.location, $options: "i" };
  if (query?.q) {
    match.$or = [
      { title: { $regex: query.q, $options: "i" } },
      { description: { $regex: query.q, $options: "i" } },
    ];
  }

  const sortOrder: any = {};
  if (query?.sort === "price_asc") sortOrder.price = 1;
  else if (query?.sort === "price_desc") sortOrder.price = -1;
  else if (query?.sort === "newest") sortOrder.createdAt = -1;
  else if (query?.sort === "popular") sortOrder.views = -1;
  else sortOrder.createdAt = -1;

  const page = parseInt(query?.page as string, 10) || 1;
  const limit = parseInt(query?.limit as string, 10) || 12;
  const skip = (page - 1) * limit;

  const [listings, total] = await Promise.all([
    Listing.find(match)
      .populate("categoryId", "name")
      .populate("sellerId", "name")
      .sort(sortOrder)
      .skip(skip)
      .limit(limit),
    Listing.countDocuments(match),
  ]);

  return { listings, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

/**
 * Get a single listing by ID for public detail view.
 */
export const getListingByIdService = async (listingId: string) => {
  const listing = await Listing.findById(listingId);

  if (!listing) {
    throw new Error("Listing not found");
  }

  // Only allow viewing approved/active listings publicly
  if (!["approved", "active"].includes(listing.status)) {
    throw new Error("Listing not available");
  }

  return listing;
};

/**
 * Create a new listing.
 */
export const createListingService = async (req: Request) => {
  const result = await Listing.create(req.body);
  return result;
};
