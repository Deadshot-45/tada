import express, { type Express } from "express";
import cors from "cors";
import { errorHandler } from "./lib/errors.js";
import { authRouter } from "./modules/auth/auth.routes.js";

export function createApp(): Express {
  const app = express();

  app.use(cors({ origin: process.env.CORS_ORIGIN ?? "http://localhost:5173" }));
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res
      .status(200)
      .json({
        status: "ok",
        timestamp: new Date().toUTCString(),
        timeinIST: new Date().toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
        }),
      });
  });

  app.use("/api/auth", authRouter);

  app.use(errorHandler);

  return app;
}
