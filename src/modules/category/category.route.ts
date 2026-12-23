import { Router } from "express";
import { createCategoryController, getAllCategoriesControllerAdmin } from "./category.controller.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAllCategoriesController,
  updateCategoryController,
  deleteCategoryController,
} from "./category.controller.js";

const categoryRouter = Router();

categoryRouter.get("/", getAllCategoriesController);

// Admin routes require authentication and admin role
categoryRouter.use(authenticate, authorize(["admin"]));

categoryRouter.get("/v1/admin", getAllCategoriesControllerAdmin);
/**
 * POST /api/v1/admin/categories — Create category (EP-CAT-04).
 */
categoryRouter.post("/", createCategoryController);

/**
 * PATCH /api/v1/admin/categories/:id — Update category (EP-CAT-05).
 */
categoryRouter.patch("/:id", updateCategoryController);

/**
 * DELETE /api/v1/admin/categories/:id — Delete category with guard (EP-CAT-06).
 */
categoryRouter.delete("/:id", deleteCategoryController);

export default categoryRouter;
