import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";
import { getTransectionController } from "./transection.controller.js";

const transactionRouter = Router()

transactionRouter.use(authenticate,authorize(["admin"]));

transactionRouter.get("/v1/admin",getTransectionController)

export default transactionRouter