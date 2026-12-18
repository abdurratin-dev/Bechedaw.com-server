import type { Request, Response, NextFunction } from "express";
import { AuthUser } from "./authenticate.js";

/**
 * Role-based authorization middleware.
 * Checks that the authenticated user's database role is in the allowed set.
 *
 * Usage:
 *   router.get("/admin/users", authenticate, authorize(["admin"]), controller);
 *   router.get("/listings/mine", authenticate, authorize(["user", "seller"]), controller);
 */
export const authorize = (allowedRoles: ("user" | "seller" | "admin")[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as unknown as { user?: AuthUser }).user;
    console.log(user);
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
        code: "UNAUTHENTICATED",
      });
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        success: false,
        message: "Forbidden",
        code: "FORBIDDEN",
      });
      return;
    }

    next();
  };
};

/**
 * Middleware requiring an approved seller.
 * Grants access only when role === "seller" AND sellerStatus === "approved".
 *
 * Pending sellers receive 403 PENDING_SELLER (AUTH-019).
 */
export const requireApprovedSeller = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const user = (req as unknown as { user?: AuthUser }).user;

  if (!user) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
      code: "UNAUTHENTICATED",
    });
    return;
  }

  if (user.role !== "seller" || user.sellerStatus !== "approved") {
    res.status(403).json({
      success: false,
      message: "Seller account not approved",
      code: "PENDING_SELLER",
    });
    return;
  }

  next();
};

/**
 * Admin-only middleware.
 * Convenience wrapper around authorize(["admin"]).
 */
export const requireAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  authorize(["admin"])(req, res, next);
};
