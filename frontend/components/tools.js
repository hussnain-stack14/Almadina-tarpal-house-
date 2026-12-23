import { useState, useRef, useEffect } from "react";
import { X, Search } from "lucide-react";
import { api } from "./api";
export async function all(path) {
  let rows = [],
    page = 1;
  while (true) {
    const data = await api(path + "?page=" + page++);
    rows.push(...data.rows);
    if (!data.rows.length || rows.length >= data.total) return rows;
  }
}
export const day = (d) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
export const sum = (rows, fn) => rows.reduce((n, r) => n + (fn(r) || 0), 0);
export function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="spread">
        <h3>{title}</h3>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Table({ headers, rows, empty = "No records to display." }) {
  const [index, set] = useState(0),
    page = Math.min(index, Math.max(0, Math.ceil(rows.length / 12) - 1));
  return (
    <div className="sheet">
      {rows.length ? (
        <>
          <div className="overflow-auto">
            <table>
              <thead>
                <tr>
                  {headers.map((h) => (
                    <th scope="col" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * 12, page * 12 + 12).map((row, i) => (
                  <tr key={i}>
                    {row.map((v, j) => (
                      <td key={j} data-label={headers[j]}>
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 12 && (
            <div className="spread p-3">
              <button disabled={!page} onClick={() => set(page - 1)}>
                Previous
              </button>
              {page + 1} / {Math.ceil(rows.length / 12)}
              <button
                disabled={(page + 1) * 12 >= rows.length}
                onClick={() => set(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="p-6">{empty}</p>
      )}
    </div>
  );
}
export function SearchBox({ value, set, placeholder = "Search records" }) {
  return (
    <label className="finder">
      <Search size={17} />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function Badge({ children, ok }) {
  return <span className={ok ? "badge good" : "badge"}>{children}</span>;
}
export function Stats({ values }) {
  return (
    <div className="stats">
      {Object.entries(values).map(([label, value]) => (
        <div key={label} className="metric">
          <p>{label}</p>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

export function refreshRecords(client) {
  return client.invalidateQueries({
    predicate: ({ queryKey: [key] }) =>
      !["me", "system", "cart", "units", "public-settings"].includes(key),
  });
}
