import { Photo, photoPrefix, savePhoto, upload } from "./photos.js";
import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { allow, check, Audit } from "./auth.js";
export const id = z.string().regex(/^[a-f0-9]{24}$/);
export const name = z.string().trim().min(1).max(120);
export const money = z.number().int().nonnegative().max(1000000000);
export const units = ["piece", "roll", "ft", "m", "sq ft", "sq m", "kg"];
const base = z.object({ name, active: z.boolean().default(true) });
const fields = {
  name: { type: String, required: true },
  active: { type: Boolean, default: true },
};
export function master(model, extra = {}, unique = "name") {
  const schema = new mongoose.Schema(
    { ...fields, ...extra },
    { timestamps: true },
  );
  schema.index({ [unique]: 1 }, { unique: true });
  return mongoose.model(model, schema);
}
export const Category = master("Category");
export const Warehouse = master("Warehouse");
export const Product = master(
  "Product",
  {
    sku: String,
    category: mongoose.ObjectId,
    unit: String,
    material: String,
    color: String,
    variant: String,
    price: Number,
    threshold: Number,
    published: Boolean,
    image: String,
    description: String,
  },
  "sku",
);
Product.schema.index(
  { image: 1 },
  { partialFilterExpression: { image: { $gt: "" } } },
);
Product.schema.index({ published: 1, active: 1, name: 1 });
const product = base.extend({
  sku: name.toUpperCase(),
  category: id,
  unit: z.enum(units),
  material: name,
  color: name,
  variant: name,
  price: money,
  threshold: money,
  published: z.boolean(),
  image: z
    .union([
      z.literal(""),
      z.string().regex(/^\/api\/v1\/product-images\/[a-f0-9]{24}$/),
      z.url({ protocol: /^https$/ }).max(1024),
    ])
    .default(""),
  description: z.string().max(2000).default(""),
});
const stockSchema = new mongoose.Schema(
  {
    product: mongoose.ObjectId,
    warehouse: mongoose.ObjectId,
    quantity: { type: Number, default: 0, min: 0 },
    value: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);
stockSchema.index({ product: 1, warehouse: 1 }, { unique: true });
export const Stock = mongoose.model("Stock", stockSchema);
export const Movement = mongoose.model(
  "Movement",
  new mongoose.Schema(
    {
      product: mongoose.ObjectId,
      warehouse: mongoose.ObjectId,
      unit: String,
      actor: mongoose.ObjectId,
      reference: String,
      type: String,
      before: Number,
      after: Number,
      delta: Number,
      value: Number,
      notes: String,
    },
    { timestamps: true },
  ),
);
Movement.schema.index({ product: 1, warehouse: 1, createdAt: 1 });
export const staff = [
  "Manager",
  "Inventory Manager",
  "Accountant",
  "Salesperson",
];
export function crud(router, path, Model, schema, writers, readers = staff) {
  router.get("/" + path, allow(...readers), async (req, res) => {
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .default(1)
      .parse(req.query.page);
    const q = z.string().max(80).default("").parse(req.query.q);
    const regex = new RegExp(RegExp.escape(q), "i");
    const filter = q
      ? {
          $or: [
            { name: regex },
            ...(Model === Product ? [{ sku: regex }] : []),
          ],
        }
      : {};
    const rows = await Model.find(filter)
      .sort({ _id: -1 })
      .skip((page - 1) * 50)
      .limit(50);
    res.json({ rows, total: await Model.countDocuments(filter) });
  });
  for (const method of ["post", "put", "delete"]) {
    router[method](
      "/" + path + (method === "post" ? "" : "/:id"),
      allow(...writers),
      ...(Model === Product && method !== "delete" ? upload : []),
      async (req, res) => {
        const data =
          method === "delete"
            ? { active: false }
            : schema.strict().parse(req.body);
        const result = await mongoose.connection.transaction(
          async (session) => {
            if (data.category)
              check(
                await Category.exists({
                  _id: data.category,
                  active: true,
                }).session(session),
                422,
                "Choose an active category",
              );
            const row =
              method === "post"
                ? new Model()
                : await Model.findById(id.parse(req.params.id)).session(
                    session,
                  );
            check(row, 404, "Record missing");
            if (Model === Product && !row.isNew && data.unit)
              check(row.unit === data.unit, 409, "Base unit is permanent");
            if (Model === Category && !data.active && !row.isNew)
              check(
                !(await Product.exists({
                  category: row.id,
                  active: true,
                }).session(session)),
                409,
                "Move or archive active products first",
              );
            if (!row.isNew && data.active === false) {
              if (Model === Warehouse)
                check(
                  !(await Stock.exists({
                    warehouse: row._id,
                    quantity: { $gt: 0 },
                  }).session(session)) &&
                    !(await mongoose
                      .model("Settings")
                      .exists({ warehouse: row.id })
                      .session(session)),
                  409,
                  "Move remaining stock and change the default warehouse first",
                );
              if (Model === Product)
                check(
                  !(await Stock.exists({
                    product: row._id,
                    quantity: { $gt: 0 },
                  }).session(session)),
                  409,
                  "Stock remains on hand",
                );
              if (
                Model === Product ||
                Model === Warehouse ||
                Model.modelName === "Supplier"
              )
                check(
                  !(await mongoose
                    .model("Job")
                    .exists({
                      [Model === Product
                        ? "product"
                        : Model === Warehouse
                          ? "warehouse"
                          : "party"]: row._id,
                      pending: { $gt: 0 },
                    })
                    .session(session)),
                  409,
                  "Material is still pending",
                );
              if (["Customer", "Supplier"].includes(Model.modelName)) {
                const balance = await mongoose
                  .model("Voucher")
                  .aggregate([
                    { $match: { party: row._id } },
                    { $unwind: "$lines" },
                    {
                      $match: {
                        "lines.account": {
                          $in: [
                            "Receivables",
                            "Payables",
                            "Customer advances",
                            "Supplier advances",
                          ],
                        },
                      },
                    },
                    {
                      $group: {
                        _id: "$lines.account",
                        amount: {
                          $sum: {
                            $subtract: ["$lines.debit", "$lines.credit"],
                          },
                        },
                      },
                    },
                  ])
                  .session(session);
                check(
                  balance.every((x) => !x.amount),
                  409,
                  "Settle outstanding amounts before archiving",
                );
              }
            }
            row.set(
              Model === Product && method !== "delete"
                ? await savePhoto(row, data, res.locals.photo, session)
                : data,
            );
            await row.save({ session });
            await Audit.create(
              [
                {
                  actor: req.user.id,
                  action: method + " " + path,
                  target: row.id,
                },
              ],
              { session },
            );
            return row;
          },
        );
        res.status(method === "post" ? 201 : 200).json(result);
      },
    );
  }
}
export const catalog = Router();
catalog.get(
  "/product-images/:id",
  async (req, res, next) => {
    const image = photoPrefix + id.parse(req.params.id);
    const item = await Product.findOne({ image })
      .select("category active published")
      .lean();
    check(item, 404, "Image unavailable");
    if (
      item.active &&
      item.published &&
      (await Category.exists({ _id: item.category, active: true }))
    )
      return next();
    if (!req.cookies.access) return res.sendStatus(404);
    next("route");
  },
  sendPhoto,
);
catalog.get("/product-images/:id", allow(...staff), sendPhoto);
async function sendPhoto(req, res) {
  const photo = await Photo.findById(req.params.id);
  check(photo, 404, "Image unavailable");
  res.type("image/webp").send(photo.bytes);
}
for (const [path, model, schema] of [
  ["categories", Category, base],
  ["warehouses", Warehouse, base],
  ["products", Product, product],
])
  crud(catalog, path, model, schema, ["Manager", "Inventory Manager"]);
catalog.get("/units", allow(...staff), (req, res) => res.json(units));
catalog.get("/inventory", allow(...staff), async (req, res) =>
  res.json(await Stock.find().sort({ updatedAt: -1 }).lean()),
);
catalog.get("/stock-movements", allow(...staff), async (req, res) =>
  res.json(await Movement.find().sort({ createdAt: -1 }).limit(200)),
);
catalog.get("/public/products", async (req, res) => {
  const categories = await Category.find({ active: true })
    .select("name")
    .lean();
  const names = new Map(categories.map((x) => [String(x._id), x.name]));
  const published = await Product.find({
    published: true,
    active: true,
    category: { $in: categories.map((x) => x._id) },
  })
    .select(
      "name sku category unit material color variant price description image",
    )
    .sort({ name: 1 })
    .limit(100)
    .lean();
  res.json(
    published.map((p) => ({
      ...p,
      categoryName: names.get(String(p.category)),
    })),
  );
});
