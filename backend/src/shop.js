import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { check, allow, signedIn, Audit } from "./auth.js";
import { Category, Product, Stock, id, name, money } from "./catalog.js";
import { amount } from "./posting.js";
export const shop = Router();
const Settings = mongoose.model(
  "Settings",
  new mongoose.Schema({
    _id: String,
    enabled: Boolean,
    delivery: Number,
    bank: String,
    whatsapp: String,
    business: String,
    logo: String,
    address: String,
    email: String,
    phone: String,
    footer: String,
    prefix: String,
    currency: String,
    methods: [String],
    warehouse: String,
  }),
);
const states = [
  "Pending",
  "Confirmed",
  "Dispatched",
  "Delivered",
  "Cancellation requested",
  "Cancelled",
];
const Order = mongoose.model(
  "Order",
  new mongoose.Schema(
    {
      user: mongoose.ObjectId,
      key: { type: String, unique: true },
      status: { type: String, enum: states, default: "Pending" },
      name: String,
      phone: String,
      address: String,
      method: String,
      total: Number,
      delivery: Number,
      items: [
        {
          product: mongoose.ObjectId,
          sku: String,
          name: String,
          quantity: Number,
          price: Number,
        },
      ],
    },
    { timestamps: true },
  ),
);
const settings = async () =>
  (await Settings.findById("shop")) || {
    enabled: false,
    delivery: 0,
    bank: "",
    whatsapp: "",
  };
shop.get("/public/settings", async (req, res) => {
  const cfg = await settings();
  const {
    enabled,
    delivery,
    bank,
    whatsapp,
    business,
    logo,
    address,
    email,
    phone,
    currency,
  } = cfg;
  res.json({
    enabled,
    delivery,
    bank: enabled ? bank : "",
    whatsapp,
    business,
    logo,
    address,
    email,
    phone,
    currency,
  });
});
shop.get(
  "/settings",
  allow("Manager", "Accountant", "Inventory Manager", "Salesperson"),
  async (req, res) => res.json(await settings()),
);
shop.put("/settings", allow(), async (req, res) => {
  const data = z
    .object({
      business: name.optional(),
      logo: z
        .union([z.literal(""), z.url({ protocol: /^https$/ }).max(1024)])
        .optional(),
      phone: z.string().max(40).optional(),
      email: z.union([z.literal(""), z.email()]).optional(),
      address: z.string().max(300).optional(),
      footer: z.string().max(250).optional(),
      prefix: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,15}$/)
        .optional(),
      warehouse: z.union([id, z.literal("")]).optional(),
      currency: z.enum(["PKR", "USD", "AED", "SAR"]).optional(),
      methods: z
        .array(z.enum(["Cash", "Bank", "JazzCash", "Easypaisa"]))
        .min(1)
        .max(4)
        .optional(),
      enabled: z.boolean(),
      delivery: money,
      bank: z.string().max(300),
      whatsapp: z.string().regex(/^([0-9]{8,15})?$/),
    })
    .strict()
    .parse(req.body);
  await mongoose.connection.transaction(async (session) => {
    if (data.warehouse)
      check(
        await mongoose
          .model("Warehouse")
          .exists({ _id: data.warehouse, active: true })
          .session(session),
        422,
        "Warehouse unavailable",
      );
    const current = await Settings.findById("shop").session(session);
    if (data.currency && data.currency !== (current?.currency || "PKR"))
      for (const model of ["Product", "Voucher", "Order", "Inquiry"])
        check(
          !(await mongoose.model(model).exists({}).session(session)),
          409,
          "Currency is locked after catalog or transaction setup",
        );
    await Settings.updateOne({ _id: "shop" }, data, { session, upsert: true });
    await Audit.create([{ actor: req.user.id, action: "Shop settings" }], {
      session,
    });
  });
  res.json(data);
});
shop.post("/orders", signedIn, async (req, res) => {
  const data = z
    .object({
      key: z.uuid(),
      name,
      phone: name,
      address: z.string().trim().min(5).max(400),
      method: z.enum(["COD", "Bank"]),
      items: z
        .array(
          z
            .object({
              product: id,
              quantity: z.number().int().positive().max(10000),
            })
            .strict(),
        )
        .min(1)
        .max(50),
    })
    .strict()
    .parse(req.body);
  const config = await settings();
  check(
    config.enabled && (data.method === "COD" || config.bank),
    409,
    "Ordering or payment method unavailable",
  );
  check(
    new Set(data.items.map((i) => i.product)).size === data.items.length,
    422,
    "Merge duplicate lines",
  );
  let total = config.delivery;
  const ids = data.items.map((i) => i.product);
  const [categories, warehouses] = await Promise.all([
    Category.distinct("_id", { active: true }),
    mongoose.model("Warehouse").distinct("_id", { active: true }),
  ]);
  const [products, stock] = await Promise.all([
    Product.find({
      _id: { $in: ids },
      active: true,
      published: true,
      category: { $in: categories },
      price: { $gt: 0 },
    })
      .select("price sku name")
      .lean(),
    Stock.find({ product: { $in: ids }, warehouse: { $in: warehouses } })
      .select("product quantity")
      .lean(),
  ]);
  const byId = new Map(products.map((p) => [String(p._id), p])),
    available = new Map();
  for (const bin of stock) {
    const id = String(bin.product);
    available.set(id, (available.get(id) || 0) + bin.quantity);
  }
  for (const line of data.items) {
    const product = byId.get(line.product);
    check(product, 409, "Unavailable product");
    check(
      (available.get(line.product) || 0) >= line.quantity,
      409,
      "Insufficient stock for " + product.sku,
    );
    Object.assign(line, {
      price: product.price,
      sku: product.sku,
      name: product.name,
    });
    total = amount(total + product.price * line.quantity);
  }
  const order = await Order.create({
    ...data,
    total,
    user: req.user.id,
    delivery: config.delivery,
  });
  res.status(201).json(order);
});
shop.get("/orders", signedIn, async (req, res) =>
  res.json(
    await Order.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(100),
  ),
);
shop.post("/orders/:id/cancel", signedIn, async (req, res) => {
  const row = await Order.findOneAndUpdate(
    {
      _id: id.parse(req.params.id),
      user: req.user.id,
      status: { $in: ["Pending", "Confirmed"] },
    },
    { status: "Cancellation requested" },
    { returnDocument: "after" },
  );
  check(row, 409, "Cannot cancel this order");
  res.json(row);
});
const operators = allow("Manager", "Salesperson");
shop.get("/admin/orders", operators, async (req, res) =>
  res.json(await Order.find().sort({ createdAt: -1 }).limit(100)),
);
shop.patch("/admin/orders/:id", operators, async (req, res) => {
  const status = z.enum(states).parse(req.body.status);
  const previous = {
    Confirmed: ["Pending", "Cancellation requested"],
    Dispatched: ["Confirmed"],
    Delivered: ["Dispatched"],
    Cancelled: ["Cancellation requested", "Pending", "Confirmed"],
  };
  const order = await Order.findOneAndUpdate(
    { _id: id.parse(req.params.id), status: { $in: previous[status] || [] } },
    { status },
    { returnDocument: "after" },
  );
  check(order, 409, "Invalid status change");
  res.json(order);
});
