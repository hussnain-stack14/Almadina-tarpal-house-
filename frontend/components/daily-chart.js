"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

export default function DailyChart({ daily, currency }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={daily}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="_id"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12 }}
          minTickGap={20}
        />
        <YAxis
          width={48}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12 }}
          tickFormatter={(v) =>
            new Intl.NumberFormat("en", { notation: "compact" }).format(v)
          }
        />
        <Tooltip formatter={(v) => currency(Math.round(v * 100))} />
        <Legend />
        <Bar
          isAnimationActive={false}
          maxBarSize={42}
          dataKey="Sales"
          fill="var(--blue)"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          isAnimationActive={false}
          maxBarSize={42}
          dataKey="Purchases"
          fill="#c78c25"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
