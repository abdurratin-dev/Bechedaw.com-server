import mongoose from "mongoose";
const { Schema } = mongoose;

/**
 * Seller Dashboard interfaces for TypeScript types used across controller/service.
 */
export interface SellerOverviewData {
  totals: {
    totalListings: number;
    activeListings: number;
    pendingListings: number;
    soldListings: number;
    totalOrdersReceived: number;
    totalSalesRevenue: number;
    pendingShipments: number;
  };
  monthlyOrders: Array<{ month: string; count: number }>;
  monthlyRevenue: Array<{ month: string; amount: number }>;
  listingStatusDistribution: Array<{ status: string; count: number }>;
  recentOrders: Array<{
    id: string;
    buyerName: string;
    listingTitle: string;
    amount: number;
    status: string;
    paymentStatus: string;
    createdAt: Date;
  }>;
  recentListings: Array<{
    id: string;
    title: string;
    condition: string;
    price: number;
    status: string;
    views: number;
    createdAt: Date;
  }>;
}

export interface ListingQueryParams {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
  categoryId?: string;
  sort?: "newest" | "oldest" | "price-asc" | "price-desc";
}

export interface SalesQueryParams {
  page?: string;
  limit?: string;
  search?: string;
  orderStatus?: string;
  paymentStatus?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface SellerProfileUpdateData {
  name?: string;
  email?: string;
  businessName?: string;
  businessDescription?: string;
  image?: string;
}