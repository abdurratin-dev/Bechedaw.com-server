import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAllOrdersController,
  getOrderByIdController,
  refundOrderController,
} from "./order.controller.js";

const ordersRouter = Router();

// All admin order routes require authentication and admin role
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
