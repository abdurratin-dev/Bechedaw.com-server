import { Request } from "express";
import { Listing } from "./listing.model.js";
import { ObjectId } from "mongodb";

/**
 * Get listings with optional query params for public browse or admin view.
 * By default, only approved/active listings are shown for public browsing.
 */
export const getListingService = async (query?: any) => {
  // 1. Default Match Conditions
  const match: any = { isDeleted: { $ne: true } };

  // Status Filter
  if (query?.status) {
    match.status = query.status;
  } else {
    match.status = { $in: ["approved", "active"] };
  }

  // Category Filter
  if (query?.categoryId) {
    match.categoryId = query.categoryId;
  }

  // Condition Filter
  if (query?.condition) {
    match.condition = query.condition;
  }

  // Price Range Filter
  if (query?.minPrice || query?.maxPrice) {
    match.price = {};
    if (query.minPrice) match.price.$gte = parseFloat(query.minPrice);
    if (query.maxPrice) match.price.$lte = parseFloat(query.maxPrice);
  }

  // Location Filter (Case-insensitive regex)
  if (query?.location) {
    match.location = { $regex: query.location, $options: "i" };
  }

  // Search Query (Title or Description)
  if (query?.q) {
    match.$or = [
      { title: { $regex: query.q, $options: "i" } },
      { description: { $regex: query.q, $options: "i" } },
    ];
  }

  // 2. Sort Order
  const sortOrder: any = {};
  if (query?.sort === "price_asc") sortOrder.price = 1;
  else if (query?.sort === "price_desc") sortOrder.price = -1;
  else if (query?.sort === "newest") sortOrder.createdAt = -1;
  else if (query?.sort === "popular") sortOrder.views = -1;
  else sortOrder.createdAt = -1;

  // 3. Pagination
  const page = parseInt(query?.page as string, 10) || 1;
  const limit = parseInt(query?.limit as string, 10) || 12;
  const skip = (page - 1) * limit;

  // 4. Aggregation Pipeline
  const pipeline: any[] = [
    // Stage 1: Filter Data
    { $match: match },

    // Stage 2: Populate Category
    {
      $lookup: {
        from: "categories",
        localField: "categoryId",
        foreignField: "_id",
        as: "categoryInfo",
      },
    },

    // Stage 3: Populate Seller
    {
      $lookup: {
        from: "user",
        localField: "sellerId",
        foreignField: "_id",
        as: "sellerInfo",
      },
    },

    // Stage 4: Unwind Arrays to Objects
    {
      $unwind: {
        path: "$categoryInfo",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $unwind: {
        path: "$sellerInfo",
        preserveNullAndEmptyArrays: true,
      },
    },

    // Stage 5: Facet for Pagination & Count (Single Query)
    {
      $facet: {
        metadata: [{ $count: "total" }],
        data: [{ $sort: sortOrder }, { $skip: skip }, { $limit: limit }],
      },
    },

    // Stage 6: Project Final Output
    {
      $project: {
        data: 1,
        total: { $arrayElemAt: ["$metadata.total", 0] },
      },
    },
  ];

  // 5. Execute Aggregation
  const result = await Listing.aggregate(pipeline);
  const { data: listings, total = 0 } = result[0] || { data: [], total: 0 };

  // 6. Return Response
  return {
    listings,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Get a single listing by ID for public detail view.
 */
export const getListingByIdService = async (listingId: string) => {
  const obListingId = new ObjectId(listingId);
  const listing = await Listing.aggregate([
    { $match: { _id: obListingId } },
    {
      $addFields: {
        sellerObjectId: {
          $toObjectId: "$sellerId",
        },
      },
    },
    {
      $lookup: {
        from: "reviews",
        localField: "sellerObjectId",
        foreignField: "sellerId",
        as: "reviews",
      },
    },
    {
      $lookup: {
        from: "user",
        localField: "sellerObjectId",
        foreignField: "_id",
        as: "seller",
      },
    },
    {
      $unwind : "$seller"
    }
  ]);

  console.log(listing);

  if (!listing[0]) {
    throw new Error("Listing not found");
  }

  // Only allow viewing approved/active listings publicly
  if (!["approved", "active"].includes(listing[0].status)) {
    throw new Error("Listing not available");
  }

  return listing[0];
};

/**
 * Create a new listing.
 */
export const createListingService = async (req: Request) => {
  const result = await Listing.create(req.body);
  return result;
};
