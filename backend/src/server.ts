import "dotenv/config";
import { createApp } from "./app.js";
import { logger } from "./lib/logger.js";
import { validateSecurityEnv } from "./middleware/auth.js";

validateSecurityEnv();

const port = Number(process.env.PORT ?? 4000);
const app = createApp();

app.listen(port, () => {
  logger.info("Server listening", { url: `http://localhost:${port}` });
});
