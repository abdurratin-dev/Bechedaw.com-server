import { Router, type Request, type Response } from "express";
import { authenticate, type AuthUser } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/rbac.js";

const authRouter = Router();

/**
 * GET /api/v1/auth/me
 * Returns the authenticated user's marketplace context (role, sellerStatus, ban state).
 * Used by Next.js route guards and navbar for UI state.
 *
 * EP-AUT-01 — any authenticated · JWT required
 */
authRouter.get("/me", authenticate, (req: Request, res: Response) => {
  const user = (req as unknown as { user?: AuthUser }).user;

  if (!user) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
      code: "UNAUTHENTICATED",
    });
    return;
  }

  res.status(200).json({
    success: true,
    data: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      sellerStatus: user.sellerStatus,
      isBanned: user.isBanned,
    },
  });
});

export default authRouter;
