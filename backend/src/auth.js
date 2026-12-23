import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { config } from "./config.js";
const roles = [
  "Super Admin",
  "Manager",
  "Salesperson",
  "Accountant",
  "Inventory Manager",
  "Customer",
];
export const User = mongoose.model(
  "User",
  new mongoose.Schema(
    {
      email: { type: String, unique: true, required: true },
      hash: { type: String, required: true, select: false },
      role: { type: String, enum: roles, default: "Customer" },
      active: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
);
const Session = mongoose.model(
  "Session",
  new mongoose.Schema({
    user: mongoose.ObjectId,
    expires: { type: Date, expires: 0 },
  }),
);
export const Audit = mongoose.model(
  "Audit",
  new mongoose.Schema(
    { actor: mongoose.ObjectId, action: String, target: String },
    { timestamps: true },
  ),
);
export function check(condition, status, message) {
  if (!condition)
    throw Object.assign(new Error(message), { status, public: true });
}
export const credentials = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z
      .string()
      .min(12)
      .refine((v) => Buffer.byteLength(v) <= 72),
  })
  .strict();
export const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: config.ORIGIN.startsWith("https"),
  path: "/api/v1",
};
function issue(res, id, type, seconds) {
  res.cookie(
    type,
    jwt.sign({ type, sid: String(id) }, config.JWT_SECRET, {
      expiresIn: seconds,
    }),
    { ...cookie, maxAge: seconds * 1000 },
  );
}
function authenticate(type) {
  return async (req, res, next) => {
    let payload;
    try {
      payload = jwt.verify(req.cookies[type], config.JWT_SECRET, {
        algorithms: ["HS256"],
      });
    } catch {
      check(false, 401, "Sign in required");
    }
    check(
      payload.type === type && /^[a-f0-9]{24}$/.test(payload.sid),
      401,
      "Invalid token",
    );
    req.session = await Session.findOne({
      _id: payload.sid,
      expires: { $gt: new Date() },
    });
    check(req.session, 401, "Session expired");
    req.user = await User.findOne({ _id: req.session.user, active: true });
    check(req.user, 401, "Inactive account");
    next();
  };
}
export const signedIn = authenticate("access");
export const allow = (...roles) => [
  signedIn,
  (req, res, next) => {
    check(
      ["Super Admin", ...roles].includes(req.user.role),
      403,
      "Access denied",
    );
    next();
  },
];
export const auth = Router();
let dummyHash;
const limit = rateLimit({
  windowMs: 900000,
  limit: 15,
  message: { error: "Try again later" },
});
auth.post("/register", limit, async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  await User.create({ email, hash: await bcrypt.hash(password, 12) });
  res.status(201).json({ email });
});
auth.post("/login", limit, async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await User.findOne({ email, active: true }).select("+hash");
  // Keep password verification work comparable for unknown and inactive accounts.
  const hash =
    user?.hash ?? (await (dummyHash ??= bcrypt.hash(crypto.randomUUID(), 12)));
  check(
    (await bcrypt.compare(password, hash)) && user,
    401,
    "Invalid credentials",
  );
  const session = await Session.create({
    user: user._id,
    expires: new Date(Date.now() + 604800000),
  });
  await Audit.create({ actor: user._id, action: "login" });
  issue(res, session.id, "access", 900);
  issue(res, session.id, "refresh", 604800);
  res.json({ email, role: user.role });
});
auth.post("/refresh", authenticate("refresh"), (req, res) => {
  issue(res, req.session.id, "access", 900);
  res.sendStatus(204);
});
auth.get("/me", signedIn, (req, res) => res.json(req.user));
auth.post("/logout", async (req, res) => {
  for (const type of ["refresh", "access"]) {
    let token;
    try {
      token = jwt.verify(req.cookies[type], config.JWT_SECRET, {
        algorithms: ["HS256"],
      });
      if (token.type !== type || !/^[a-f0-9]{24}$/.test(token.sid)) continue;
    } catch {
      continue;
    }
    await Session.deleteOne({ _id: token.sid });
  }
  res
    .clearCookie("refresh", cookie)
    .clearCookie("access", cookie)
    .sendStatus(204);
});
auth.post("/password", signedIn, limit, async (req, res) => {
  const { current, password } = z
    .object({
      current: z.string().refine((v) => Buffer.byteLength(v) <= 72),
      password: credentials.shape.password,
    })
    .parse(req.body);
  const user = await User.findById(req.user.id).select("+hash");
  check(await bcrypt.compare(current, user.hash), 403, "Incorrect password");
  const hash = await bcrypt.hash(password, 12);
  await mongoose.connection.transaction(async (session) => {
    const result = await User.updateOne(
      { _id: user.id, hash: user.hash, active: true },
      { hash },
      { session },
    );
    check(result.matchedCount, 409, "Account changed. Sign in again.");
    await Session.deleteMany({ user: user.id }, { session });
    await Audit.create([{ actor: user.id, action: "password changed" }], {
      session,
    });
  });
  res.sendStatus(204);
});
export const users = Router();
users.use(allow());
users.get("/", async (req, res) =>
  res.json(await User.find().sort({ createdAt: -1 }).limit(100)),
);
users.patch("/:id", async (req, res) => {
  const data = z
    .object({ active: z.boolean(), role: z.enum(roles.slice(1)) })
    .parse(req.body);
  await mongoose.connection.transaction(async (session) => {
    const result = await User.updateOne(
      {
        _id: z
          .string()
          .regex(/^[a-f0-9]{24}$/)
          .parse(req.params.id),
        role: { $ne: "Super Admin" },
      },
      data,
      { session },
    );
    check(result.matchedCount, 404, "Editable account not found");
    await Session.deleteMany({ user: req.params.id }, { session });
    await Audit.create(
      [
        {
          actor: req.user.id,
          action: "access " + JSON.stringify(data),
          target: req.params.id,
        },
      ],
      { session },
    );
  });
  res.sendStatus(204);
});
