import mongoose from "mongoose";

const { Schema } = mongoose;

/**
 * Analytics module does not have its own collection.
 * All statistics are computed via aggregation pipelines on existing collections.
 * This file is kept for module structure consistency and future use.
 */
export const Analytics = mongoose.model("Analytics", new Schema({}), "analytics");
