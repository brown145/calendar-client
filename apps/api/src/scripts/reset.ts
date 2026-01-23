import { copyFileSync, existsSync } from "fs";
import { join } from "path";
import { getLogger } from "../log/logger";

const logger = getLogger().child({ feature: "api", component: "reset" });
const seedPath = join(process.cwd(), "data.seed.json");
const dataPath = join(process.cwd(), "data.json");

if (!existsSync(seedPath)) {
  logger.error("Seed file not found", { seedPath });
  logger.error("Run 'npm run seed' first");
  process.exit(1);
}

copyFileSync(seedPath, dataPath);
logger.info("Data reset to seed state", { seedPath, dataPath });
