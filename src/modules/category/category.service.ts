import { Request } from "express";
import { Category } from "./category.model.js";

export const createCategoryService = async (req : Request) =>{
    const result = await Category.create(req.body)
    return result
}