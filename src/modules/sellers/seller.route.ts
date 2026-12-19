import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAllSellerApplicationsController,
  getSellerApplicationByIdController,
  approveSellerApplicationController,
  rejectSellerApplicationController,
  getMySellerApplicationController,
} from "./seller.controller.js";
import {
  getAllSellersController,
  getSellerDetailController,
  suspendSellerController,
} from "./seller.controller.js";
import { SellerApplication } from "./sellerApplication.model.js";

const sellersRouter = Router();

sellersRouter.post("/seller-applications", async(req,res)=>{
  const body  = req.body
  const result = await SellerApplication.create(body)
  res.status(200).send({
    success : true,
    data : result
  })
})

/**
 * GET /api/v1/sellers/seller-applications/me — My seller application (EP-SEL-02).
 */
sellersRouter.get("/seller-applications/me", authenticate, authorize(["user", "seller"]), getMySellerApplicationController);

// All seller admin routes require authentication and admin role
sellersRouter.use(authenticate, authorize(["admin"]));

/**
 * GET /api/v1/admin/seller-applications — Review queue (EP-SEL-03).
 */
sellersRouter.get("/seller-applications", getAllSellerApplicationsController);

/**
 * GET /api/v1/admin/seller-applications/:id — Application detail (EP-SEL-04).
 */
sellersRouter.get("/seller-applications/:id", getSellerApplicationByIdController);

/**
 * PATCH /api/v1/admin/seller-applications/:id/approve — Approve (EP-SEL-05).
 */
sellersRouter.patch("/seller-applications/:id/approve", approveSellerApplicationController);

/**
 * PATCH /api/v1/admin/seller-applications/:id/reject — Reject (EP-SEL-06).
 */
sellersRouter.patch("/seller-applications/:id/reject", rejectSellerApplicationController);

/**
 * GET /api/v1/admin/sellers — List all sellers (EP-ADM-01).
 */
sellersRouter.get("/", getAllSellersController);

/**
 * GET /api/v1/admin/sellers/:id — Seller detail (EP-ADM-02).
 */
sellersRouter.get("/:id", getSellerDetailController);

/**
 * PATCH /api/v1/admin/sellers/:id/suspend — Suspend/reinstate (EP-ADM-03).
 */
sellersRouter.patch("/:id/suspend", suspendSellerController);

export default sellersRouter;
