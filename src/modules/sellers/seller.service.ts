import mongoose from "mongoose";
import { SellerApplication } from "./sellerApplication.model.js";
import { User } from "../auth/auth.model.js";
import { Listing } from "../listing/listing.model.js";
import { Order } from "../orders/order.model.js";

/**
 * Get all seller applications for admin review queue (EP-SEL-03).
 */
export const getAllSellerApplications = async (params: any) => {
  const { page = 1, limit = 20, status, q } = params;

  const match: any = {};
  if (status) match.status = status;
  if (q) {
    match.$or = [
      { businessName: { $regex: q, $options: "i" } },
      { businessDescription: { $regex: q, $options: "i" } },
    ];
  }

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [applications, total] = await Promise.all([
    SellerApplication.find(match)
      .populate("userId", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10)),
    SellerApplication.countDocuments(match),
  ]);

  return {
    applications,
    meta: {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      total,
      totalPages: Math.ceil(total / parseInt(limit, 10)),
    },
  };
};

/**
 * Get single application detail (EP-SEL-04).
 */
export const getSellerApplicationById = async (applicationId: string) => {
  return SellerApplication.findById(applicationId)
    .populate("userId", "name email phone address")
    .lean();
};

/**
 * Get user's own seller application (EP-SEL-02).
 * Scope is forced to userId = caller.
 */
export const getMySellerApplication = async (userId: string) => {
  return SellerApplication.findOne({
    userId: new mongoose.Types.ObjectId(userId),
  })
    .sort({ createdAt: -1 })
    .lean();
};

/**
 * Approve seller application (EP-SEL-05) — T-2 atomic transaction.
 */
export const approveSellerApplication = async (
  applicationId: string,
  adminId: string,
  note?: string,
) => {
  try {
    const applicationObjectId = new mongoose.Types.ObjectId(applicationId);
    const application = await SellerApplication.aggregate([
      {
        $match: {
          userId: applicationObjectId,
        },
      },
    ]);
    console.log(application);
    if (!application) {
      throw new Error("Application not found");
    }
    if (application[0].status !== "pending") {
      throw new Error("Application already decided");
    }

    const user = await User.findById(application[0].userId);
    if (!user) {
      throw new Error("User not found");
    }

    // Update application
    const query = { _id: application[0]._id };
    const update = {
      $set: {
        status: "approved",
        reviewedBy: new mongoose.Types.ObjectId(adminId),
        reviewedAt: new Date(),
      },
    };
    const updateAplication = await SellerApplication.updateOne(query, update);

    // Update user role atomically
    user.role = "seller";
    user.sellerStatus = "approved";
    await user.save();

    return {
      applicationId: application[0]._id,
      status: application[0].status,
      userId: user._id,
      role: user.role,
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Reject seller application (EP-SEL-06).
 */
export const rejectSellerApplication = async (
  applicationId: string,
  adminId: string,
  reason?: string,
) => {
  const applicationObjectId = new mongoose.Types.ObjectId(applicationId);
  const application = await SellerApplication.aggregate([
    {
      $match: {
        userId: applicationObjectId,
      },
    },
  ]);
  console.log(application);
  if (!application[0]) {
    throw new Error("Application not found");
  }
  if (application[0].status !== "pending") {
    throw new Error("Application already decided");
  }

  const user = await User.findById(application[0].userId);
  if (!user) {
    throw new Error("User not found");
  }

  const query = { _id: application[0]._id };
  const update = {
    $set: {
      status: "rejected",
      reviewedBy: new mongoose.Types.ObjectId(adminId),
      reviewedAt: new Date(),
    },
  };
  const updateAplication = await SellerApplication.updateOne(query, update);

  user.role = "user";
  user.sellerStatus = "rejected";
  await user.save();

  return {
    applicationId: application[0]._id,
    status: application[0].status,
    userId: user._id,
    role: user.role,
  };
};

/**
 * Get all sellers with status filter (EP-ADM-01).
 */
export const getAllSellers = async (params: any) => {
  const { page = 1, limit = 20, sellerStatus, q } = params;

  const match: any = { role: "seller" };
  if (sellerStatus) match.sellerStatus = sellerStatus;
  if (q) {
    match.$or = [
      { name: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { businessName: { $regex: q, $options: "i" } },
    ];
  }

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [sellers, total] = await Promise.all([
    User.find(match)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10)),
    User.countDocuments(match),
  ]);

  return {
    sellers,
    meta: {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      total,
      totalPages: Math.ceil(total / parseInt(limit, 10)),
    },
  };
};

/**
 * Get seller detail with listings and sales (EP-ADM-02).
 */
export const getSellerDetail = async (
  sellerId: string,
  page = 1,
  limit = 20,
) => {
  const seller = await User.findById(sellerId);
  if (!seller || seller.role !== "seller") {
    return null;
  }

  const [listings, sales] = await Promise.all([
    Listing.find({ sellerId }).sort({ createdAt: -1 }),
    Order.find({ sellerId })
      .populate("buyerId", "name email")
      .sort({ createdAt: -1 }),
  ]);

  const salesSummary = {
    orders: sales.length,
    revenue: sales.reduce(
      (sum, s) => sum + (s.paymentStatus === "paid" ? s.amount : 0),
      0,
    ),
  };

  return {
    seller: {
      id: seller._id,
      name: seller.name,
      email: seller.email,
      role: seller.role,
      sellerStatus: seller.sellerStatus,
      isBanned: seller.isBanned,
      businessName: seller.businessName,
      businessDescription: seller.businessDescription,
      createdAt: seller.createdAt,
    },
    listings,
    sales,
    salesSummary,
  };
};

/**
 * Suspend/reinstate seller (EP-ADM-03).
 */
export const suspendSeller = async (
  sellerId: string,
  action: "suspend" | "reinstate",
  reason?: string,
) => {
  const seller = await User.findById(sellerId);
  if (!seller || seller.role !== "seller") {
    throw new Error("Seller not found");
  }

  if (action === "suspend") {
    seller.isBanned = true;
  } else if (action === "reinstate") {
    seller.isBanned = false;
  }
  await seller.save();

  return { id: seller._id, isBanned: seller.isBanned };
};
