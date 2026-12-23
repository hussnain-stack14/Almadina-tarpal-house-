"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { api } from "./api";
import { refreshRecords, day, Dialog, Table } from "./tools";
import { Button } from "./ui/button";
import { toast } from "sonner";
export const methods = ["Cash", "Bank", "JazzCash", "Easypaisa"];
export function useBusiness(staff = true) {
  const { data } = useQuery({
    queryKey: staff ? ["system", "settings"] : ["public-settings"],
    queryFn: () => api(staff ? "settings" : "public/settings"),
    staleTime: 60000,
  });
  const code = data?.currency || "PKR";
  return {
    ...data,
    code,
    currency: (n) =>
      code +
      " " +
      ((n || 0) / 100).toLocaleString("en-PK", { minimumFractionDigits: 2 }),
    accounts: data?.methods?.length ? data.methods : methods,
  };
}
export function BusinessDate() {
  const role = useQueryClient().getQueryData(["me"])?.role;
  const [today] = useState(() => day(Date.now()));
  return ["Super Admin", "Accountant"].includes(role) ? (
    <details>
      <summary>Business date · today by default</summary>
      <label>
        Earlier posting date
        <input type="date" name="date" min="2000-01-01" max={today} />
      </label>
    </details>
  ) : null;
}
export function Downloads({ kind, party, printable = false }) {
  const [from, start] = useState(""),
    [to, end] = useState("");
  const url = (format) =>
    "/api/v1/exports/" + kind + "/" + format + (query.size ? "?" + query : "");
  const query = new URLSearchParams({
    ...(party ? { party } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  });
  if (printable)
    return (
      <a className="btn" href={url("pdf")} download={kind + ".pdf"}>
        Download full statement for printing
      </a>
    );
  return (
    <details className="downloads">
      <summary>Export PDF or Excel</summary>
      <div className="bar">
        {kind !== "inventory" && (
          <>
            <label>
              From
              <input
                type="date"
                value={from}
                max={to}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              Through
              <input
                type="date"
                value={to}
                min={from}
                onChange={(e) => end(e.target.value)}
              />
            </label>
          </>
        )}
        {["pdf", "xlsx"].map((format) => (
          <a
            className="btn"
            key={format}
            href={url(format)}
            download={kind + "." + format}
          >
            {format === "pdf" ? "PDF" : "Excel"}
          </a>
        ))}
      </div>
    </details>
  );
}
export function Processing({ job, close }) {
  const client = useQueryClient(),
    { currency, accounts, code } = useBusiness();
  const [pay, setPay] = useState(false),
    [busy, setBusy] = useState(false),
    key = useRef(null);
  const due = job.charges.reduce(
    (n, x) => n + (x.total || 0) - (x.paid || 0),
    0,
  );
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!data.date) delete data.date;
    if (
      !confirm(
        pay
          ? "Record this payment?"
          : "Record this processing cost and supplier payable?",
      )
    )
      return;
    key.current ??= crypto.randomUUID();
    setBusy(true);
    try {
      const { amount, ...fields } = data;
      await api(pay ? "job-work/payments" : "job-work/charges", {
        ...fields,
        notes: fields.notes || fields.service || "Processing payment",
        reference: job._id,
        key: key.current,
        [pay ? "paid" : "total"]: Math.round(Number(amount) * 100),
      });
      await refreshRecords(client);
      toast.success("Recorded");
      close();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={"Processing · " + job._id.slice(-6)} close={close}>
      <h3>Remaining payable {currency(due)}</h3>
      <Table
        headers={["Date", "Service", "Charge", "Paid"]}
        empty="No processing charges recorded."
        rows={job.charges.map((x) => [
          day(x.createdAt),
          x.service || x.account,
          currency(x.total),
          currency(x.paid),
        ])}
      />
      <form className="stack" onSubmit={submit}>
        <label>
          Activity
          <select
            value={pay ? "pay" : "charge"}
            onChange={(e) => setPay(e.target.value === "pay")}
          >
            <option value="charge">Add charge</option>
            {due > 0 && <option value="pay">Pay processing balance</option>}
          </select>
        </label>
        <label>
          {pay ? "Account" : "Service"}
          <select name={pay ? "account" : "service"}>
            {(pay
              ? accounts
              : ["Processing", "Cutting", "Stitching", "Labor"]
            ).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Amount ({code})
          <input
            name="amount"
            type="number"
            min=".01"
            max={pay ? due / 100 : undefined}
            step=".01"
            required
          />
        </label>
        <label>
          Reference (optional)
          <input name="notes" maxLength={120} />
        </label>
        <BusinessDate />
        <Button disabled={busy}>
          {pay ? "Pay processing balance" : "Save charge"}
        </Button>
      </form>
    </Dialog>
  );
}
