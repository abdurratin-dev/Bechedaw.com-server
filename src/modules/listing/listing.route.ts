import { Router } from "express";
import { createListingController, getListingController } from "./listing.controller.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAllAdminListingsController,
  moderateListingController,
  featureListingController,
  getListingByIdController,
} from "./listing.controller.js";

const listingRouter = Router();

// Public routes
listingRouter.get("/", getListingController);

/**
 * GET /api/v1/listings/:id — Public listing detail.
 */
listingRouter.get("/:id", getListingByIdController);

listingRouter.post("/", createListingController);

// // Admin routes require authentication and admin role
listingRouter.use(authenticate, authorize(["admin"]));

/**
 * GET /api/v1/admin/listings — View all listings with search/filter/sort (EP-LST-08).
 */
listingRouter.get("/v1/admin", getAllAdminListingsController);

/**
 * PATCH /api/v1/admin/listings/:id/moderation — Approve/reject listing (EP-LST-09).
 */
listingRouter.patch("/:id/moderation", moderateListingController);

// /**
//  * PATCH /api/v1/admin/listings/:id/feature — Feature/unfeature listing (EP-LST-10).
//  */
listingRouter.patch("/:id/feature", featureListingController);

export default listingRouter;
