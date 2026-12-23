"use client";
import { useBusiness } from "./business";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { CatalogView } from "./catalog-view";
import { productsQuery, Contacts, useInfo } from "./navigation";
import { Photo } from "./editorial";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "./ui/button";
import { api } from "./api";

export function Quote({ title, selected }) {
  const info = useInfo();
  const { data: options = [] } = useQuery(productsQuery);
  const [reference, setReference] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const notes = [
      title,
      ...Object.entries(fields)
        .filter(([k, v]) => v && !["name", "phone"].includes(k))
        .map(([k, v]) => k + " - " + v),
    ].join("\n");
    if (notes.length > 1500)
      return toast.error("Please shorten your request to 1500 characters");
    setBusy(true);
    try {
      setReference(
        (
          await api("public/quotations", {
            name: fields.name,
            phone: fields.phone,
            notes,
          })
        ).reference,
      );
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="inquiry">
      <div>
        <div className="kicker">Almadina Tarpal House</div>
        <h1 className="display">{title}</h1>
        <div className="picture">
          <Photo
            src={title === "Custom sizes" ? "/cut.webp" : "/rolls.webp"}
            alt="Tarpaulin materials"
            priority
          />
        </div>
        <div className="contacts">
          <Contacts info={info} />
        </div>
      </div>
      <section className="panel">
        <h2>Tell us what you need</h2>
        {reference ? (
          <p>Request received. Reference {reference}</p>
        ) : (
          <form onSubmit={submit} className="stack mt-5">
            <label>
              Name
              <input name="name" required />
            </label>
            <label>
              Phone
              <input name="phone" type="tel" required />
            </label>
            <label>
              Product inquiry
              <select
                name="Product"
                key={options.length}
                defaultValue={
                  options.find((p) => p._id === selected)?.sku ||
                  (title === "Custom sizes" ? "Custom size" : "General inquiry")
                }
              >
                <option>General inquiry</option>
                <option>Custom size</option>
                {options.map((p) => (
                  <option key={p._id} value={p.sku}>
                    {p.name} · {p.sku}
                  </option>
                ))}
              </select>
            </label>
            <details
              open={title === "Custom sizes" || title === "Wholesale inquiries"}
            >
              <summary>Business, dimensions and quantity</summary>
              <div className="stack mt-4">
                {[
                  "Business",
                  "Material",
                  "Dimensions with units",
                  "Quantity",
                ].map((n) => (
                  <label key={n}>
                    {n}
                    <input
                      name={n}
                      type={n === "Quantity" ? "number" : "text"}
                      min={1}
                    />
                  </label>
                ))}
              </div>
            </details>
            <label>
              What do you need?
              <textarea
                name="Instructions"
                required
                rows={5}
                placeholder="Include size, unit, material, quantity and finishing details."
              />
            </label>
            <Button disabled={busy}>Send request</Button>
          </form>
        )}
      </section>
    </div>
  );
}
export function Store({ home, mode = "products", slug, initial }) {
  const { currency } = useBusiness(false);
  const client = useQueryClient(),
    router = useRouter();
  const { data, error, refetch } = useQuery({
    queryKey: ["catalog"],
    queryFn: () =>
      Promise.all([
        client.fetchQuery(productsQuery),
        client.fetchQuery({
          queryKey: ["public-settings"],
          queryFn: () => api("public/settings"),
          staleTime: 60000,
        }),
      ]),
  });
  const { data: cart = {} } = useQuery({
    queryKey: ["cart"],
    queryFn: () => {
      try {
        const raw = JSON.parse(localStorage.getItem("cart") || "{}");
        return Object.fromEntries(
          Object.entries(raw).filter(
            ([id, n]) =>
              /^[a-f0-9]{24}$/.test(id) &&
              Number.isInteger(n) &&
              n > 0 &&
              n <= 10000,
          ),
        );
      } catch {
        return {};
      }
    },
  });
  const [busy, setBusy] = useState(false);
  const key = useRef(null);
  if (error)
    return (
      <section className="panel">
        <p>Catalog unavailable.</p>
        <Button onClick={() => refetch()}>Retry</Button>
      </section>
    );
  if (!data) return <p className="animate-pulse my-8">Loading catalog…</p>;
  const [products, settings] = data;
  function update(id, n) {
    if (n > 10000) return toast.error("Maximum quantity is 10,000");
    const next = { ...cart, [id]: n };
    if (!n) delete next[id];
    localStorage.setItem("cart", JSON.stringify(next));
    client.setQueryData(["cart"], next);
  }
  const items = products.filter((p) => cart[p._id]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    key.current ??= crypto.randomUUID();
    try {
      await api("orders", {
        key: key.current,
        ...Object.fromEntries(new FormData(e.currentTarget)),
        items: items.map((p) => ({ product: p._id, quantity: cart[p._id] })),
      });
      localStorage.removeItem("cart");
      client.setQueryData(["cart"], {});
      router.push("/order-confirmation");
    } catch (e) {
      if (e.status === 401) router.push("/login");
      else toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (["cart", "checkout"].includes(mode))
    return (
      <section className="panel stack max-w-2xl mx-auto">
        <h2>{mode === "cart" ? "Your cart" : "Checkout"}</h2>
        {!items.length ? (
          <Link href="/products">Cart is empty. Browse products →</Link>
        ) : (
          <>
            {items.map((p) => (
              <div
                className="flex gap-2 flex-wrap items-center justify-between"
                key={p._id}
              >
                <Link className="cartLine" href={"/products/" + p._id}>
                  {p.image && (
                    <span>
                      <Photo src={p.image} alt={p.name} sizes="68px" />
                    </span>
                  )}
                  <strong>
                    {p.name} · {p.variant}
                  </strong>
                </Link>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="outline"
                    aria-label="Decrease quantity"
                    onClick={() => update(p._id, cart[p._id] - 1)}
                  >
                    −
                  </Button>
                  {cart[p._id]}
                  <Button
                    variant="outline"
                    aria-label="Increase quantity"
                    onClick={() => update(p._id, cart[p._id] + 1)}
                  >
                    +
                  </Button>
                  {currency(p.price * cart[p._id])}
                </div>
              </div>
            ))}
            <p>Delivery {currency(settings.delivery)}</p>
            <strong>
              Total{" "}
              {currency(
                items.reduce(
                  (s, p) => s + p.price * cart[p._id],
                  settings.delivery,
                ),
              )}
            </strong>
            {!settings.enabled ? (
              <p>
                Online orders are closed.{" "}
                <Link className="underline" href="/quotation">
                  Request a quote
                </Link>
              </p>
            ) : mode === "cart" ? (
              <Button asChild>
                <Link href="/checkout">Checkout</Link>
              </Button>
            ) : (
              <form className="stack" onSubmit={submit}>
                <p>
                  Sign in before ordering. Stock is subject to confirmation.
                </p>
                <label>
                  Name
                  <input required name="name" />
                </label>
                <label>
                  Phone
                  <input required name="phone" />
                </label>
                <label>
                  Delivery address
                  <textarea required minLength={5} name="address" />
                </label>
                <label>
                  Payment
                  <select name="method">
                    <option value="COD">Cash on delivery</option>
                    {settings.bank && (
                      <option value="Bank">Manual transfer</option>
                    )}
                  </select>
                </label>
                {settings.bank && <p>Bank instructions · {settings.bank}</p>}
                <Button disabled={busy}>Place order</Button>
              </form>
            )}
          </>
        )}
      </section>
    );
  return (
    <CatalogView
      {...{ products, settings, home, slug, initial, currency }}
      buy={(p, n) => {
        const next = (cart[p._id] || 0) + n;
        update(p._id, next);
        if (next <= 10000) toast.success("Added to cart");
      }}
    />
  );
}
export function Orders({ admin = false }) {
  const { currency } = useBusiness(false);
  const [q, search] = useState(""),
    [date, setDate] = useState(""),
    [state, filter] = useState("");
  const { data, error, refetch } = useQuery({
    queryKey: ["orders", admin],
    queryFn: () => api(admin ? "admin/orders" : "orders"),
  });
  async function update(id, status) {
    try {
      await (admin
        ? api("admin/orders/" + id, { status }, "PATCH")
        : api("orders/" + id + "/cancel", {}));
      await refetch();
    } catch (e) {
      toast.error(e.message);
    }
  }
  const visible = data?.filter(
    (r) =>
      (!date ||
        new Date(r.createdAt).toLocaleDateString("en-CA", {
          timeZone: "Asia/Karachi",
        }) === date) &&
      (!state || state === r.status) &&
      [r.name, r.phone, r._id]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <section className="panel stack">
      <h2>{admin ? "Online orders" : "My orders"}</h2>
      {admin && (
        <div className="bar">
          <input
            aria-label="Search orders"
            placeholder="Search orders"
            type="search"
            onChange={(e) => search(e.target.value)}
          />
          <input
            aria-label="Order date"
            type="date"
            onChange={(e) => setDate(e.target.value)}
          />
          <select
            aria-label="Order status"
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All statuses</option>
            {[...new Set(data?.map((r) => r.status))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      )}
      {error ? (
        <Button onClick={() => refetch()}>Retry</Button>
      ) : !data ? (
        <p>Loading…</p>
      ) : !data.length ? (
        <p>No orders yet.</p>
      ) : !visible.length ? (
        <p role="status">No matching orders. Check your search and filters.</p>
      ) : (
        visible.map((r) => (
          <article className="stack border-t pt-3" key={r._id}>
            <strong>
              #{r._id.slice(-6)} · {r.status} · {currency(r.total)} · {r.method}
            </strong>
            <p>
              {r.name} · {r.phone} · {r.address}
            </p>
            {r.items.map((i) => (
              <p key={i._id}>
                {i.sku} · {i.name} × {i.quantity}
              </p>
            ))}
            {admin ? (
              <div className="flex flex-wrap gap-2">
                {(
                  {
                    Pending: ["Confirmed", "Cancelled"],
                    Confirmed: ["Dispatched", "Cancelled"],
                    Dispatched: ["Delivered"],
                    "Cancellation requested": ["Confirmed", "Cancelled"],
                  }[r.status] || []
                ).map((s) => (
                  <Button
                    key={s}
                    onClick={() => {
                      if (confirm("Mark order " + s + "?")) update(r._id, s);
                    }}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            ) : (
              ["Pending", "Confirmed"].includes(r.status) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    if (confirm("Request cancellation?")) update(r._id);
                  }}
                >
                  Request cancellation
                </Button>
              )
            )}
          </article>
        ))
      )}
    </section>
  );
}
