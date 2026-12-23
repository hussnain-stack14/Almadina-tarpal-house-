import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Receipt,
  ShoppingBag,
  Users,
  Truck,
  Boxes,
  Tags,
  Warehouse,
  ArrowLeftRight,
  Wallet,
  HandCoins,
  BookOpen,
  ChartColumn,
  Settings,
  Globe,
  ClipboardList,
  FileText,
  PanelLeft,
  Menu,
  ChevronDown,
  LogOut,
  UserRound,
  Coins,
} from "lucide-react";
import { Brand } from "./site";
import Link from "next/link";
import { api } from "./api";
import { toast } from "sonner";
import Dashboard from "./dashboard";
import Transactions from "./transactions";
import Finance from "./finance";
import Work from "./work";
import System from "./system";
import { Orders } from "./store";
const groups = {
  Overview: [["dashboard", "Dashboard", LayoutDashboard]],
  Business: [
    ["sales", "Sales", Receipt],
    ["purchases", "Purchases", ShoppingBag],
    ["customers", "Customers", Users],
    ["suppliers", "Suppliers", Truck],
  ],
  Inventory: [
    ["products", "Products", Boxes],
    ["categories", "Categories", Tags],
    ["inventory", "Stock Management", Warehouse],
    ["jobs", "Material Sent & Received", ArrowLeftRight],
  ],
  Finance: [
    ["collections", "Cash Received", Wallet],
    ["payments", "Payments Made", HandCoins],
    ["cashbook", "Cashbook", BookOpen],
    ["expenses", "Expenses", Coins],
    ["reports", "Reports", ChartColumn],
  ],
  "Online business": [
    ["orders", "Orders", ClipboardList],
    ["quotations", "Quotations", FileText],
    ["website", "Website Management", Globe],
  ],
  System: [["settings", "Settings", Settings]],
};
export default function Shell({ Records }) {
  const client = useQueryClient(),
    user = client.getQueryData(["me"]),
    role = user.role;
  const allowed = {
    Salesperson: [
      "sales",
      "customers",
      "products",
      "categories",
      "inventory",
      "collections",
      "orders",
      "quotations",
    ],
    Accountant: [
      "jobs",
      "dashboard",
      "sales",
      "purchases",
      "customers",
      "suppliers",
      "products",
      "categories",
      "inventory",
      "collections",
      "payments",
      "cashbook",
      "expenses",
      "reports",
    ],
    "Inventory Manager": ["products", "categories", "inventory", "jobs"],
    Manager: Object.values(groups)
      .flat()
      .map((r) => r[0])
      .filter((k) => !["settings", "website"].includes(k)),
  };
  const can = (k) => role === "Super Admin" || allowed[role]?.includes(k);
  const [[mode, initial], route] = useState([
    can("dashboard") ? "dashboard" : can("sales") ? "sales" : "products",
  ]);
  const [small, collapse] = useState(false),
    [open, drawer] = useState(false);
  function go(k, arg) {
    route([k, arg]);
    drawer(false);
  }
  const section = Object.keys(groups).find((g) =>
    groups[g].some((r) => r[0] === mode),
  );
  const title = groups[section].find((r) => r[0] === mode)[1];
  const props = { mode, go, initial, role };
  return (
    <div
      className={"office " + (small ? "mini " : "") + (open ? "shown" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") drawer(false);
      }}
    >
      {open && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => drawer(false)}
        />
      )}
      <aside id="business-menu">
        <Brand />
        <nav>
          {Object.entries(groups).map(
            ([g, list]) =>
              list.some(([k]) => can(k)) && (
                <section key={g}>
                  <small>{g}</small>
                  {list.map(
                    ([k, label, Icon]) =>
                      can(k) && (
                        <button
                          key={k}
                          aria-label={label}
                          title={label}
                          aria-current={mode === k ? "page" : undefined}
                          onClick={() => go(k)}
                        >
                          <Icon size={18} />
                          <span>{label}</span>
                        </button>
                      ),
                  )}
                </section>
              ),
          )}
        </nav>
        <Link href="/account">
          <UserRound size={20} />
          <span>{role}</span>
        </Link>
      </aside>
      <div className="min-w-0">
        <header>
          <button
            aria-label="Toggle sidebar"
            aria-controls="business-menu"
            aria-expanded={!small}
            className="desktop"
            onClick={() => collapse(!small)}
          >
            <PanelLeft size={20} />
          </button>
          <button
            className="mobile"
            aria-label="Open menu"
            aria-controls="business-menu"
            aria-expanded={open}
            onClick={() => drawer(true)}
          >
            <Menu />
          </button>
          <span className="desktop">{section} / </span>
          <strong>{title}</strong>
          <details className="profile">
            <summary aria-label="Account menu">
              <UserRound size={18} />
              <ChevronDown size={15} />
            </summary>
            <div>
              <p>{user.email}</p>
              <Link href="/account">My Account</Link>
              <button
                onClick={async () => {
                  try {
                    await api("auth/logout", {});
                    client.clear();
                    window.location.replace(
                      new URL("/", window.location.origin),
                    );
                  } catch (e) {
                    toast.error(e.message);
                  }
                }}
              >
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </details>
        </header>
        <main key={mode}>
          {mode !== "dashboard" && (
            <div className="spread">
              <h2>{title}</h2>
              {can("sales") && mode !== "sales" && (
                <button className="quick" onClick={() => go("sales", true)}>
                  + New Sale
                </button>
              )}
            </div>
          )}
          {mode === "dashboard" ? (
            <Dashboard go={go} />
          ) : ["products", "customers", "suppliers", "categories"].includes(
              mode,
            ) ? (
            <Records resource={mode} go={go} />
          ) : [
              "sales",
              "purchases",
              "payments",
              "collections",
              "inventory",
            ].includes(mode) ? (
            <Transactions {...props} Records={Records} />
          ) : ["reports", "expenses", "cashbook"].includes(mode) ? (
            <Finance {...props} />
          ) : mode === "orders" ? (
            <Orders admin />
          ) : ["jobs", "quotations"].includes(mode) ? (
            <Work role={role} go={go} jobs={mode === "jobs"} />
          ) : mode === "website" ? (
            <System mode="settings" />
          ) : (
            <Preferences Records={Records} />
          )}
        </main>
      </div>
    </div>
  );
}
function Preferences({ Records }) {
  const [tab, set] = useState("settings");
  return (
    <>
      <div className="bar">
        {Object.entries({
          settings: "Website Settings",
          warehouses: "Warehouses",
          users: "Users & Permissions",
          "audit-logs": "Audit Logs",
        }).map(([k, v]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => set(k)}>
            {v}
          </button>
        ))}
        <Link href="/account">My Account</Link>
      </div>
      {tab === "warehouses" ? (
        <Records resource={tab} />
      ) : (
        <System key={tab} mode={tab} />
      )}
    </>
  );
}
