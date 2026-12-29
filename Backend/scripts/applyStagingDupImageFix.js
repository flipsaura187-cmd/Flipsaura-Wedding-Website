import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Category from "../models/Category.js";
import Item from "../models/Item.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const EXPECTED_STAGING_DB = "flipsaura_ai_staging";
const PLANNING_DECOR_CAT_ID = "6b2444b216ba637b16c4acbf";
const MY_PLANNER_ITEM_ID = "6b197fe230f9bc920edfcc37";
const TARGET_PLANNING_IMAGE = "/images/categories/planning-decor.jpg";

// Conclusively verified dummy & synthetic QA Staging test records (reversible active: false)
const UNPUBLISH_ITEM_IDS = [
  // Dummy test listings
  "6b2b9a7a6630f44da30adde3", // poiuyt
  "6b2b9a0d6630f44da30adddd", // qwerty
  "6b1615b95a2354c086309d70", // qwerty
  "6b20437b10063b83b1798078", // wertyui
  // Synthetic QA Staging listings
  "6b2444ba16ba637b16c4accb", // QA Staging Bodhi Candid Films Gaya
  "6b2444b616ba637b16c4acc5", // QA Staging Heritage Frames Patna
  "6b2444b516ba637b16c4acc3", // QA Staging LensCraft Studio Patna
  "6b2444b716ba637b16c4acc7", // QA Staging Royal Courtyard Lawn Patna
  "6b2444b816ba637b16c4acc8", // QA Staging Shahi Dawat Catering Gaya
  "6b2444b816ba637b16c4acc9", // QA Staging Gulmohar Decor Lucknow
  "6b2444b916ba637b16c4acca", // QA Staging Noor Bridal Studio Patna
];

const isExecute = process.argv.includes("--execute");
const allowEnv = String(process.env.ALLOW_STAGING_CLEANUP || "").trim().toLowerCase() === "true";

async function main() {
  if (!isExecute || !allowEnv) {
    console.log("[StagingCleanup] Dry-run guard active. Pass ALLOW_STAGING_CLEANUP=true and --execute to run.");
    process.exit(0);
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is required");
  }

  await mongoose.connect(uri, { bufferCommands: false });
  const dbName = mongoose.connection.name;
  console.log(`[StagingCleanup] Connected to DB: ${dbName}`);

  if (dbName !== EXPECTED_STAGING_DB) {
    await mongoose.disconnect();
    throw new Error(
      `SAFETY ABORT: Connected database "${dbName}" does not match approved Staging target "${EXPECTED_STAGING_DB}".`
    );
  }

  // 1. Update Planning & Decor category image
  const catRes = await Category.updateOne(
    { _id: PLANNING_DECOR_CAT_ID, slug: "planning-decor" },
    { $set: { image: TARGET_PLANNING_IMAGE } }
  );
  console.log(`[StagingCleanup] Category planning-decor updated: matched=${catRes.matchedCount}, modified=${catRes.modifiedCount}`);

  // 2. Update my planner listing image
  const plannerRes = await Item.updateOne(
    { _id: MY_PLANNER_ITEM_ID },
    { $set: { images: [TARGET_PLANNING_IMAGE] } }
  );
  console.log(`[StagingCleanup] Item my planner updated: matched=${plannerRes.matchedCount}, modified=${plannerRes.modifiedCount}`);

  // 3. Reversibly unpublish conclusively identified dummy & QA Staging test items
  const unpubRes = await Item.updateMany(
    { _id: { $in: UNPUBLISH_ITEM_IDS } },
    { $set: { active: false } }
  );
  console.log(`[StagingCleanup] Dummy/QA items unpublished (active=false): matched=${unpubRes.matchedCount}, modified=${unpubRes.modifiedCount}`);

  await mongoose.disconnect();
  console.log("[StagingCleanup] Completed safely.");
}

main().catch((err) => {
  console.error("[StagingCleanup] Error:", err.message);
  process.exit(1);
});
