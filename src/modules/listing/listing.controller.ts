import { Request, Response } from "express";
import { Listing } from "./listing.model.js";
import {
  createListingService,
  getListingService,
  getListingByIdService,
} from "./listing.service.js";

/**
 * GET /api/v1/listings — Public listing browse (existing).
 */
export const getListingController = async (req: Request, res: Response) => {
  const data = await getListingService(req.query);
  res.status(200).json({ success: true, data });
};

/**
 * GET /api/v1/listings/:id — Public listing detail (existing).
 */
export const getListingByIdController = async (req: Request, res: Response) => {
  try {
    const listing = await getListingByIdService(req.params.id as string);
    res.status(200).json({ success: true, data: listing });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "Listing not found" || msg === "Listing not available") {
      res
        .status(404)
        .json({
          success: false,
          message: "Listing not found",
          code: "NOT_FOUND",
        });
    } else {
      res
        .status(500)
        .json({
          success: false,
          message: "Failed to fetch listing",
          error: msg,
        });
    }
  }
};

/**
 * POST /api/v1/listings — Create listing (existing).
 */
export const createListingController = async (req: Request, res: Response) => {
  const result = await createListingService(req);
  res.status(201).json(result);
};

/**
 * GET /api/v1/admin/listings — Admin view all listings with search/filter/sort (EP-LST-08).
 */
export const getAllAdminListingsController = async (
  req: Request,
  res: Response,
) => {
  try {
    // 1. Query Parameters Parse
    const page = typeof req.query.page === "string" ? parseInt(req.query.page, 10) : 1;
    const limit = typeof req.query.limit === "string" ? parseInt(req.query.limit, 10) : 20;
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const categoryId = typeof req.query.categoryId === "string" ? req.query.categoryId : undefined;
    const sellerId = typeof req.query.sellerId === "string" ? req.query.sellerId : undefined;
    const sort = typeof req.query.sort === "string" ? req.query.sort : "createdAt_desc";

    // 2. Dynamic Match Conditions
    const match: any = { isDeleted: { $ne: true } };
    if (status) match.status = status;
    if (categoryId) match.categoryId = categoryId;
    if (sellerId) match.sellerId = sellerId;
    
    if (q) {
      match.$or = [
        { title: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
      ];
    }

    // 3. Dynamic Sort Conditions
    const sortOrder: any = {};
    if (sort === "price_asc") sortOrder.price = 1;
    else if (sort === "price_desc") sortOrder.price = -1;
    else if (sort === "newest") sortOrder.createdAt = -1;
    else if (sort === "popular") sortOrder.views = -1;
    else sortOrder.createdAt = -1;

    const skip = (page - 1) * limit;

    // 4. Aggregation Pipeline
    const pipeline: any[] = [
      // Stage 1: Filter Data
      { $match: match },

      // Stage 5: Facet for Pagination & Count (Single Query Optimization)
      {
        $facet: {
          metadata: [{ $count: "total" }],
          data: [
            { $sort: sortOrder },
            { $skip: skip },
            { $limit: limit },
          ],
        },
      },

      // Stage 6: Project to format the final output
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

    // 6. Send Response
    res.status(200).json({
      success: true,
      data: listings,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch listings",
      error: (error as Error).message,
    });
  }
};

/**
 * PATCH /api/v1/admin/listings/:id/moderation — Approve/reject listing (EP-LST-09).
 */
export const moderateListingController = async (
  req: Request,
  res: Response,
) => {
  try {
    const { decision, reason } = req.body;
    if (!decision || !["approve", "reject"].includes(decision)) {
      res
        .status(400)
        .json({
          success: false,
          message: "Invalid decision",
          code: "VALIDATION_ERROR",
        });
      return;
    }

    const listing = await Listing.findById(req.params.id as string);
    if (!listing) {
      res
        .status(404)
        .json({
          success: false,
          message: "Listing not found",
          code: "NOT_FOUND",
        });
      return;
    }
    if (listing.status !== "pending") {
      res
        .status(409)
        .json({
          success: false,
          message: "Listing is not pending",
          code: "CONFLICT",
        });
      return;
    }

    listing.status = decision === "approve" ? "approved" : "rejected";
    await listing.save();

    res
      .status(200)
      .json({
        success: true,
        data: { id: listing._id, status: listing.status },
      });
  } catch (error) {
    res
      .status(500)
      .json({
        success: false,
        message: "Failed to moderate listing",
        error: (error as Error).message,
      });
  }
};

/**
 * PATCH /api/v1/admin/listings/:id/feature — Feature/unfeature listing (EP-LST-10).
 */
export const featureListingController = async (req: Request, res: Response) => {
  try {
    const { isFeatured } = req.body;

    if (typeof isFeatured !== "boolean") {
      res
        .status(400)
        .json({
          success: false,
          message: "isFeatured is required",
          code: "VALIDATION_ERROR",
        });
      return;
    }
    const listing = await Listing.findById(req.params.id as string);
    if (!listing) {
      res
        .status(404)
        .json({
          success: false,
          message: "Listing not found",
          code: "NOT_FOUND",
        });
      return;
    }
    if (!["approved", "active"].includes(listing.status)) {
      res
        .status(422)
        .json({
          success: false,
          message: "Cannot feature non-approved listing",
          code: "UNPROCESSABLE",
        });
      return;
    }

    listing.isFeatured = isFeatured;
    await listing.save();

    res
      .status(200)
      .json({
        success: true,
        data: { id: listing._id, isFeatured: listing.isFeatured },
      });
  } catch (error) {
    res
      .status(500)
      .json({
        success: false,
        message: "Failed to feature listing",
        error: (error as Error).message,
      });
  }
};
