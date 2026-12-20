import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAllOrdersController,
  getOrderByIdController,
  refundOrderController,
} from "./order.controller.js";
import {
  getUserOrdersController,
  getUserOrderByIdController,
  markOrderAsDeliveredController,
  createOrderController,
} from "./order.controller.js";

const ordersRouter = Router();

// ===== User-scoped order routes (buyer) =====
// These must come BEFORE the admin middleware

/**
 * GET /api/v1/orders — My Orders (buyer's own orders) (EP-ORD-02).
 */
ordersRouter.get("/", authenticate, authorize(["user", "seller"]), getUserOrdersController);

/**
 * POST /api/v1/orders — Create order (buyer) (EP-ORD-01).
 */
ordersRouter.post("/", authenticate, authorize(["user", "seller"]), createOrderController);

/**
 * GET /api/v1/orders/:id — Order detail (buyer or seller) (EP-ORD-04).
 */
ordersRouter.get("/:id", authenticate, authorize(["user", "seller", "admin"]), getUserOrderByIdController);

/**
 * PATCH /api/v1/orders/:id/deliver — Mark order as delivered (buyer) (EP-ORD-06).
 */
ordersRouter.patch("/:id/deliver", authenticate, authorize(["user", "seller"]), markOrderAsDeliveredController);

// ===== Admin order routes (require admin role) =====
ordersRouter.use(authenticate, authorize(["admin"]));

/**
 * GET /api/v1/admin/orders — View all orders (EP-ADM-04).
 */
ordersRouter.get("/", getAllOrdersController);

/**
 * GET /api/v1/admin/orders/:id — Order detail (EP-ADM-05).
 */
ordersRouter.get("/:id", getOrderByIdController);

/**
 * PATCH /api/v1/admin/orders/:id/refund — Handle refund request (EP-ADM-06).
 */
ordersRouter.patch("/:id/refund", refundOrderController);

export default ordersRouter;