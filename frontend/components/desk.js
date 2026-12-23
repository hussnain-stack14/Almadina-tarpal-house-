"use client";
import ProductImage from "./product-image";
import { useBusiness } from "./business";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "./api";
import { Button } from "./ui/button";
import { Downloads } from "./business";
import Shell from "./shell";
import {
  refreshRecords,
  all,
  Stats,
  Table,
  Badge,
  SearchBox,
  Dialog,
  sum,
  day,
} from "./tools";

const forms = {
  customers: ["name", "phone", "address", "active"],
  suppliers: ["name", "phone", "address", "active"],
  categories: ["name", "active"],
  warehouses: ["name", "active"],
  products: [
    "name",
    "sku",
    "category",
    "unit",
    "material",
    "variant",
    "color",
    "price",
    "threshold",
    "image",
    "description",
    "published",
    "active",
  ],
};
const labels = {
  price: "Retail price",
  threshold: "Low stock threshold",
  variant: "Variant / size",
  published: "Visible online",
};
const switches = ["active", "published"];
function RecordForm({ resource, record, close }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { data } = useQuery({
    queryKey: ["categories", "options"],
    queryFn: async () => ({ rows: await all("categories") }),
    enabled: resource === "products",
  });
  const { data: units } = useQuery({
    queryKey: ["units"],
    queryFn: () => api("units"),
    enabled: resource === "products",
  });
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = {};
    for (const field of forms[resource]) {
      const v = form.get(field);
      body[field] = switches.includes(field)
        ? form.has(field)
        : field === "price"
          ? Math.round(Number(v) * 100)
          : field === "threshold"
            ? Number(v)
            : v;
    }
    let payload = body;
    const file = form.get("photo");
    if (file?.size) {
      payload = new FormData();
      payload.set("product", JSON.stringify(body));
      payload.set("photo", file);
    }
    setBusy(true);
    try {
      await api(
        resource + (record._id ? "/" + record._id : ""),
        payload,
        record._id ? "PUT" : "POST",
      );
      await refreshRecords(client);
      close();
      toast.success("Saved");
    } catch (e) {
      const outdated =
        file?.size && /expected object, received undefined/i.test(e.message);
      toast.error(
        outdated
          ? "The API could not read the upload. Restart the backend and try again, or remove the photo to save without it."
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="stack panel" onSubmit={submit}>
      <div className="grid sm:grid-cols-2 gap-4">
        {forms[resource].map((field) => {
          if (field === "image")
            return <ProductImage key={field} initial={record.image} />;
          const options =
            field === "category"
              ? data?.rows.filter((c) => c.active)
              : field === "unit"
                ? units
                : null;
          const numeric = ["price", "threshold"].includes(field);
          return (
            <label key={field} className="capitalize">
              {labels[field] || field}
              {switches.includes(field) ? (
                <input
                  name={field}
                  type="checkbox"
                  defaultChecked={record[field] ?? field === "active"}
                />
              ) : ["category", "unit"].includes(field) ? (
                <select name={field} defaultValue={record[field]} required>
                  <option value="">Select {field}</option>
                  {options?.map((o) => (
                    <option key={o._id || o} value={o._id || o}>
                      {o.name || o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  name={field}
                  defaultValue={
                    field === "price"
                      ? (record.price ?? 0) / 100
                      : record[field]
                  }
                  type={numeric ? "number" : field === "phone" ? "tel" : "text"}
                  min={0}
                  step={field === "price" ? ".01" : "1"}
                  required={!["description", "address"].includes(field)}
                />
              )}
            </label>
          );
        })}
      </div>
      <Button disabled={busy}>Save {singular(resource)}</Button>
      <Button type="button" variant="outline" onClick={close}>
        Cancel
      </Button>
    </form>
  );
}

const singular = (k) =>
  ({
    products: "Product",
    customers: "Customer",
    suppliers: "Supplier",
    categories: "Category",
    warehouses: "Warehouse",
  })[k];
export default function Desk() {
  return <Shell Records={Records} />;
}
function Records({ resource, go }) {
  const { currency } = useBusiness();
  const [order, sort] = useState("");
  const [q, set] = useState(""),
    [edit, change] = useState(null),
    [view, show] = useState(null),
    [status, filter] = useState(""),
    [cat, choose] = useState(""),
    [stock, available] = useState("");
  const client = useQueryClient(),
    role = client.getQueryData(["me"]).role;
  const product = resource === "products",
    customer = resource === "customers",
    party = customer || resource === "suppliers";
  const write = [
    "Manager",
    "Super Admin",
    ...(party
      ? ["Accountant", ...(customer ? ["Salesperson"] : [])]
      : ["Inventory Manager"]),
  ].includes(role);
  const { data, error, refetch } = useQuery({
    queryKey: ["records", resource],
    queryFn: () =>
      Promise.all([
        all(resource),
        product
          ? all("categories")
          : party
            ? api(resource + "/ledger")
            : resource === "categories"
              ? all("products")
              : [],
        product ? api("inventory") : [],
      ]),
  });
  if (error)
    return <Button onClick={() => refetch()}>Retry · {error.message}</Button>;
  if (!data) return <p>Loading…</p>;
  const [rows, extra, inventory] = data;
  const quantity = (r) =>
    sum(
      inventory.filter((x) => x.product === r._id),
      (x) => x.quantity,
    );
  const byParty = new Map();
  if (party)
    for (const entry of extra) {
      if (!byParty.has(entry.party)) byParty.set(entry.party, []);
      byParty.get(entry.party).push(entry);
    }
  const ledger = (r) => byParty.get(r._id) || [];
  const net = (r) =>
    sum(
      ledger(r),
      (x) => (x.total || 0) * (x.type.endsWith("return") ? -1 : 1),
    );
  const paid = (r) =>
    sum(ledger(r), (x) => (x.paid || 0) * (x.type.endsWith("return") ? -1 : 1));
  const advance = (r) =>
    sum(ledger(r), (v) => (v.advance || 0) - (v.appliedAdvance || 0));
  const processing = (r) =>
    sum(
      ledger(r).filter((v) => v.type.startsWith("processing")),
      (v) => (v.total || 0) - (v.paid || 0),
    );
  const due = (r) => net(r) - paid(r) + advance(r);
  const balanceText = (r) =>
    [
      due(r) || !advance(r) ? currency(due(r)) : "",
      advance(r) ? "Advance " + currency(advance(r)) : "",
    ]
      .filter(Boolean)
      .join(" · ");
  const payment = (r) => go(customer ? "collections" : "payments", r._id);
  const fields = product
    ? ["Product", "SKU", "Category", "Size", "Price", "Available"]
    : party
      ? [
          "Name",
          "Phone",
          customer ? "Net sales" : "Purchases & charges",
          customer ? "Received" : "Paid",
          "Balance",
          "Last activity",
        ]
      : resource === "categories"
        ? ["Category", "Products"]
        : ["Warehouse"];
  const list = rows.filter(
    (r) =>
      [r.name, r.phone, r.sku]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (!status || String(r.active) === status) &&
      (!cat || r.category === cat) &&
      (!stock || (stock === "in" ? quantity(r) > 0 : !quantity(r))),
  );
  if (order === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  if (order === "due") list.sort((a, b) => due(b) - due(a));
  async function archive(r) {
    if (confirm("Archive " + r.name + "? Existing records will be kept."))
      try {
        await api(resource + "/" + r._id, undefined, "DELETE");
        await refreshRecords(client);
        toast.success("Archived");
      } catch (e) {
        toast.error(e.message);
      }
  }
  return (
    <>
      {party && (
        <Stats
          values={{
            Records: rows.length,
            Outstanding: currency(sum(rows, (r) => Math.max(0, due(r)))),
            "With unpaid balance": rows.filter((r) => due(r) > 0).length,
          }}
        />
      )}
      <div className="bar">
        <SearchBox
          value={q}
          set={set}
          placeholder={product ? "Search name or SKU" : "Search " + resource}
        />
        {product && (
          <>
            <select
              aria-label="Category"
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All categories</option>
              {extra.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Availability"
              onChange={(e) => available(e.target.value)}
            >
              <option value="">All stock</option>
              <option value="in">In stock</option>
              <option value="out">Out of stock</option>
            </select>
          </>
        )}
        <select
          aria-label="Sort records"
          value={order}
          onChange={(e) => sort(e.target.value)}
        >
          <option value="">Default order</option>
          <option value="name">Name A to Z</option>
          {party && <option value="due">Largest balance first</option>}
        </select>
        <select aria-label="Status" onChange={(e) => filter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Archived</option>
        </select>
        {write && (
          <Button onClick={() => change({})}>+ Add {singular(resource)}</Button>
        )}
      </div>
      <Table
        key={[q, status, cat, stock, order].join("|")}
        headers={[...fields, "Status", "Actions"]}
        empty={
          rows.length
            ? "No matches. Clear filters to see all records."
            : "No " +
              resource +
              " yet. " +
              (write ? "Use Add " + singular(resource) + " to begin." : "")
        }
        rows={list.map((r) => [
          <strong key="name">
            {r.image && (
              <span
                className="thumbnail"
                style={{
                  backgroundImage: "url(" + JSON.stringify(r.image) + ")",
                }}
              />
            )}
            {r.name}
          </strong>,
          ...(product
            ? [
                r.sku,
                extra.find((x) => x._id === r.category)?.name,
                r.variant,
                currency(r.price),
                quantity(r) + " " + r.unit,
              ]
            : party
              ? [
                  r.phone,
                  currency(net(r)),
                  currency(paid(r)),
                  balanceText(r),
                  ledger(r).length ? day(ledger(r)[0].createdAt) : "—",
                ]
              : resource === "categories"
                ? [extra.filter((x) => x.category === r._id).length]
                : []),
          <Badge key="state" ok={r.active}>
            {r.active ? "Active" : "Archived"}
          </Badge>,
          <div key="actions">
            <button onClick={() => show(r)}>
              {party ? "Statement" : "View"}
            </button>
            {write && (
              <>
                <button onClick={() => change(r)}>Edit</button>
                {r.active && (
                  <button onClick={() => archive(r)}>Archive</button>
                )}
              </>
            )}
            {party && r.active && (
              <button onClick={() => payment(r)}>
                {customer
                  ? "Receive"
                  : processing(r) > 0
                    ? "Pay invoices"
                    : "Pay"}
              </button>
            )}
          </div>,
        ])}
      />
      {edit && (
        <Dialog
          title={(edit._id ? "Edit " : "Add ") + singular(resource)}
          close={() => change(null)}
        >
          <RecordForm
            resource={resource}
            record={edit}
            close={() => change(null)}
          />
        </Dialog>
      )}
      {view && (
        <Dialog title={view.name} close={() => show(null)}>
          {party ? (
            <>
              <p>
                {view.phone} · {view.address}
              </p>
              <h3>Balance {balanceText(view)}</h3>
              {processing(view) > 0 && (
                <p>
                  Includes {currency(processing(view))} due for processing. Pay
                  this from Material Sent &amp; Received.
                </p>
              )}
              <Downloads kind={resource} party={view._id} />
              <Table
                headers={["Date", "Activity", "Amount", "Payment"]}
                rows={ledger(view).map((x) => [
                  day(x.createdAt),
                  x.type,
                  currency(
                    (x.total || 0) * (x.type.endsWith("return") ? -1 : 1),
                  ),
                  currency(
                    (x.paid || 0) * (x.type.endsWith("return") ? -1 : 1),
                  ),
                ])}
              />
              <div className="bar">
                <Downloads kind={resource} party={view._id} printable />
                <button
                  onClick={() => go(customer ? "sales" : "purchases", view._id)}
                >
                  {customer ? "New Sale" : "New Purchase"}
                </button>
              </div>
            </>
          ) : (
            forms[resource].map((f) => (
              <p key={f}>
                {labels[f] || f} ·{" "}
                {f === "price"
                  ? currency(view.price)
                  : f === "category"
                    ? extra.find((x) => x._id === view.category)?.name
                    : String(view[f] ?? "")}
              </p>
            ))
          )}
        </Dialog>
      )}
    </>
  );
}
