import React from "react";
import { formatCompactRupiah } from "@/lib/format";
import type { SalesChartPoint } from "@/types/pos";

interface SalesBarChartProps {
  points: SalesChartPoint[];
}

export function SalesBarChart({ points }: SalesBarChartProps) {
  const maxAmount = Math.max(400_000, ...points.map((p) => p.amount));
  // Round ceiling nicely to nearest 100k
  const niceCeiling = Math.ceil(maxAmount / 100_000) * 100_000;
  const ticks = [
    niceCeiling,
    Math.round(niceCeiling * 0.75),
    Math.round(niceCeiling * 0.5),
    Math.round(niceCeiling * 0.25),
    0,
  ];

  const chartHeightPx = 158;

  return (
    <div className="flex w-full flex-col gap-[12px]">
      <p className="text-[12px] text-[#768192]">Penjualan (rupiah)</p>
      <div className="flex h-[216px] w-full items-start gap-[14px]">
        {/* Y-Axis Scale */}
        <div className="relative h-[216px] w-[56px] shrink-0 text-[11px] text-[#768192]">
          {ticks.map((tick, idx) => {
            const topPx = 24.3 + idx * 39.5;
            return (
              <p key={tick} className="absolute left-0" style={{ top: `${topPx}px` }}>
                {formatCompactRupiah(tick)}
              </p>
            );
          })}
        </div>

        {/* Bars & Guide lines */}
        <div className="relative flex h-[216px] flex-1 items-start gap-[16px] sm:gap-[24px]">
          {[32, 71.5, 111, 150.5, 190].map((top) => (
            <div
              key={top}
              className="pointer-events-none absolute left-0 right-0 h-px bg-[#e7ebf1]"
              style={{ top: `${top}px` }}
            />
          ))}

          {points.map((pt) => {
            const ratio = niceCeiling > 0 ? pt.amount / niceCeiling : 0;
            const barHeight = Math.max(pt.amount > 0 ? 8 : 2, Math.round(ratio * chartHeightPx));

            return (
              <div
                key={pt.label}
                className="relative z-10 flex h-[216px] flex-1 flex-col items-center justify-end gap-[8px]"
              >
                <div className="flex h-[190px] w-full flex-col items-center justify-end gap-[6px]">
                  <p className="whitespace-nowrap text-[11px] text-[#536174]">
                    {formatCompactRupiah(pt.amount)}
                  </p>
                  <div
                    className={`w-[36px] sm:w-[44px] rounded-t-[6px] transition-all duration-300 ${
                      pt.isPeak ? "bg-[var(--app-primary)]" : "bg-[#afc8ff]"
                    }`}
                    style={{ height: `${barHeight}px` }}
                    title={`${pt.label}: ${formatCompactRupiah(pt.amount)}`}
                  />
                </div>
                <p className="whitespace-nowrap text-[11px] text-[#768192]">
                  {pt.label}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
