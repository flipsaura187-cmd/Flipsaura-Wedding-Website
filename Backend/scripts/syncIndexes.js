import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

import { dbConnect } from "../lib/db.js";
import Item from "../models/Item.js";
import Room from "../models/Room.js";
import Vehicle from "../models/Vehicle.js";
import Blog from "../models/Blog.js";
import Event from "../models/Event.js";
import Booking from "../models/Booking.js";
import VehicleBooking from "../models/VehicleBooking.js";

const MODELS = [
  { name: "Item", model: Item },
  { name: "Room", model: Room },
  { name: "Vehicle", model: Vehicle },
  { name: "VehicleBooking", model: VehicleBooking },
  { name: "Blog", model: Blog },
  { name: "Event", model: Event },
  { name: "Booking", model: Booking },
];

async function main() {
  try {
    await dbConnect();
    console.log("Connected to MongoDB. Syncing indexes...");

    for (const { name, model } of MODELS) {
      const before = await model.collection.indexes().catch(() => []);
      const beforeNames = new Set(before.map((idx) => idx.name));

      const dropped = await model.syncIndexes();
      const after = await model.collection.indexes();
      const created = after
        .filter((idx) => !beforeNames.has(idx.name))
        .map((idx) => idx.name);

      console.log(
        `[${name}] total=${after.length}, created=${created.length ? created.join(", ") : "none"}, dropped=${
          Array.isArray(dropped) && dropped.length ? dropped.join(", ") : "none"
        }`
      );
    }

    await mongoose.disconnect();
    console.log("Index sync complete.");
    process.exit(0);
  } catch (err) {
    console.error("Failed to sync indexes:", err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

main();
