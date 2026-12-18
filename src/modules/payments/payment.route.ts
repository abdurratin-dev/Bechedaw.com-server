import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import { getAllTransactionsController } from "./payment.controller.js";

const paymentsRouter = Router();

// All admin transaction routes require authentication and admin role
paymentsRouter.use(authenticate, authorize(["admin"]));

/**
 * GET /api/v1/admin/transactions — View all transactions (EP-ADM-07).
 */
paymentsRouter.get("/", getAllTransactionsController);

export default paymentsRouter;
