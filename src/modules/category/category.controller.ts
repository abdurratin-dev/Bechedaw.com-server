import { Request, Response } from "express";
import { Category } from "./category.model.js";
import { Listing } from "../listing/listing.model.js";
import { ObjectId } from "mongodb";

/**
 * GET /api/v1/admin/categories — List all categories including inactive (EP-CAT-03).
 */
export const getAllCategoriesController = async (req: Request, res: Response) => {
  try {
    const { includeInactive, q } = req.query;
    const match: any = {};
    if (includeInactive !== "true") match.isActive = true;
    if (q) match.name = { $regex: q, $options: "i" };

    const categories = await Category.find(match).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch categories", error: (error as Error).message });
  }
};

export const getAllCategoriesControllerAdmin = async (req: Request, res: Response) => {
  try {
    const { includeInactive, q } = req.query;
    const match: any = {};
    if (q) match.name = { $regex: q, $options: "i" };

    const categories = await Category.find(match).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch categories", error: (error as Error).message });
  }
};
/**
 * POST /api/v1/admin/categories — Create category (EP-CAT-04).
 */
export const createCategoryController = async (req: Request, res: Response) => {
  try {
    const { name, description, image, isActive } = req.body;
    const category = await Category.create({ name, description, image, isActive: isActive !== false });
    res.status(201).json({ success: true, data: { id: category._id, name: category.name, isActive: category.isActive } });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg.includes("duplicate key")) {
      res.status(409).json({ success: false, message: "Category name already exists", code: "CONFLICT" });
    } else {
      res.status(400).json({ success: false, message: "Failed to create category", error: msg });
    }
  }
};

/**
 * PATCH /api/v1/admin/categories/:id — Update category (EP-CAT-05).
 */
export const updateCategoryController = async (req: Request, res: Response) => {
  try {
    const { isActive } = req.body;
    const { id } = req.params;
    // Express 5 types params as `string | string[]` — narrow before use.
    if (typeof id !== "string") {
      res.status(400).json({ success: false, message: "Invalid category id", code: "VALIDATION_ERROR" });
      return;
    }
    const quary = {_id : new ObjectId(id)}
    console.log(req.body);
    const update = {
      $set : {
        isActive,
      }
    }

    const category = await Category.updateOne(quary, update);
    if (!category) {
      res.status(404).json({ success: false, message: "Category not found", code: "NOT_FOUND" });
      return;
    }
    res.status(200).json({ success: true, data: category });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg.includes("duplicate key")) {
      res.status(409).json({ success: false, message: "Category name already exists", code: "CONFLICT" });
    } else {
      res.status(400).json({ success: false, message: "Failed to update category", error: msg });
    }
  }
};

/**
 * DELETE /api/v1/admin/categories/:id — Delete category with guard (EP-CAT-06).
 */
export const deleteCategoryController = async (req: Request, res: Response) => {
  try {
    const listingCount = await Listing.countDocuments({ categoryId: req.params.id, isDeleted: { $ne: true } });
    if (listingCount > 0) {
      res.status(422).json({
        success: false,
        message: "Cannot delete category with active listings. Deactivate instead.",
        code: "CATEGORY_HAS_LISTINGS",
      });
      return;
    }
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      res.status(404).json({ success: false, message: "Category not found", code: "NOT_FOUND" });
      return;
    }
    res.status(200).json({ success: true, data: { deleted: true, id: category._id } });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to delete category", error: (error as Error).message });
  }
};
