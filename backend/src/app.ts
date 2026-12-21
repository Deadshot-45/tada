import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";

import { errorHandler } from "./lib/errors.js";
import { requestLogger } from "./middleware/logger.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";

import { adminRouter } from "./modules/admin/admin.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { bookingsRouter } from "./modules/bookings/bookings.routes.js";
import { eventsRouter } from "./modules/events/events.routes.js";
import { DatabaseSync } from "node:sqlite";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");

  app.use(helmet());

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
      credentials: true,
    }),
  );

  app.use(express.json({ limit: "2mb" }));

  app.use("/uploads", express.static("images"));

  app.use(requestLogger);

  app.get("/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      timestamp: new Date(),
      timeinIST: new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      }),
 message: "Server is healthy",     
// DatabaseSync: 
    });
  });

  app.get("/", (_req, res) => {
    res.status(200).json({
      status: "ok",
      message: "Welcome to the Tada API",
      timestamp: new Date(),
      timeinIST: new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      }),
    });
  });

  app.use("/api", apiRateLimiter);

  app.use("/api/auth", authRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/bookings", bookingsRouter);

  app.use(errorHandler);

  return app;
}
