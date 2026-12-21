import { useState } from 'react';
import type { NamedMetric, RevenuePoint } from '../../api/admin';

function formatCompactMoney(value: number): string {
  if (Math.abs(value) >= 1000) {
    return `$${(value / 1000).toFixed(1)}k`;
  }
  return `$${value.toFixed(0)}`;
}

interface TimeSeriesChartProps {
  data: RevenuePoint[];
  metric: 'netRevenue' | 'bookings';
}

export function TimeSeriesChart({ data, metric }: TimeSeriesChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
        No activity recorded in the selected date range.
      </div>
    );
  }

  const values = data.map((d) => (metric === 'netRevenue' ? d.netRevenue : d.bookings));
  const maxVal = Math.max(...values, 1);
  const height = 210;
  const barGap = 4;
  const slotWidth = Math.max(18, Math.floor(640 / Math.max(data.length, 1)));
  const svgWidth = Math.max(640, data.length * slotWidth);
  const barWidth = Math.max(8, slotWidth - barGap);

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono tabular-nums text-foreground">
            <span className="font-sans font-medium">{hovered.label}</span>
            <span>Net ${hovered.netRevenue.toFixed(2)}</span>
            <span>{hovered.bookings} bookings</span>
            <span>{hovered.tickets} tickets</span>
          </div>
        ) : (
          <span>Hover or tap a bar to inspect figures</span>
        )}
        <span className="shrink-0 font-mono tabular-nums">
          Peak {metric === 'netRevenue' ? formatCompactMoney(maxVal) : maxVal}
        </span>
      </div>

      <div className="w-full max-w-full overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${svgWidth} ${height + 28}`}
          className={`h-52 w-full sm:h-56 ${data.length > 7 ? 'min-w-[480px]' : 'min-w-0'}`}
          role="img"
          aria-label={metric === 'netRevenue' ? 'Net revenue chart' : 'Booking count chart'}
        >
          {[0.25, 0.5, 0.75, 1].map((step) => (
            <line
              key={step}
              x1={0}
              x2={svgWidth}
              y1={height - step * (height - 16)}
              y2={height - step * (height - 16)}
              className="stroke-border"
              strokeDasharray="3 4"
            />
          ))}

          {data.map((point, idx) => {
            const val = metric === 'netRevenue' ? point.netRevenue : point.bookings;
            const barHeight = Math.max(val > 0 ? 4 : 1, (val / maxVal) * (height - 20));
            const x = idx * slotWidth + barGap / 2;
            const y = height - barHeight;
            const isHovered = hoveredIdx === idx;
            const showLabel =
              data.length <= 12 || idx === 0 || idx === data.length - 1 || idx % Math.ceil(data.length / 8) === 0;

            return (
              <g
                key={point.bucket}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={0}
                  width={barWidth}
                  height={height}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={3}
                  className={
                    isHovered
                      ? 'fill-primary transition-colors'
                      : metric === 'netRevenue'
                        ? 'fill-primary/80 transition-colors'
                        : 'fill-brand-accent/75 transition-colors'
                  }
                />
                {showLabel && (
                  <text
                    x={x + barWidth / 2}
                    y={height + 16}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[10px]"
                  >
                    {point.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function BreakdownBars({
  items,
  emptyLabel,
}: {
  items: NamedMetric[];
  emptyLabel: string;
}) {
  if (items.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-muted-foreground">{emptyLabel}</p>
    );
  }
  const maxRevenue = Math.max(...items.map((item) => item.revenue), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.max(item.revenue > 0 ? 3 : 0, (item.revenue / maxRevenue) * 100);
        return (
          <div key={item.name} className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
              <span className="min-w-0 truncate font-medium text-foreground">{item.name}</span>
              <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                ${item.revenue.toFixed(2)} · {item.tickets} tix
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
