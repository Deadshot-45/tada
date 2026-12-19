
import "dotenv/config";
import http from "node:http";

import { createApp } from "./app.js";
import { logger } from "./lib/logger.js";
import { KeepAliveService } from "./lib/keepAlive.js";
import { validateSecurityEnv } from "./middleware/auth.js";
import { prisma } from "./lib/prisma.js";

validateSecurityEnv();

const port = Number(process.env.PORT ?? 4000);
const app = createApp();
const server = http.createServer(app);

let isShuttingDown = false;

server.listen(port, () => {
  KeepAliveService.start();

  logger.info("Server listening", {
    url: `http://localhost:${port}`,
    port,
  });
});

const gracefulShutdown = (signal: string) => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  logger.info(`Received ${signal}. Shutting down gracefully...`);

  KeepAliveService.stop();

  const forceShutdownTimer = setTimeout(() => {
    logger.error("Graceful shutdown timed out. Forcing exit.");
    process.exit(1);
  }, 10000);

  forceShutdownTimer.unref();

  server.close(async (error) => {
    if (error) {
      logger.error("HTTP server shutdown failed", { error });
      process.exit(1);
    }

    try {
      await prisma.$disconnect();

      logger.info("HTTP server and database connections closed.");

      clearTimeout(forceShutdownTimer);
      process.exit(0);
    } catch (shutdownError) {
      logger.error("Database shutdown failed", {
        error: shutdownError,
      });

      process.exit(1);
    }
  });
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

export default server;
