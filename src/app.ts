import express from 'express';
import cors from 'cors';
import globalErrorHandler from './middlewares/globalErrorHandler.js';
import router from './routes/index.js';
import env from './config/env.js';

const app = express();


// CORS: exact origin allowlist — no wildcard with credentials
const allowedOrigins = [
  env.BETTER_AUTH_URL, // Next.js frontend
].filter(Boolean);

app.use(cors({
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
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Bechedaw server is running',
  });
});
// Register all application routes
app.use('/api/v1', router);
// Global error handler
app.use(globalErrorHandler);
export default app;