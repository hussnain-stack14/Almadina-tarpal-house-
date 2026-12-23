"use client";
import { useBusiness } from "./business";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
const DailyChart = dynamic(() => import("./daily-chart"), {
  loading: () => <p role="status">Loading chart…</p>,
});
import { api } from "./api";
import Image from "next/image";
import {
  Plus,
  ShoppingBag,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  TrendingUp,
  ReceiptText,
  ChartColumn,
  Users,
  Truck,
  Boxes,
  Clock3,
  CalendarDays,
} from "lucide-react";
import { Button } from "./ui/button";

export default function Dashboard({ go }) {
  const { currency, code } = useBusiness();
  const { data, error, refetch } = useQuery({
    queryKey: ["summary"],
    queryFn: () => api("dashboard"),
  });
  if (error)
    return <Button onClick={() => refetch()}>Retry · {error.message}</Button>;
  if (!data) return <p className="animate-pulse">Loading totals…</p>;
  const balance = (k) => {
    const r = data.rows.find((row) => row._id === k);
    return r ? r.debit - r.credit : 0;
  };
  const metrics = {
    "Net sales": [data.revenue, ChartColumn],
    Expenses: [data.expenses, ReceiptText],
    "Net profit": [data.profit, TrendingUp],
    "Customer outstanding": [balance("Receivables"), Users],
    "Supplier outstanding": [-balance("Payables"), Truck],
    "Cash in hand": [balance("Cash"), Wallet],
  };
  return (
    <section className="stack dashboard">
      <div className="overview">
        <Image
          src="/cover.webp"
          alt=""
          fill
          sizes="(max-width:900px) 100vw, 65vw"
          priority
        />
        <div className="business-date">
          <CalendarDays size={15} />
          {new Intl.DateTimeFormat("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          }).format(new Date())}
        </div>
        <h2>Dashboard</h2>
        <div className="bar">
          {[
            ["sales", "New Sale", Plus],
            ["purchases", "New Purchase", ShoppingBag],
            ["collections", "Receive Payment", ArrowDownLeft],
            ["payments", "Pay Supplier", ArrowUpRight],
          ].map(([k, v, Icon], i) => (
            <Button
              key={k}
              variant={i ? "outline" : "primary"}
              onClick={() => go(k, true)}
            >
              <Icon size={17} />
              {v}
            </Button>
          ))}
        </div>
      </div>
      <div className="summary-label">
        <h3>Financial overview</h3>
        <p>All-time totals and current balances · {code}</p>
      </div>
      <div className="balances">
        {Object.entries(metrics).map(([k, [v, Icon]]) => (
          <div className="metric" data-negative={v < 0 || undefined} key={k}>
            <p>
              <Icon size={18} />
              {k}
            </p>
            <strong>{currency(v || 0)}</strong>
          </div>
        ))}
      </div>
      <div className="activity">
        <section className="panel trading">
          <h2>Sales and purchases</h2>
          <div className="valuation">
            <div>
              Stock value<strong>{currency(balance("Inventory"))}</strong>
            </div>
            <div>
              Gross profit<strong>{currency(data.gross)}</strong>
            </div>
          </div>
          {data.daily.length === 1 ? (
            <>
              <p>{data.daily[0]._id}</p>
              <dl className="day-values">
                {["Sales", "Purchases"].map((k) => (
                  <div key={k} className="spread">
                    <dt>{k}</dt>
                    <dd className="font-semibold tabular-nums">
                      {currency(Math.round(data.daily[0][k] * 100))}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          ) : data.daily.length ? (
            <DailyChart daily={data.daily} currency={currency} />
          ) : (
            <p>Post a sale or purchase to see daily totals.</p>
          )}
          {data.daily.length > 1 && (
            <p>Last 14 trading days · Returns deducted on posting date</p>
          )}
        </section>
        <div className="alerts stack">
          <section className="panel stack">
            <h3>
              <Clock3 size={18} />
              Payments to follow up
            </h3>
            {!data.reminders?.length && <p>No outstanding invoices.</p>}
            {data.reminders?.map((r) => (
              <button
                key={r._id}
                className="spread"
                onClick={() =>
                  go(r.type === "sale" ? "collections" : "payments", r.party)
                }
              >
                <span>
                  {r.name} · {r.type === "sale" ? "Collect" : "Pay"}
                </span>
                <strong>{currency(r.remaining)}</strong>
              </button>
            ))}
          </section>
          <section className="panel stack">
            <h3>
              <Boxes size={18} />
              Low stock
            </h3>
            {!data.low?.length && <p>No items below the reorder threshold.</p>}
            {data.low?.map((r) => (
              <button
                className="spread"
                key={r._id}
                onClick={() => go("inventory")}
              >
                {r.sku} · {r.name}
                <strong>
                  {r.available} {r.unit}
                </strong>
              </button>
            ))}
          </section>
        </div>
        <section className="panel stack recent">
          <h2>Recent transactions</h2>
          {!data.recent.length && <p>No transactions yet.</p>}
          {data.recent.map((r) => (
            <div className="flex justify-between gap-3" key={r._id}>
              <div>
                <strong className="capitalize">{r.type}</strong>
                <p>{r.notes}</p>
              </div>
              <span>{currency(r.total ?? r.paid ?? r.cost ?? 0)}</span>
            </div>
          ))}
        </section>
      </div>
    </section>
  );
}
