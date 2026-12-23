import mongoose from "mongoose";
import { raw } from "express";
import sharp from "sharp";
import { check } from "./auth.js";

export const photoPrefix = "/api/v1/product-images/";
export const Photo = mongoose.model(
  "ProductPhoto",
  new mongoose.Schema({ bytes: { type: Buffer, required: true } }),
);
const limit = 5 * 1024 * 1024;
export const upload = [
  raw({ type: "multipart/form-data", limit: limit + 65536, inflate: false }),
  async (req, res, next) => {
    if (!req.is("multipart/form-data")) return next();
    let file;
    try {
      const form = await new Request("http://localhost/", {
        method: "POST",
        headers: { "content-type": req.get("content-type") },
        body: req.body,
      }).formData();
      const fields = form.get("product");
      file = form.get("photo");
      if (
        typeof fields !== "string" ||
        Buffer.byteLength(fields) > 65536 ||
        !(file instanceof File) ||
        [...form.keys()].length !== 2
      )
        throw Error();
      req.body = JSON.parse(fields);
    } catch {
      check(false, 422, "Invalid product upload");
    }
    check(
      file.size > 0 && file.size <= limit,
      422,
      "Choose a photo up to 5 MB",
    );
    try {
      const image = sharp(Buffer.from(await file.arrayBuffer()), {
        limitInputPixels: 40000000,
        failOn: "warning",
      });
      const { format, pages } = await image.metadata();
      if (!["jpeg", "png", "webp"].includes(format) || pages > 1) throw Error();
      res.locals.photo = await image
        .rotate()
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      check(
        false,
        422,
        "Choose a valid JPEG, PNG or WebP photo up to 40 megapixels",
      );
    }
    next();
  },
];

export async function savePhoto(row, data, bytes, session) {
  const old = row.image || "";
  if (data.image?.startsWith(photoPrefix))
    check(
      data.image === old,
      409,
      "Reload this product before saving the photo",
    );
  if (old.startsWith(photoPrefix) && (bytes || data.image !== old))
    await Photo.deleteOne({ _id: old.slice(photoPrefix.length) }, { session });
  if (!bytes) return data;
  const [photo] = await Photo.create([{ bytes }], { session });
  return { ...data, image: photoPrefix + photo.id };
}
