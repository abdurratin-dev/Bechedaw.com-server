import { Router } from "express";
import listingRouter from "../modules/listing/listing.route.js";
import categoryRouter from "../modules/category/category.route.js";
import authRouter from "../modules/auth/auth.route.js";
import usersRouter from "../modules/users/user.route.js";
import sellersRouter from "../modules/sellers/seller.route.js";
import ordersRouter from "../modules/orders/order.route.js";
import paymentsRouter from "../modules/payments/payment.route.js";
import reviewsRouter from "../modules/reviews/review.route.js";
import analyticsRouter from "../modules/analytics/analytics.route.js";

const router = Router();

const moduleRoutes = [
  { path: "/auth", route: authRouter },
  { path: "/users", route: usersRouter },
  { path: "/sellers", route: sellersRouter },
  { path: "/listings", route: listingRouter },
  { path: "/category", route: categoryRouter },
  { path: "/orders", route: ordersRouter },
  { path: "/payments", route: paymentsRouter },
  { path: "/reviews", route: reviewsRouter },
  { path: "/analytics", route: analyticsRouter },
];

moduleRoutes.forEach((route) => {
  router.use(route.path, route.route);
});

export default router;
