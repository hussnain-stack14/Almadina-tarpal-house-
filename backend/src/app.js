import { notify } from "./monitor.js";
let nextAlert = 0;
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { exportsRouter } from "./exports.js";
import express from "express";
import helmet from "helmet";
import cookies from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { config } from "./config.js";
import { auth, users, allow, Audit } from "./auth.js";
import { catalog } from "./catalog.js";
import { adjustment } from "./posting.js";
import { trade } from "./trade.js";
import { finance } from "./finance.js";
import { work } from "./work.js";
import { shop } from "./shop.js";
const app = express();
app.disable("x-powered-by");
if (process.env.RENDER === "true") app.set("trust proxy", 1);
else if (config.TRUST_LOCAL_PROXY === "true") app.set("trust proxy", "loopback");
app.use(helmet());
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.get("/health/live", (req, res) => res.json({ status: "ok" }));
app.get("/health/ready", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) throw Error();
    await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});
app.use((req, res, next) => {
  const id = randomUUID(),
    start = Date.now();
  res.set("X-Request-ID", id);
  res.on("finish", () => {
    if (
      res.statusCode >= 500 &&
      process.env.NODE_ENV === "production" &&
      process.env.ALERT_WEBHOOK &&
      Date.now() >= nextAlert
    ) {
      nextAlert = Date.now() + 300000;
      notify("api_failed").catch(() =>
        console.error(JSON.stringify({ event: "alert_delivery_failed" })),
      );
    }
    if (process.env.NODE_ENV === "production" || res.statusCode >= 500)
      console.log(
        JSON.stringify({
          event: "request",
          id,
          status: res.statusCode,
          route: req.route?.path || "other",
          method: req.method,
          ms: Date.now() - start,
        }),
      );
  });
  next();
});
app.use(rateLimit({ limit: 300, windowMs: 60000 }));
app.use((req, res, next) => {
  if (req.method !== "GET" && req.get("origin") !== config.ORIGIN)
    return res.status(403).json({ error: "Invalid request origin" });
  next();
});
app.use(cookies(), express.json({ limit: "64kb", inflate: false }));
const api = express.Router();
app.use("/api/v1", api);
api.use("/auth", auth);
api.use(exportsRouter);
api.use("/users", users);
api.use(catalog, trade, finance, work, shop);
api.post(
  "/stock-adjustments",
  allow("Manager", "Inventory Manager"),
  adjustment,
);
api.get("/audit-logs", allow(), async (req, res) =>
  res.json(await Audit.find().sort({ createdAt: -1 }).limit(100)),
);
app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof ZodError)
    return res.status(422).json({
      error: error.issues
        .map((i) => i.path.join(".") + " " + i.message)
        .join(", "),
    });
  if (error.code === 11000)
    return res.status(409).json({ error: "Record already exists" });
  if (error.public)
    return res.status(error.status).json({ error: error.message });
  if (!error.status)
    console.error(
      JSON.stringify({
        event: "request_failed",
        id: res.get("X-Request-ID"),
        kind: error.name,
      }),
    );
  res
    .status(error.status || 500)
    .json({ error: error.status ? "Invalid request" : "Request failed" });
});
export default app;
