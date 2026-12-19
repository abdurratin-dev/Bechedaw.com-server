import { Router } from "express";
import { authenticate, AuthUser } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import {
  getAllUsersController,
  getUserByIdController,
  getUserOrdersController,
  banUserController,
  unbanUserController,
  promoteToSellerController,
} from "./user.controller.js";
import { ObjectId } from "mongodb";
import { User } from "../auth/auth.model.js";

const usersRouter = Router();

// All admin user routes require authentication and admin role
usersRouter.patch('/' ,authenticate,async(req,res)=>{
  const body = req.body
  const user = req.user
  const query = {_id : new ObjectId(user.id)}
  console.log(query);
  const update = {$set : {
    businessName : body.businessName,
    businessDescription : body.businessDescription
  }}
  const result = await User.updateOne(query,update);
  res.send(result);
})

usersRouter.use(authenticate, authorize(["admin"]));

/**
 * GET /api/v1/admin/users — List/search users (EP-USR-01).
 */
usersRouter.get("/", getAllUsersController);

/**
 * GET /api/v1/admin/users/:id — User detail (EP-USR-02).
 */
usersRouter.get("/:id", getUserByIdController);

/**
 * GET /api/v1/admin/users/:id/orders — User's orders (EP-USR-03).
 */
usersRouter.get("/:id/orders", getUserOrdersController);

/**
 * PATCH /api/v1/admin/users/:id/ban — Ban user (EP-USR-04).
 */
usersRouter.patch("/:id/ban", banUserController);

/**
 * PATCH /api/v1/admin/users/:id/unban — Unban user (EP-USR-05).
 */
usersRouter.patch("/:id/unban", unbanUserController);

/**
 * PATCH /api/v1/admin/users/:id/promote-seller — Promote to seller (EP-USR-06).
 */
usersRouter.patch("/:id/promote-seller", promoteToSellerController);

export default usersRouter;
