"use client";
import { useBusiness } from "./business";
import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "./api";
import { Button } from "./ui/button";

import { refreshRecords, all, Table, Stats, SearchBox, Dialog } from "./tools";
import { Quote } from "./store";
import { BusinessDate, Processing } from "./business";
export default function Work({ jobs, go, role }) {
  const client = useQueryClient();
  const [billing, bill] = useState(null);
  const { currency, code, warehouse } = useBusiness();
  const [q, search] = useState(""),
    [filter, setFilter] = useState(""),
    [create, setCreate] = useState(false);
  const { data, error, refetch } = useQuery({
    queryKey: ["work", jobs],
    queryFn: () =>
      jobs
        ? Promise.all(
            ["job-work", "products", "suppliers", "warehouses"].map((k) =>
              k === "job-work" ? api(k) : all(k).then((rows) => ({ rows })),
            ),
          )
        : Promise.all([api("quotations")]),
  });
  const [selected, pick] = useState(""),
    [used, setUsed] = useState(0);
  const [receive, setReceive] = useState(false);
  const [busy, setBusy] = useState(false),
    key = useRef(null);
  if (error)
    return <Button onClick={() => refetch()}>Retry · {error.message}</Button>;
  if (!data) return <p>Loading…</p>;
  const [rows, products, suppliers, locations] = data;
  const filtered = jobs
    ? []
    : rows.filter(
        (r) =>
          (!filter || filter === r.status) &&
          [r.name, r.phone, r.notes]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
      );
  const pending = rows.filter((r) => r.pending);
  const dispatch = pending.find((r) => r._id === selected) || pending[0];
  async function save(e, row) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (!values.date) delete values.date;
    if (!values.expected) delete values.expected;
    setBusy(true);
    try {
      if (jobs) {
        values.notes =
          values.notes?.trim() ||
          (receive ? "Material received" : "Sent for processing");
        key.current ??= crypto.randomUUID();
        await api(receive ? "job-work/receive" : "job-work", {
          ...values,
          key: key.current,
          quantity: Number(values.quantity),
          ...(receive ? { waste: Number(values.waste) } : {}),
        });
        key.current = null;
        form.reset();
        setUsed(0);
      } else {
        const { status, unit, ...rest } = values;
        const pricing = { unit };
        for (const [k, v] of Object.entries(rest))
          pricing[k] = ["width", "length", "quantity"].includes(k)
            ? Number(v)
            : Math.round(Number(v) * 100);
        await api(
          "quotations/" + row._id,
          { status, ...(values.rate ? { pricing } : {}) },
          "PATCH",
        );
      }
      if (jobs) await refreshRecords(client);
      else await refetch();
      toast.success("Saved");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="panel stack">
      {billing && <Processing job={billing} close={() => bill(null)} />}
      {jobs && (
        <>
          <Stats
            values={{
              "Open jobs": rows.filter((r) => r.pending).length,
              Completed: rows.filter((r) => !r.pending).length,
            }}
          />
          {products.rows
            .filter((p) => pending.some((j) => j.product === p._id))
            .map((p) => (
              <p key={p._id}>
                {p.sku} · Pending{" "}
                {pending
                  .filter((j) => j.product === p._id)
                  .reduce((n, j) => n + j.pending, 0)}{" "}
                {p.unit}
              </p>
            ))}
          {role !== "Accountant" && (
            <>
              <div className="bar">
                <button
                  aria-pressed={!receive}
                  onClick={() => {
                    setReceive(false);
                    setUsed(0);
                  }}
                >
                  Send Material
                </button>
                <button
                  aria-pressed={receive}
                  onClick={() => {
                    setReceive(true);
                    setUsed(0);
                  }}
                >
                  Receive Material
                </button>
              </div>
              <form
                key={receive ? "receive" : "send"}
                className="grid sm:grid-cols-2 gap-3"
                onChange={(e) => {
                  const f = new FormData(e.currentTarget);
                  setUsed(Number(f.get("quantity")) + Number(f.get("waste")));
                }}
                onSubmit={(e) => save(e)}
              >
                <BusinessDate />
                {!receive && (
                  <label>
                    Expected return (optional)
                    <input type="date" name="expected" />
                  </label>
                )}
                {receive ? (
                  <label>
                    Dispatch
                    <select
                      name="reference"
                      value={dispatch?._id || ""}
                      onChange={(e) => pick(e.target.value)}
                      required
                    >
                      {rows
                        .filter((r) => r.pending)
                        .map((r) => (
                          <option value={r._id} key={r._id}>
                            {
                              suppliers.rows.find((s) => s._id === r.party)
                                ?.name
                            }{" "}
                            ·{" "}
                            {
                              products.rows.find((p) => p._id === r.product)
                                ?.sku
                            }{" "}
                            · {r.notes} · {r._id.slice(-6)} · {r.pending}{" "}
                            pending
                          </option>
                        ))}
                    </select>
                  </label>
                ) : (
                  ["product", "party", "warehouse"].map((k, i) => (
                    <label key={k}>
                      {["Product", "Supplier", "Warehouse"][i]}
                      <select
                        required
                        name={k}
                        defaultValue={k === "warehouse" ? warehouse : undefined}
                      >
                        {[products, suppliers, locations][i].rows
                          .filter((x) => x.active)
                          .map((r) => (
                            <option value={r._id} key={r._id}>
                              {r.sku || r.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  ))
                )}
                <label>
                  Quantity
                  <input
                    required
                    name="quantity"
                    type="number"
                    min={receive ? 0 : 1}
                  />
                </label>
                {receive && (
                  <label>
                    Wastage
                    <input
                      required
                      defaultValue="0"
                      name="waste"
                      type="number"
                      min="0"
                    />
                  </label>
                )}
                <label>
                  Notes (optional)
                  <input maxLength={120} name="notes" />
                </label>
                {receive && (
                  <p>
                    {dispatch
                      ? "Sent " +
                        dispatch.sent +
                        " · Previously received " +
                        (dispatch.sent - dispatch.pending - dispatch.waste) +
                        " · Remaining " +
                        (dispatch.pending - used)
                      : "No material pending."}
                  </p>
                )}
                <Button
                  disabled={
                    busy ||
                    (receive &&
                      (!dispatch || used <= 0 || used > dispatch.pending))
                  }
                  className="self-end"
                >
                  {receive ? "Receive Material" : "Send Material"}
                </Button>
              </form>
            </>
          )}
        </>
      )}
      {jobs ? (
        <Table
          headers={[
            "Ref",
            "Supplier",
            "SKU / unit",
            "Sent",
            "Received",
            "Waste",
            "Pending",
            "Expected",
            "Processing",
          ]}
          rows={rows.map((r) => {
            const p = products.rows.find((x) => x._id === r.product);
            return [
              r._id.slice(-6),
              suppliers.rows.find((x) => x._id === r.party)?.name,
              p ? p.sku + " / " + p.unit : r.product,
              r.sent,
              r.sent - r.pending - r.waste,
              r.waste,
              r.pending,
              r.expected || "—",
              role === "Inventory Manager" ? (
                "—"
              ) : (
                <button key="charge" onClick={() => bill(r)}>
                  Charges ·{" "}
                  {currency(
                    (r.charges || []).reduce(
                      (n, x) => n + (x.total || 0) - (x.paid || 0),
                      0,
                    ),
                  )}{" "}
                  due
                </button>
              ),
            ];
          })}
          empty="Use Send Material to record your first dispatch."
        />
      ) : (
        <div className="bar">
          <SearchBox value={q} set={search} />
          <select
            aria-label="Status filter"
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {[...new Set(rows.map((r) => r.status))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <Button onClick={() => setCreate(true)}>New Quotation</Button>
        </div>
      )}
      {create && (
        <Dialog
          title="New Quotation"
          close={() => {
            setCreate(false);
            refetch();
          }}
        >
          <Quote />
        </Dialog>
      )}
      {!jobs && !!rows.length && !filtered.length && (
        <p role="status">
          No matching quotations. Check your search and filters.
        </p>
      )}
      {!jobs && !rows.length && (
        <p>Start with New Quotation or share the public quotation form.</p>
      )}
      {!jobs &&
        filtered.map((row) => (
          <form
            key={row._id}
            onSubmit={(e) => save(e, row)}
            className="stack border-b pb-6"
          >
            <strong>
              {row.name} · {row.phone} ·{" "}
              {row.quote != null ? currency(row.quote) : row.status}
            </strong>
            <p>{row.notes}</p>
            <label>
              Status
              <select name="status" defaultValue={row.status}>
                {[
                  "Inquiry",
                  "Measured",
                  "Quoted",
                  "Approved",
                  "Processing",
                  "Inspection",
                  "Ready",
                  "Delivered",
                  "Completed",
                  "Rejected",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <details>
              <summary>Calculate price in {code} per square meter</summary>
              <div className="grid sm:grid-cols-2 gap-2">
                <label>
                  Unit
                  <select name="unit">
                    <option>cm</option>
                    <option>in</option>
                  </select>
                </label>
                {[
                  "length",
                  "width",
                  "quantity",
                  "rate",
                  "charges",
                  "discount",
                  "tax",
                ].map((k, i) => (
                  <label className="capitalize" key={k}>
                    {k}
                    <input
                      name={k}
                      type="number"
                      min="0"
                      step={i < 3 ? 1 : 0.01}
                      defaultValue={i > 3 ? 0 : undefined}
                    />
                  </label>
                ))}
              </div>
            </details>
            <div className="bar">
              {!row.invoice && <Button disabled={busy}>Save Quotation</Button>}
              <button
                type="button"
                onClick={(e) => {
                  const form = e.currentTarget.closest("form");
                  form.classList.add("printing");
                  window.print();
                  form.classList.remove("printing");
                }}
              >
                Print
              </button>
              {row.status === "Approved" && !row.invoice && (
                <button
                  type="button"
                  onClick={() => go("sales", { quotation: row._id })}
                >
                  Convert to Sale
                </button>
              )}
            </div>
          </form>
        ))}
    </div>
  );
}
