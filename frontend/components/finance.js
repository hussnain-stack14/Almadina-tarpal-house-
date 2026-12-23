"use client";
import { useBusiness } from "./business";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "./api";

import { Button } from "./ui/button";
import { BusinessDate, Downloads } from "./business";
import { refreshRecords, Stats, Table, day, sum } from "./tools";
export default function Finance({ mode, go, role }) {
  const { currency, code, accounts } = useBusiness();
  const options = accounts.map((a) => <option key={a}>{a}</option>);
  const [date, setDate] = useState("");
  const { data, error, refetch } = useQuery({
    queryKey: ["reports", mode],
    queryFn: () => api(mode),
  });
  const client = useQueryClient();
  const key = useRef(null);
  const [expense, toggle] = useState(true),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!confirm("Post this entry permanently?")) return;
    key.current ??= crypto.randomUUID();
    const body = Object.fromEntries(new FormData(form));
    if (!body.date) delete body.date;
    body.notes = body.notes?.trim() || body.category || "Account transfer";
    setBusy(true);
    try {
      await api(
        mode === "cashbook"
          ? "opening-cash"
          : expense
            ? "expenses"
            : "transfers",
        {
          ...body,
          key: key.current,
          paid: Math.round(Number(body.paid) * 100),
        },
      );
      key.current = null;
      form.reset();
      await refreshRecords(client);
      toast.success("Posted");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return <Button onClick={() => refetch()}>Retry · {error.message}</Button>;
  if (!data) return <p>Loading balances…</p>;
  const report = mode === "reports" ? data : null,
    cash = mode === "cashbook" ? data : [],
    expenses = mode === "expenses" ? data : [];
  const entries = cash.filter(
    (x) => x.type !== "opening cash" && (!date || day(x.createdAt) === date),
  );
  const delta = (r, k) =>
    sum(
      r.lines.filter((l) => l.account === "Cash"),
      (l) => l[k],
    );
  const incoming = sum(entries, (r) => delta(r, "debit")),
    outgoing = sum(entries, (r) => delta(r, "credit"));
  const opening = sum(
    cash.filter(
      (x) =>
        (date && day(x.createdAt) < date) ||
        (x.type === "opening cash" && (!date || day(x.createdAt) === date)),
    ),
    (r) => delta(r, "debit") - delta(r, "credit"),
  );
  const picker = (
    <label>
      Filter by date
      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
    </label>
  );
  if (mode === "cashbook")
    return (
      <>
        <Downloads kind="cashbook" />
        {role === "Super Admin" &&
          !cash.some((x) => x.type === "opening cash") && (
            <details>
              <summary>Set opening cash</summary>
              <form className="stack panel" onSubmit={submit}>
                <label>
                  Opening amount ({code})
                  <input
                    type="number"
                    name="paid"
                    min=".01"
                    step=".01"
                    required
                  />
                </label>
                <input type="hidden" name="notes" value="Opening cash" />
                <BusinessDate />
                <Button disabled={busy}>Record opening cash</Button>
              </form>
            </details>
          )}
        {picker}
        <Stats
          values={{
            Opening: currency(opening),
            Received: currency(incoming),
            Paid: currency(outgoing),
            Closing: currency(opening + incoming - outgoing),
          }}
        />
        <Table
          headers={["Date", "Type", "Notes", "Received", "Paid"]}
          rows={entries.map((r) => [
            day(r.createdAt),
            r.type,
            r.notes,
            currency(delta(r, "debit")),
            currency(delta(r, "credit")),
          ])}
        />
      </>
    );
  return (
    <>
      {mode === "reports" && (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {["revenue", "gross", "expenses", "profit"].map((k, i) => (
            <div className="panel" key={k}>
              <p>
                {["Net sales", "Gross profit", "Expenses", "Net profit"][i]}
              </p>
              <strong>{currency(report[k])}</strong>
            </div>
          ))}
        </div>
      )}
      {mode === "expenses" && (
        <>
          <form className="panel grid sm:grid-cols-2 gap-3" onSubmit={submit}>
            <label>
              Entry
              <select
                value={expense ? "expense" : "transfer"}
                onChange={(e) => toggle(e.target.value === "expense")}
              >
                <option value="expense">Expense</option>
                <option value="transfer">Transfer</option>
              </select>
            </label>
            <label>
              Pay from<select name="account">{options}</select>
            </label>
            {expense ? (
              <label>
                Category
                <input required name="category" />
              </label>
            ) : (
              <label>
                To<select name="to">{options}</select>
              </label>
            )}
            <label>
              Amount ({code})
              <input required name="paid" type="number" min=".01" step=".01" />
            </label>
            <label>
              Notes (optional)
              <input maxLength={120} name="notes" />
            </label>
            <BusinessDate />
            <Button className="self-end" disabled={busy}>
              {expense ? "Add Expense" : "Transfer Funds"}
            </Button>
          </form>
          <Downloads kind="expenses" />
          {picker}
          <Table
            headers={["Date", "Category", "Account", "Amount", "Notes"]}
            rows={expenses
              .flatMap((r) =>
                r.lines
                  .filter((l) => l.account.startsWith("Expense / "))
                  .map((line) => ({ ...r, line })),
              )
              .filter((r) => !date || day(r.createdAt) === date)
              .map((r) => [
                day(r.createdAt),
                r.line.account.slice(10),
                r.account ||
                  (r.type === "processing" ? "Supplier payable" : "Material"),
                currency((r.line.debit || 0) - (r.line.credit || 0)),
                r.notes,
              ])}
          />
        </>
      )}
      {mode === "reports" && (
        <section className="panel stack">
          <h2>Profit and loss</h2>
          <Downloads kind="profit" />
          <h2>Business reports</h2>
          <div className="bar">
            {[
              ["sales", "Sales"],
              ["purchases", "Purchases"],
              ["customers", "Customer balances"],
              ["suppliers", "Supplier balances"],
              ["inventory", "Stock"],
              ["cashbook", "Cashbook"],
              ["expenses", "Expenses"],
              ["jobs", "Pending material"],
            ].map(([k, title]) => (
              <button key={k} onClick={() => go(k)}>
                {title}
              </button>
            ))}
          </div>
          <h2>Trial balance</h2>
          <div className="flex gap-3">
            <a
              download="trial-balance.pdf"
              href="/api/v1/reports/pdf"
              className="underline"
            >
              Download PDF
            </a>
            <a href="/api/v1/reports/xlsx" className="underline">
              Excel
            </a>
          </div>
          <div className="overflow-auto">
            <table className="w-full text-right whitespace-nowrap">
              <thead>
                <tr>
                  <th className="text-left">Account</th>
                  <th>Debit</th>
                  <th>Credit</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r._id}>
                    <td className="text-left py-2">{r._id}</td>
                    <td>{currency(r.debit)}</td>
                    <td>{currency(r.credit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
