// Cleanup: remove the 2 TEMPORARY orders created for User Orders E2E testing.
// Restores wishlist-test-buyer to their original state (0 orders).
import mongoose from "mongoose";
import { readFileSync } from "node:fs";

const env = readFileSync(new URL("./.env", import.meta.url), "utf8");
const uri = env.match(/^MONGODB_URI=(.*)$/m)?.[1]?.trim();
await mongoose.connect(uri, { dbName: "bechedaw_com" });
const db = mongoose.connection.db;

const buyer = await db.collection("user").findOne({ email: "wishlist-test-buyer@example.com" });
if (!buyer) throw new Error("buyer not found");

const before = await db.collection("orders").countDocuments({ buyerId: buyer._id });
const del = await db.collection("orders").deleteMany({ buyerId: buyer._id });
console.log(`buyer ${String(buyer._id)}: had ${before} orders, deleted ${del.deletedCount}`);
console.log("remaining total orders:", await db.collection("orders").countDocuments({}));
await mongoose.disconnect();
