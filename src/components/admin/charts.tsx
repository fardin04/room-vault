"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// Single-series charts: one validated chart colour, no legend (the heading names the series), recessive grid,
// thin marks with rounded data-ends, and a hover tooltip on every mark.

const axis = { stroke: "var(--hairline-strong)", tick: { fill: "var(--text-3)", fontSize: 12, fontFamily: "var(--font-mono)" }, tickLine: false };
const tooltipStyle = {
  contentStyle: { background: "var(--surface)", border: "1px solid var(--hairline-strong)", borderRadius: 8, fontSize: 13, color: "var(--text)" },
  labelStyle: { color: "var(--text-2)", fontFamily: "var(--font-mono)", fontSize: 12 },
  itemStyle: { color: "var(--text)" },
};

export function CountBars({ data, unit, height = 220 }: { data: { label: string; value: number }[]; unit: string; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={`Bar chart: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap={4}>
          <CartesianGrid vertical={false} stroke="var(--hairline)" />
          <XAxis dataKey="label" {...axis} axisLine={false} interval="preserveStartEnd" />
          <YAxis {...axis} axisLine={false} allowDecimals={false} width={40} />
          <Tooltip {...tooltipStyle} cursor={{ fill: "var(--surface-raised)" }} formatter={(v) => [`${v} ${unit}`, ""]} separator="" />
          <Bar dataKey="value" fill="var(--chart)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendLine({ data, unit, height = 240 }: { data: { label: string; value: number }[]; unit: string; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={`Line chart: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke="var(--hairline)" />
          <XAxis dataKey="label" {...axis} axisLine={false} />
          <YAxis {...axis} axisLine={false} allowDecimals={false} width={40} />
          <Tooltip {...tooltipStyle} cursor={{ stroke: "var(--hairline-strong)" }} formatter={(v) => [`${v} ${unit}`, ""]} separator="" />
          <Line type="monotone" dataKey="value" stroke="var(--chart)" strokeWidth={2} dot={{ r: 4, fill: "var(--chart)", stroke: "var(--surface)", strokeWidth: 2 }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
