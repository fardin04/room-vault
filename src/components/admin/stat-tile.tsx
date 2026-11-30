/** Label, figure, optional change with its reference. Nothing else (DESIGN.md stat tile). */
export function StatTile({ label, value, change }: { label: string; value: number | string; change?: string }) {
  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-card border border-hairline bg-surface p-5">
      <p className="text-[13px] text-fg-2">{label}</p>
      <p className="font-mono text-[28px] font-medium leading-7 tabular">{value}</p>
      {change ? <p className="text-xs text-fg-3">{change}</p> : null}
    </div>
  );
}
