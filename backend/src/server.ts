import "dotenv/config";
import { createApp } from "./app.js";
import { validateSecurityEnv } from "./middleware/auth.js";

validateSecurityEnv();

const port = Number(process.env.PORT ?? 4000);
const app = createApp();

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
