import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import type { DayPoint } from "@/lib/bell/logic";

type TipProps = {
  active?: boolean;
  payload?: Array<{ value?: number; payload?: { label?: string } }>;
};

function Tip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  const row = payload[0];
  return (
    <div className="glass rounded-lg px-2 py-1 text-xs text-ink">
      {row?.payload?.label} · {row?.value ?? 0} min
    </div>
  );
}

export default function MinutesChart({ points }: { points: DayPoint[] }) {
  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} barCategoryGap="28%">
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--color-muted)", fontSize: 11 }}
          />
          <Tooltip cursor={{ fill: "var(--color-line)" }} content={<Tip />} />
          <Bar dataKey="minutes" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {points.map((point) => (
              <Cell key={point.key} fill={point.isToday ? "var(--color-bell)" : "var(--color-binding)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
