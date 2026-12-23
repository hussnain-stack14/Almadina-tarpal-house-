import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { config } from "./config.js";
import { User, credentials } from "./auth.js";
if (process.env.NODE_ENV === "production") throw Error("Development only");
const { email, password } = credentials.parse({
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
await mongoose.connect(config.MONGODB_URI);
await User.init();
await User.create({
  email,
  hash: await bcrypt.hash(password, 12),
  role: "Super Admin",
});
const { Category } = await import("./catalog.js");
await Category.init();
for (const name of [
  "PE Tarpaulin",
  "PVC Tarpaulin",
  "Canvas Tarpal",
  "Waterproof Tarpal",
  "Truck Covers",
  "Agricultural Covers",
  "Industrial Covers",
  "Construction Covers",
  "Tent Covers",
  "Plastic Sheets",
  "Tarpaulin Rolls",
  "Custom Tarpals",
  "Accessories",
])
  await Category.updateOne(
    { name },
    { $setOnInsert: { name } },
    { upsert: true },
  );
await mongoose.disconnect();
