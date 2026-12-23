"use client";
import { useState } from "react";
import { defaultWhatsapp } from "./whatsapp";
import { methods } from "./business";
import { all } from "./tools";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Button } from "./ui/button";
import { toast } from "sonner";
export default function System({ mode }) {
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const { data: locations = [] } = useQuery({
    queryKey: ["warehouse-options"],
    queryFn: () => all("warehouses"),
    enabled: mode === "settings",
  });
  const { data, error, refetch } = useQuery({
    queryKey: ["system", mode],
    queryFn: () => api(mode),
  });
  if (error) return <Button onClick={() => refetch()}>Retry</Button>;
  if (!data) return <p>Loading…</p>;
  async function save(e, id) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (busy) return;
    setBusy(true);
    try {
      if (id) {
        if (!confirm("Change access and revoke existing sessions?")) return;
        await api(
          "users/" + id,
          { role: f.get("role"), active: f.has("active") },
          "PATCH",
        );
      } else
        await api(
          "settings",
          {
            ...Object.fromEntries(
              [
                "business",
                "phone",
                "email",
                "address",
                "prefix",
                "footer",
                "logo",
                "currency",
                "warehouse",
              ].map((k) => [k, f.get(k)]),
            ),
            methods: f.getAll("methods"),
            enabled: f.has("enabled"),
            bank: f.get("bank"),
            delivery: Math.round(Number(f.get("delivery")) * 100),
            whatsapp:
              f.get("whatsapp").trim().replace(/^\+/, "") || defaultWhatsapp,
          },
          "PUT",
        );
      toast.success("Saved");
      await client.invalidateQueries();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (mode === "settings")
    return (
      <form className="panel stack" onSubmit={(e) => save(e)}>
        <details>
          <summary>Business information and logo</summary>
          <div className="grid sm:grid-cols-2 gap-4 py-4">
            <label>
              Business name
              <input
                required
                name="business"
                defaultValue={data.business || "Almadina Tarpal House"}
              />
            </label>
            <label>
              Logo URL (HTTPS)
              <input
                type="url"
                pattern="https://.*"
                name="logo"
                defaultValue={data.logo}
              />
            </label>
            <label>
              Phone
              <input type="tel" name="phone" defaultValue={data.phone} />
            </label>
            <label>
              Email
              <input type="email" name="email" defaultValue={data.email} />
            </label>
            <label>
              Address
              <textarea name="address" defaultValue={data.address} />
            </label>
            <label>
              Currency
              <select name="currency" defaultValue={data.currency || "PKR"}>
                {["PKR", "USD", "AED", "SAR"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <small>Locked after catalog or transaction setup.</small>
            </label>
          </div>
        </details>
        <details>
          <summary>Invoices and stock</summary>
          <div className="stack py-4">
            <label>
              Invoice prefix
              <input
                name="prefix"
                required
                pattern="[A-Za-z0-9\-]{1,15}"
                defaultValue={data.prefix || "INV"}
              />
            </label>
            <label>
              Invoice footer
              <textarea name="footer" defaultValue={data.footer} />
            </label>
            <label>
              Default warehouse
              <select
                key={locations.length}
                name="warehouse"
                defaultValue={data.warehouse || ""}
              >
                <option value="">Choose on each transaction</option>
                {locations
                  .filter((x) => x.active)
                  .map((w) => (
                    <option key={w._id} value={w._id}>
                      {w.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </details>
        <details>
          <summary>Shop payment methods</summary>
          <div className="bar">
            {methods.map((k) => (
              <label key={k}>
                {k}
                <input
                  type="checkbox"
                  name="methods"
                  value={k}
                  defaultChecked={
                    !data.methods?.length || data.methods.includes(k)
                  }
                />
              </label>
            ))}
          </div>
        </details>
        <h2>Online ordering</h2>
        <label>
          Accept orders
          <input name="enabled" type="checkbox" defaultChecked={data.enabled} />
        </label>
        <label>
          Delivery ({data.currency || "PKR"})
          <input
            required
            type="number"
            min="0"
            step=".01"
            name="delivery"
            defaultValue={data.delivery / 100}
          />
        </label>
        <label>
          Public bank instructions (blank disables transfers)
          <textarea name="bank" defaultValue={data.bank} />
        </label>
        <label>
          Business WhatsApp number (include country code)
          <input
            type="tel"
            name="whatsapp"
            pattern="[+]?[1-9][0-9]{7,14}"
            title="Enter 8 to 15 digits with country code"
            defaultValue={"+" + (data.whatsapp || defaultWhatsapp)}
          />
          <small>Leave blank to restore +{defaultWhatsapp}.</small>
        </label>
        <Button disabled={busy}>Save settings</Button>
      </form>
    );
  return (
    <section className="panel stack">
      {data.map((r) =>
        mode === "users" ? (
          <form
            key={r._id}
            onSubmit={(e) => save(e, r._id)}
            className="grid sm:grid-cols-2 gap-3 border-b pb-4"
          >
            <strong>{r.email}</strong>
            {r.role === "Super Admin" ? (
              r.role
            ) : (
              <>
                <label>
                  Role
                  <select name="role" defaultValue={r.role}>
                    {[
                      "Customer",
                      "Manager",
                      "Accountant",
                      "Inventory Manager",
                      "Salesperson",
                    ].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Active
                  <input
                    name="active"
                    type="checkbox"
                    defaultChecked={r.active}
                  />
                </label>
                <Button>Update access</Button>
              </>
            )}
          </form>
        ) : (
          <p key={r._id}>
            {new Date(r.createdAt).toLocaleString("en-GB", {
              timeZone: "Asia/Karachi",
            })}{" "}
            · {r.action} · {r.actor}
          </p>
        ),
      )}
    </section>
  );
}
