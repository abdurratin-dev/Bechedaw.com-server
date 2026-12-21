import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { chatController } from "./chat.controller.js";

const chatRouter = Router();

chatRouter.post("/", authenticate, chatController);

export default chatRouter;
