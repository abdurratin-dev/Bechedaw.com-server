import express from "express";
import cors from "cors";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";
import router from "./routes/index.js";
import env from "./config/env.js";
import { stripe } from "./config/stripe.js";
import { Order, } from "./modules/orders/order.model.js";
import { ObjectId } from "mongodb";
import { Transaction } from "./modules/transection/transection.model.js";

const app = express();

// app.post(
//   "/webhook",
//   // Stripe signs the exact bytes it sends, so keep the body as a raw Buffer.
//   express.raw({ type: "application/json" }),async(req, res)=> {
//     const signature = req.headers["stripe-signature"];
//     const rawBody = req.body;

//     if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
//       console.error("Stripe webhook: raw body missing");
//       return res.status(400).send("Missing raw request body");
//     }

//     // step-2: Verify the signature so only genuine Stripe events are accepted.
//     let event;
//     try {
//       event = stripe.webhooks.constructEvent(
//         rawBody,
//         signature as string,
//         env.STRIPE_WEBHOOK_SECRET as string,
//       );
//     } catch (error) {
//       if (error instanceof Error) {
//         console.log(
//           "Stripe webhook verification failed:",
//           error.message,
//           "| secret prefix:",
//           process.env.STRIPE_WEBHOOK_SECRET?.slice(0, 10),
//           "| body bytes:",
//           rawBody.length,
//         );
//         return res.status(400).send(`Webhook Error: ${error.message}`);
//       } else {
//         console.error("Unknown Error:", String(error));
//         res.status(500).json({ message: "An unexpected error occurred" });
//       }
//     }

//     // step-3: Handle the event types we care about.
//     console.log("Stripe event received:", event?.type);

//     if (event?.type === "checkout.session.completed") {
//       const session = event.data.object;
//       // bookingId was attached as metadata in POST /bookings/create-checkout-session.
//       console.log(
//         "Payment completed for booking:",
//         session.metadata?.bookingId,
//       );
//       // Update the booking status in the database.
//       if (session.metadata?.mode === "payment") {
//         await Order.updateOne(
//           { _id: new ObjectId(session.metadata.orderId) },
//           { $set: { status: "confirmed", paymentStatus: "paid" } },
//         );
//         await Transaction.updateOne(
//           { transactionId : session.metadata.transactionId },
//           { $set: { status: "paid" } },
//         );
//       }
//     }

//     // step-4: Acknowledge receipt. Without a response Stripe times out and retries.
//     return res.json({ received: true });
//   },
// );

// CORS: exact origin allowlist — no wildcard with credentials

const allowedOrigins = [
  env.BETTER_AUTH_URL, // Next.js frontend
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, etc.)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"), false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Bechedaw server is running",
  });
});
// Register all application routes
app.use("/api/v1", router);
// Global error handler
app.use(globalErrorHandler);
export default app;
