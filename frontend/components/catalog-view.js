"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { WhatsApp } from "./whatsapp";
import { Photo } from "./editorial";
import { Button } from "./ui/button";
import { X, Maximize2 } from "lucide-react";
import { toast } from "sonner";
function Gallery({ p }) {
  const dialog = useRef(),
    [index, set] = useState(0),
    [zoom, toggle] = useState(false);
  const pictures = [
    ...new Set([p.image || "/tarp.png", "/cover.webp", "/rolls.webp"]),
  ];
  const alt = !index && p.image ? p.name : "Illustrative tarpaulin detail";
  return (
    <div>
      <button
        className="swatch large"
        aria-label="Enlarge image"
        onClick={() => {
          toggle(false);
          dialog.current.showModal();
        }}
      >
        <Photo src={pictures[index]} alt={alt} priority />
        <Maximize2 />
      </button>
      <div className="thumbs">
        {pictures.map((src, i) => (
          <button
            key={src}
            aria-label={"Image " + (i + 1)}
            aria-pressed={index === i}
            onClick={() => set(i)}
          >
            <Photo src={src} sizes="80px" />
          </button>
        ))}
      </div>
      <small>
        {alt === p.name
          ? "Product photograph"
          : "Illustration only. Confirm colour and finish before ordering."}
      </small>
      <dialog ref={dialog} className="lightbox">
        <button aria-label="Close photo" onClick={() => dialog.current.close()}>
          <X />
        </button>
        <button
          className={zoom ? "zoomed" : ""}
          aria-label="Toggle zoom"
          onClick={() => toggle(!zoom)}
        >
          <Photo src={pictures[index]} alt={alt} sizes="100vw" />
        </button>
      </dialog>
    </div>
  );
}
export function CatalogView({
  products,
  settings,
  home,
  initial,
  slug,
  buy,
  currency,
}) {
  const [query, search] = useState(""),
    [category, choose] = useState(initial || ""),
    [material, filter] = useState(""),
    [order, sort] = useState("name"),
    [limit, show] = useState(home ? 6 : 12),
    [quantity, count] = useState(1),
    drawer = useRef();
  const matches = products.filter(
    (p) =>
      (!slug || p._id === slug) &&
      (!category || p.category === category) &&
      (!material || p.material === material) &&
      [p.name, p.variant, p.sku, p.color, p.material, p.categoryName]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  if (order !== "name")
    matches.sort((a, b) => (a.price - b.price) * (order === "low" ? 1 : -1));
  const groups = [
    ...new Map(products.map((p) => [p.category, p.categoryName])),
  ];
  const clear = () => {
    choose("");
    filter("");
    search("");
  };
  const filters = (
    <div className="stack">
      <label>
        Category
        <select value={category} onChange={(e) => choose(e.target.value)}>
          <option value="">All categories</option>
          {groups.map(([id, n]) => (
            <option value={id} key={id}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        Material
        <select value={material} onChange={(e) => filter(e.target.value)}>
          <option value="">All materials</option>
          {[...new Set(products.map((p) => p.material))].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      {matches.length > 0 && (category || material || query) ? (
        <button onClick={clear}>Clear filters</button>
      ) : null}
    </div>
  );
  function card(p, detail = false) {
    const url = "/products/" + p._id,
      quote = "/quotation?product=" + p._id;
    return (
      <article key={p._id} className={detail ? "detail" : "item"}>
        {detail ? (
          <Gallery p={p} />
        ) : (
          <Link href={url} className="swatch" aria-label={"View " + p.name}>
            <Photo
              src={p.image || "/tarp.png"}
              alt={p.image ? p.name : "Illustrative tarpaulin detail"}
              sizes="(max-width:640px) 92vw, 400px"
            />
            {!p.image && <small>Illustration</small>}
          </Link>
        )}
        <div className="info">
          <small>
            {p.material} · {p.sku}
          </small>
          {detail ? (
            <h1 className="display">{p.name}</h1>
          ) : (
            <h2>
              <Link href={url}>{p.name}</Link>
            </h2>
          )}
          <p>
            {p.color} · {p.variant}
          </p>
          <strong>
            {currency(p.price)} / {p.unit}
          </strong>
          <small>Availability on confirmation</small>
          {detail && (
            <>
              <p>{p.description}</p>
              {products.some(
                (x) =>
                  x._id !== p._id &&
                  x.name === p.name &&
                  x.category === p.category,
              ) && (
                <div className="stack">
                  <strong>Other options</strong>
                  {products
                    .filter(
                      (x) =>
                        x._id !== p._id &&
                        x.name === p.name &&
                        x.category === p.category,
                    )
                    .map((x) => (
                      <Link key={x._id} href={"/products/" + x._id}>
                        {x.variant} · {x.color} · {x.material} ↗
                      </Link>
                    ))}
                </div>
              )}
              <table>
                <tbody>
                  {Object.entries({
                    Category: p.categoryName,
                    Material: p.material,
                    Colour: p.color,
                    "Size / variant": p.variant,
                    Unit: p.unit,
                  }).map(([key, v]) => (
                    <tr key={key}>
                      <th>{key}</th>
                      <td>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <label>
                Quantity
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={quantity}
                  onChange={(e) => count(e.target.value)}
                />
              </label>
            </>
          )}
          <div className="actions">
            {settings.enabled && (
              <Button
                onClick={() => {
                  const n = detail ? Number(quantity) : 1;
                  if (!Number.isInteger(n) || n < 1 || n > 10000)
                    return toast.error("Enter a quantity from 1 to 10,000");
                  buy(p, n);
                }}
              >
                Add to cart
              </Button>
            )}
            {!detail && <Link href={url}>View details ↗</Link>}
            <Link href={quote}>Request quote ↗</Link>
            {detail && <WhatsApp product={p} quantity={quantity} />}
          </div>
        </div>
      </article>
    );
  }
  if (slug) {
    const p = matches[0];
    if (!p)
      return (
        <section>
          <h2>This product is unavailable</h2>
          <Link href="/products">Browse products ↗</Link>
        </section>
      );
    const related = products.filter(
      (x) => x._id !== slug && x.category === p.category,
    );
    return (
      <>
        <Link href="/products">← Products</Link>
        {card(p, true)}
        <Link href="/about">Explore applications and custom sizing ↗</Link>
        {related.length > 0 && (
          <>
            <h2 className="display mt-10">Related products</h2>
            <div className="items">
              {related.slice(0, 3).map((x) => card(x))}
            </div>
          </>
        )}
      </>
    );
  }
  return (
    <section>
      <div className="kicker">
        {home ? "Featured products" : "Product catalogue"}
      </div>
      <h2 className="display">
        {home ? "Selected covers" : "Explore products"}
      </h2>
      <div className={home ? "" : "listing"}>
        {!home && (
          <>
            <div className="side">{filters}</div>
            <dialog className="drawer" ref={drawer}>
              {filters}
              <button onClick={() => drawer.current.close()}>
                Show results ({matches.length})
              </button>
            </dialog>
          </>
        )}
        <div>
          <div className="searchline">
            <input
              type="search"
              placeholder="Search by product, size, colour or SKU"
              aria-label="Search products"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {!home && (
              <button onClick={() => drawer.current.showModal()}>
                Filters
              </button>
            )}
            <select
              aria-label="Sort products"
              value={order}
              onChange={(e) => sort(e.target.value)}
            >
              <option value="name">Name A–Z</option>
              <option value="low">Lowest price</option>
              <option value="high">Highest price</option>
            </select>
          </div>
          <p className="my-4">
            {matches.length} {matches.length === 1 ? "product" : "products"}
          </p>
          {!matches.length && (
            <div className="panel stack">
              <h2>No matching products</h2>
              <button onClick={clear}>Clear filters</button>
              <Link href="/quotation">Tell us what you need →</Link>
            </div>
          )}
          <div className="items">
            {matches.slice(0, limit).map((x) => card(x))}
          </div>
          {matches.length > limit && (
            <Button variant="outline" onClick={() => show(limit + 12)}>
              Show more products ({matches.length - limit} remaining)
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
