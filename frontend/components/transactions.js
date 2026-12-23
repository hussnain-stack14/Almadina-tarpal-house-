"use client";
import { useBusiness } from "./business";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "./api";
import { Button } from "./ui/button";
import {
  refreshRecords,
  all,
  Badge,
  Table,
  Stats,
  Dialog,
  SearchBox,
  day,
  sum,
} from "./tools";
import { Downloads, BusinessDate } from "./business";
const cents = (v) => Math.round(Number(v || 0) * 100);
function Picker({ title, rows, value, set, optional = false }) {
  const [q, search] = useState("");
  return (
    <label>
      {title}
      {rows.length > 6 && (
        <input
          type="search"
          placeholder={"Find " + title}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      )}
      <select
        required={!optional}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">
          {optional ? "Walk-in customer" : "Choose " + title}
        </option>
        {rows
          .filter(
            (r) =>
              r._id === value || r.name.toLowerCase().includes(q.toLowerCase()),
          )
          .map((r) => (
            <option key={r._id} value={r._id}>
              {r.name}
            </option>
          ))}
      </select>
    </label>
  );
}
export default function Transactions({ mode, initial, role, Records }) {
  const {
    currency,
    code,
    accounts,
    business,
    phone,
    address,
    warehouse: preferred,
  } = useBusiness();
  const sale = ["sales", "collections"].includes(mode),
    pay = ["collections", "payments"].includes(mode),
    stock = mode === "inventory";
  const parties = sale ? "customers" : "suppliers",
    route = sale ? "sales" : "purchases";
  const action = stock
    ? "Adjust Stock"
    : pay
      ? sale
        ? "Receive Payment"
        : "Pay Supplier"
      : sale
        ? "New Sale"
        : "New Purchase";
  const [today] = useState(() => day(Date.now()));
  const client = useQueryClient(),
    key = useRef(null);
  const [quotation, setQuotation] = useState(initial?.quotation);
  const [open, setOpen] = useState(!!initial),
    [party, choose] = useState(typeof initial === "string" ? initial : ""),
    [site, setSite] = useState(""),
    [busy, setBusy] = useState(false),
    [tab, setTab] = useState("Stock"),
    [q, search] = useState(""),
    [date, filter] = useState(""),
    [state, status] = useState(""),
    [detail, view] = useState(null),
    [ref, select] = useState(null),
    [paid, payNow] = useState(""),
    [discount, reduce] = useState(""),
    [rate, price] = useState(""),
    [kind, adjust] = useState("add"),
    [lines, update] = useState([{ product: "", quantity: 1 }]);
  const { data, error, refetch } = useQuery({
    queryKey: ["trade", mode],
    queryFn: () =>
      Promise.all([
        pay ? [] : all("products"),
        pay ? [] : all("warehouses"),
        pay ? [] : api("inventory"),
        stock ? [] : all(parties),
        stock ? api("stock-movements") : api(route),
        stock ? [] : api(parties + "/ledger"),
      ]),
  });
  if (error)
    return <Button onClick={() => refetch()}>Retry · {error.message}</Button>;
  if (!data) return <p>Loading records…</p>;
  const [products, locations, inventory, people, records, ledger] = data;
  const active = locations.filter((r) => r.active),
    warehouse =
      site ||
      active.find((w) => w._id === preferred)?._id ||
      (active.length === 1 ? active[0]._id : "");
  const find = (id) => products.find((r) => r._id === id);
  const qty = (id, loc) =>
    sum(
      inventory.filter(
        (r) => r.product === id && (!loc || r.warehouse === loc),
      ),
      (r) => r.quantity,
    );
  const person = (id) => people.find((r) => r._id === id)?.name || "Walk-in";
  const invoices = records.filter((r) => r.party === party);
  const outstanding = sum(invoices, (r) => r.remaining);
  const advance = sum(
    ledger.filter((r) => r.party === party),
    (r) => (r.advance || 0) - (r.appliedAdvance || 0),
  );
  const amount =
    sum(
      lines,
      (r) => r.quantity * (sale ? find(r.product)?.price : cents(rate)),
    ) - cents(discount);
  const processingDue =
    !sale && pay
      ? sum(
          ledger.filter(
            (v) => v.party === party && v.type.startsWith("processing"),
          ),
          (v) => (v.total || 0) - (v.paid || 0),
        )
      : 0;
  const received = cents(paid);
  const fullPayment = pay ? outstanding : Math.max(0, amount - advance);
  const matches = (v) => String(v).toLowerCase().includes(q.toLowerCase());
  const payment = (r) =>
    !r.remaining
      ? "Paid"
      : r.remaining === r.total && !r.appliedAdvance
        ? "Unpaid"
        : "Partial";
  const visible = records.filter(
    (r) =>
      (!date || day(r.createdAt) === date) &&
      matches([
        r._id,
        person(r.party),
        r.notes,
        find(r.product)?.sku,
        ...(r.items || []).map((i) => i.label),
      ]) &&
      (!state || state === payment(r)),
  );
  const payments = ledger.filter(
    (r) => r.paid > 0 && !r.type.endsWith("return"),
  );
  const history = payments.filter(
    (r) =>
      (!date || day(r.createdAt) === date) &&
      matches([person(r.party), r.notes, r._id]),
  );
  const canAdjust = ["Super Admin", "Manager", "Inventory Manager"].includes(
    role,
  );
  const items = products
    .filter((r) => r.active)
    .map((r) => ({
      ...r,
      productName: r.name,
      name: r.sku + " · " + r.name + " " + r.variant,
    }));
  function change(i, fields) {
    update(lines.map((l, j) => (i === j ? { ...l, ...fields } : l)));
  }
  function reset() {
    setOpen(false);
    select(null);
    choose("");
    adjust("add");
    setSite("");
    setQuotation(null);
    payNow("");
    price("");
    reduce("");
    update([{ product: "", quantity: 1 }]);
    key.current = null;
  }
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const path = ref
      ? (sale ? "sale" : "purchase") + "-returns"
      : stock
        ? "stock-adjustments"
        : pay
          ? mode + "/allocate"
          : sale
            ? "sales/basket"
            : "purchases";
    const body = ref
      ? {
          reference: ref._id,
          quantity: +f.quantity,
          ...(f.product ? { product: f.product } : {}),
        }
      : stock
        ? {
            ...lines[0],
            warehouse,
            opening: kind === "opening",
            add: kind !== "remove",
            rate: cents(rate),
          }
        : pay
          ? { party, paid: received }
          : {
              warehouse,
              paid: received,
              ...(party ? { party } : {}),
              ...(sale
                ? {
                    items: lines,
                    discount: cents(discount),
                    ...(quotation ? { quotation } : {}),
                  }
                : { ...lines[0], rate: cents(rate) }),
            };
    if (
      !confirm(
        ref
          ? "Return undamaged goods and refund any excess payment now?"
          : pay && received > outstanding
            ? "Record " +
              currency(received - outstanding) +
              " as an advance?" +
              (processingDue ? " This will not settle processing charges." : "")
            : "Confirm this permanent entry?",
      )
    )
      return;
    key.current ??= crypto.randomUUID();
    setBusy(true);
    try {
      const result = await api(path, {
        ...body,
        ...(f.date ? { date: f.date } : {}),
        key: key.current,
        notes: f.notes.trim() || action,
        ...(!stock ? { account: f.account } : {}),
      });
      reset();
      await refreshRecords(client);
      toast.success("Saved · #" + result._id.slice(-8));
      if (!stock && !ref) view(result);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!pay && !(stock && role === "Salesperson") && <Downloads kind={mode} />}
      {stock && (
        <div className="bar">
          {["Stock", "Movements", "Warehouses"].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                search("");
                filter("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {stock && tab === "Warehouses" ? (
        <Records resource="warehouses" />
      ) : (
        <>
          <Stats
            values={
              stock
                ? {
                    Products: items.length,
                    "Stock value": currency(sum(inventory, (r) => r.value)),
                    "Low stock": items.filter(
                      (r) => qty(r._id) > 0 && qty(r._id) <= r.threshold,
                    ).length,
                    "Out of stock": items.filter((r) => !qty(r._id)).length,
                  }
                : pay
                  ? {
                      Today: currency(
                        sum(
                          payments.filter((r) => day(r.createdAt) === today),
                          (r) => r.paid,
                        ),
                      ),
                      "Selected payments": currency(
                        sum(history, (r) => r.paid),
                      ),
                      [sale ? "Customer outstanding" : "Purchase invoices due"]:
                        currency(sum(records, (r) => r.remaining)),
                    }
                  : {
                      Invoices: visible.length,
                      Invoiced: currency(sum(visible, (r) => r.total)),
                      "Still due": currency(sum(visible, (r) => r.remaining)),
                    }
            }
          />
          <div className="bar">
            <SearchBox value={q} set={search} />
            {(!stock || tab === "Movements") && (
              <input
                aria-label="Date"
                type="date"
                value={date}
                onChange={(e) => filter(e.target.value)}
              />
            )}
            {!pay && !stock && (
              <select
                aria-label="Payment status"
                onChange={(e) => status(e.target.value)}
              >
                <option value="">All payments</option>
                {["Paid", "Partial", "Unpaid"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
            {(!stock || canAdjust) && (
              <Button onClick={() => setOpen(true)}>{action}</Button>
            )}
          </div>
          {stock && tab === "Stock" ? (
            <Table
              headers={[
                "Product",
                "SKU",
                "Size",
                "Available",
                "Status",
                "Action",
              ]}
              rows={items
                .filter((r) => matches(r.name))
                .map((r) => [
                  r.productName,
                  r.sku,
                  r.variant,
                  qty(r._id) + " " + r.unit,
                  <Badge key="s" ok={qty(r._id) > r.threshold}>
                    {!qty(r._id)
                      ? "Out of stock"
                      : qty(r._id) <= r.threshold
                        ? "Low"
                        : "In stock"}
                  </Badge>,
                  <div key="a">
                    {canAdjust && (
                      <button
                        onClick={() => {
                          change(0, { product: r._id });
                          adjust("add");
                          setOpen(true);
                        }}
                      >
                        Add Stock
                      </button>
                    )}
                    <button
                      onClick={() => {
                        search(r.sku);
                        setTab("Movements");
                      }}
                    >
                      History
                    </button>
                  </div>,
                ])}
            />
          ) : stock ? (
            <Table
              headers={["Date", "SKU", "Movement", "Change", "Reason"]}
              rows={visible.map((r) => [
                day(r.createdAt),
                find(r.product)?.sku,
                r.type,
                r.delta + " " + r.unit,
                r.notes,
              ])}
            />
          ) : pay ? (
            <Table
              headers={[
                "Date",
                "Party",
                "Amount",
                "Account",
                "Reference",
                "Voucher",
              ]}
              rows={history.map((r) => [
                day(r.createdAt),
                person(r.party),
                currency(r.paid),
                r.account,
                r.notes,
                <button key="view" onClick={() => view(r)}>
                  View
                </button>,
              ])}
              empty={"No payments found. Use " + action + " to record one."}
            />
          ) : (
            <Table
              headers={[
                "Invoice",
                sale ? "Customer" : "Supplier",
                "Date",
                "Total",
                "Paid at issue",
                "Due",
                "Status",
                "Actions",
              ]}
              empty={"No invoices found. Choose " + action + " to begin."}
              rows={visible.map((r) => [
                r._id.slice(-8),
                person(r.party),
                day(r.createdAt),
                currency(r.total),
                currency(r.paid),
                currency(r.remaining),
                <Badge key="p" ok={!r.remaining}>
                  {payment(r)}
                </Badge>,
                <div key="a">
                  <button onClick={() => view(r)}>View</button>
                  {role !== "Salesperson" && r.units > 0 && (
                    <button
                      onClick={() => {
                        select(r);
                        setOpen(true);
                      }}
                    >
                      Return
                    </button>
                  )}
                </div>,
              ])}
            />
          )}
        </>
      )}
      {detail && (
        <Dialog
          title={
            (pay
              ? sale
                ? "Customer receipt"
                : "Supplier payment voucher"
              : "Invoice") +
            " #" +
            detail._id.slice(-8)
          }
          close={() => view(null)}
        >
          <div className="stack print-document">
            <div className="print-heading">
              <strong>{business || "Almadina Tarpal House"}</strong>
              <p>{[address, phone].filter(Boolean).join(" · ")}</p>
            </div>
            <p>
              {detail.partyName || person(detail.party)} ·{" "}
              {day(detail.createdAt)} · {detail.account}
            </p>
            {detail.items?.map((l) => (
              <p key={l.product}>
                {l.label} × {l.quantity} · {currency(l.subtotal)}
              </p>
            ))}
            <p>
              {detail.item}{" "}
              {detail.quantity && !detail.items?.length
                ? " × " + detail.quantity
                : ""}{" "}
              {detail.notes}
            </p>
            {!!detail.discount && <p>Discount {currency(detail.discount)}</p>}
            {!!detail.appliedAdvance && (
              <p>Advance used {currency(detail.appliedAdvance)}</p>
            )}
            {!!detail.advance && <p>Advance {currency(detail.advance)}</p>}
            <strong>
              {!pay && "Total " + currency(detail.total) + " · "}
              {pay ? (sale ? "Received" : "Paid") : "Paid at issue"}{" "}
              {currency(detail.paid)}
            </strong>
            {!pay && (
              <p>
                Invoice balance{" "}
                {currency(
                  detail.remaining ??
                    detail.total - detail.paid - (detail.appliedAdvance || 0),
                )}
              </p>
            )}
            {detail.allocations?.map((r) => (
              <p key={r.invoice}>
                #{r.invoice.slice(-8)} · {currency(r.amount)}
              </p>
            ))}
            <div className="bar">
              <button onClick={() => window.print()}>Print</button>
              {pay && (
                <a
                  href={"/api/v1/receipts/" + detail._id + "/pdf"}
                  download={"payment-" + detail._id + ".pdf"}
                >
                  Download payment PDF
                </a>
              )}
              {(pay || sale) && (
                <a
                  href={
                    "/api/v1/" +
                    (pay ? "receipts" : "sales") +
                    "/" +
                    detail._id +
                    "/pdf?paper=80mm"
                  }
                  download={"thermal-" + detail._id + ".pdf"}
                >
                  80 mm PDF
                </a>
              )}
              {sale && !pay && (
                <a
                  download={"invoice-" + detail._id + ".pdf"}
                  href={"/api/v1/sales/" + detail._id + "/pdf"}
                >
                  Download invoice PDF
                </a>
              )}
            </div>
          </div>
        </Dialog>
      )}
      {open && (
        <Dialog title={ref ? "Return goods" : action} close={reset}>
          <form className="stack" onSubmit={submit}>
            <BusinessDate />
            {ref ? (
              <>
                {ref.parts?.length > 0 && (
                  <label>
                    Product
                    <select name="product">
                      {ref.parts
                        .filter((p) => p.units)
                        .map((p) => (
                          <option key={p.product} value={p.product}>
                            {find(p.product)?.name} · {p.units} left
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  Quantity
                  <input
                    required
                    type="number"
                    name="quantity"
                    min="1"
                    max={ref.units}
                  />
                </label>
              </>
            ) : (
              <>
                {!stock && (
                  <Picker
                    rows={people.filter((r) => r.active)}
                    title={sale ? "Customer" : "Supplier"}
                    optional={sale && !pay}
                    value={party}
                    set={(id) => {
                      choose(id);
                      payNow("");
                    }}
                  />
                )}
                {!pay && (
                  <>
                    {active.length !== 1 && (
                      <Picker
                        title="Warehouse"
                        rows={active}
                        value={warehouse}
                        set={setSite}
                      />
                    )}
                    {stock && (
                      <label>
                        Adjustment
                        <select
                          value={kind}
                          onChange={(e) => adjust(e.target.value)}
                        >
                          <option value="add">Count increase</option>
                          <option value="remove">Count decrease</option>
                          <option value="opening">Opening stock</option>
                        </select>
                      </label>
                    )}
                    {lines.map((l, i) => (
                      <div
                        className="grid sm:grid-cols-[2fr_1fr] gap-3"
                        key={i}
                      >
                        <Picker
                          title="Product"
                          rows={items}
                          value={l.product}
                          set={(product) => change(i, { product })}
                        />
                        <label>
                          Quantity
                          <input
                            required
                            type="number"
                            min="1"
                            value={l.quantity || ""}
                            onChange={(e) =>
                              change(i, { quantity: +e.target.value })
                            }
                          />
                        </label>
                        {l.product && (
                          <p>
                            Available {qty(l.product, warehouse)}{" "}
                            {find(l.product)?.unit} · Retail{" "}
                            {currency(find(l.product)?.price)}
                          </p>
                        )}
                        {i > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              update(lines.filter((_, j) => j !== i))
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    {sale ? (
                      <>
                        <button
                          type="button"
                          className="quick"
                          onClick={() =>
                            update([...lines, { product: "", quantity: 1 }])
                          }
                        >
                          + Add product
                        </button>
                        {["Super Admin", "Manager"].includes(role) && (
                          <label>
                            Discount ({code})
                            <input
                              type="number"
                              min="0"
                              step=".01"
                              value={discount}
                              onChange={(e) => reduce(e.target.value)}
                            />
                          </label>
                        )}
                      </>
                    ) : (
                      kind !== "remove" && (
                        <label>
                          Unit cost ({code})
                          <input
                            required
                            type="number"
                            min={stock ? 0 : 0.01}
                            step=".01"
                            value={rate}
                            onChange={(e) => price(e.target.value)}
                          />
                        </label>
                      )
                    )}
                  </>
                )}
                {!stock && (
                  <>
                    <label>
                      Amount {sale ? "received" : "paid"} ({code})
                      <input
                        type="number"
                        required
                        min={pay ? 0.01 : 0}
                        step=".01"
                        value={paid}
                        onChange={(e) => payNow(e.target.value)}
                      />
                    </label>
                    {fullPayment > 0 && (
                      <button
                        type="button"
                        className="quick"
                        onClick={() => payNow((fullPayment / 100).toFixed(2))}
                      >
                        {pay
                          ? "Settle invoices"
                          : advance
                            ? "Pay rest after advance"
                            : "Pay in full"}
                      </button>
                    )}
                    <div className="metric">
                      <p>
                        {sale ? "Previous due" : "Purchase invoices due"}{" "}
                        {currency(outstanding)}
                      </p>
                      {!sale && pay && (
                        <p>
                          {processingDue > 0
                            ? "Processing due " + currency(processingDue) + ". "
                            : ""}
                          Pay processing charges separately in Material Sent
                          &amp; Received.
                        </p>
                      )}
                      {advance > 0 && (
                        <p>Available advance {currency(advance)}</p>
                      )}
                      {!pay && <strong>Total {currency(amount)}</strong>}
                      <p>
                        {outstanding + (pay ? 0 : amount) - received - advance <
                        0
                          ? "Advance balance"
                          : "Remaining due"}{" "}
                        {currency(
                          Math.abs(
                            outstanding +
                              (pay ? 0 : amount) -
                              received -
                              advance,
                          ),
                        )}
                      </p>
                      {pay && (
                        <p>
                          Oldest invoices first. Excess is recorded as an
                          advance.
                        </p>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
            {!stock && (
              <label>
                Payment account
                <select name="account">
                  {accounts.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {stock ? "Reason for adjustment" : "Notes (optional)"}
              <input
                required={stock}
                name="notes"
                pattern={stock ? ".*\\S.*" : undefined}
                maxLength={120}
              />
            </label>
            <Button disabled={busy}>
              {ref
                ? "Confirm Return"
                : stock
                  ? "Save Adjustment"
                  : pay
                    ? action
                    : sale
                      ? "Complete Sale"
                      : "Save Purchase"}
            </Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
