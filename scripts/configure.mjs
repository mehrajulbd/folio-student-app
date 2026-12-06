import fs from "node:fs";
import { randomBytes } from "node:crypto";
const password = randomBytes(24).toString("hex");
const databaseUrl =
  "postgresql://registry:" + password + "@localhost:5432/registry";
const env = {
  DATABASE_URL: databaseUrl,
  DIRECT_URL: databaseUrl,
  POSTGRES_PASSWORD: password,
  REGISTRY_CURRENCY: "USD",
  REGISTRY_TIMEZONE: "UTC",
  DEMO_MODE: "true",
  DEMO_PASSWORD: randomBytes(14).toString("base64url"),
};
if (fs.existsSync(".env")) console.log("Using existing .env");
else {
  fs.writeFileSync(
    ".env",
    Object.entries(env)
      .map(([k, v]) => k + "=" + v)
      .join("\n") + "\n",
    { flag: "wx", mode: 0o600 },
  );
  console.log("Created .env for a local reviewer demo.");
}
