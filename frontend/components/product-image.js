"use client";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";

export default function ProductImage({ initial = "" }) {
  const picker = useRef(null);
  const [image, setImage] = useState(initial);
  const [file, select] = useState(null);
  const [preview, show] = useState("");
  const [error, report] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  function reset() {
    picker.current.value = "";
    select(null);
    show("");
    setImage("");
    report("");
  }
  function choose(e) {
    const f = e.target.files[0];
    if (!f) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
      f.size > 5 * 1024 * 1024 ||
      !f.size
    ) {
      e.target.value = "";
      select(null);
      show("");
      report("Choose a JPEG, PNG or WebP file up to 5 MB.");
      return;
    }
    report("");
    show(URL.createObjectURL(f));
    select(f);
  }
  const local = image.startsWith("/api/v1/product-images/");
  const src = file
    ? preview
    : local || image.startsWith("https://")
      ? image
      : "";
  return (
    <fieldset className="product-photo sm:col-span-2 min-w-0">
      <legend className="font-semibold">Product image</legend>
      <div className="flex gap-3 items-center flex-wrap">
        {src && (
          <Image
            unoptimized
            width={76}
            height={76}
            style={{ width: 76, height: 76, objectFit: "contain" }}
            src={src}
            alt="Product preview"
          />
        )}
        <div className="min-w-0 flex-1">
          <input
            type="file"
            name="photo"
            ref={picker}
            accept="image/jpeg,image/png,image/webp"
            aria-label="Upload product image"
            className="hidden"
            onChange={choose}
          />
          <div className="flex gap-3 flex-wrap items-center">
            <button
              className="btn outline-btn"
              type="button"
              onClick={() => picker.current.click()}
            >
              Browse PC
            </button>
            {(file || image) && (
              <button type="button" className="underline" onClick={reset}>
                Remove image
              </button>
            )}
          </div>
          <p className="text-xs mt-1">
            {file ? file.name : "JPEG, PNG or WebP · Up to 5 MB"}
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {local || file ? (
        <input type="hidden" name="image" value={file ? "" : image} />
      ) : (
        <label className="block mt-2">
          Or paste an HTTPS image link
          <input
            type="url"
            name="image"
            pattern="https://.+"
            placeholder="https://…"
            value={image}
            onChange={(e) => setImage(e.target.value)}
          />
        </label>
      )}
    </fieldset>
  );
}
