'use client';

import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { WeeklyFlow } from '@/lib/types';
import { formatUsdCompact } from '@/lib/format';
import { formatWeek, formatWeekShort, isCompleteWeek } from '@/lib/flowStats';

interface ChartRow extends WeeklyFlow {
  /** Redeem volume as a negative value, mirrored below the zero baseline */
  redeemNegUsd: number;
}

const TICK = {
  fill: 'var(--mute)',
  fontSize: 14,
  fontFamily: 'inherit',
};

const LEGEND = [
  { label: 'Mint (+)', swatch: 'h-3 w-3 bg-[var(--citrus)] border border-[var(--ink)]' },
  { label: 'Redeem (−)', swatch: 'h-3 w-3 bg-[var(--series-redeem)]' },
  { label: 'Net flow', swatch: 'h-0.5 w-4 bg-[var(--ink)]' },
];

/** Vertical crosshair; handles both the band (x/width) and line (points) cursor shapes. */
function Crosshair(props: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  points?: Array<{ x: number; y: number }>;
}) {
  const { x, y, width, height, points } = props;
  let cx: number | undefined;
  let top: number | undefined;
  let bottom: number | undefined;
  if (points && points.length >= 2) {
    cx = points[0].x;
    top = Math.min(points[0].y, points[1].y);
    bottom = Math.max(points[0].y, points[1].y);
  } else if (x !== undefined && width !== undefined && y !== undefined && height !== undefined) {
    cx = x + width / 2;
    top = y;
    bottom = y + height;
  }
  if (cx === undefined || top === undefined || bottom === undefined) return null;
  return <line x1={cx} x2={cx} y1={top} y2={bottom} stroke="var(--mute)" strokeWidth={1} />;
}

function FlowTooltip({
  active,
  payload,
  asOf,
  prefix,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
  asOf: string;
  prefix: string;
}) {
  const row = payload?.[0]?.payload as ChartRow | undefined;
  if (!active || !row) return null;
  const lines: Array<[string, string]> = [
    ['Mint', `${prefix}${formatUsdCompact(row.mintVolumeUsd)}`],
    ['Redeem', `${prefix}${formatUsdCompact(row.redeemVolumeUsd)}`],
    ['Net', `${prefix}${formatUsdCompact(row.netFlowUsd)}`],
    ['Wallets', `${prefix}${row.uniqueWallets}`],
  ];
  return (
    <div className="min-w-[180px] border border-[color:var(--hairline)] bg-[var(--canvas)] px-3 py-2 text-sm">
      <p className="mb-1.5 font-medium text-[color:var(--ink)]">
        Week of {formatWeek(row.week)}
        {!isCompleteWeek(row.week, asOf) && <span className="font-normal text-[color:var(--mute)]"> (partial)</span>}
      </p>
      {lines.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6">
          <span className="text-[color:var(--body)]">{label}</span>
          <span className="font-semibold tabular-nums text-[color:var(--ink)]">{value}</span>
        </div>
      ))}
    </div>
  );
}

interface FlowChartsProps {
  token: WeeklyFlow['token'];
  data: WeeklyFlow[];
  limits: { mint: number; redeem: number; wallets: number };
  asOf: string;
  /** '~' when the data is a last good value, else '' */
  prefix: string;
}

export function FlowCharts({ token, data, asOf, prefix, limits }: FlowChartsProps) {
  const rows = useMemo<ChartRow[]>(
    () => data.map((d) => ({ ...d, redeemNegUsd: -d.redeemVolumeUsd })),
    [data]
  );
  const syncId = `flows-${token}`;
  const finalWeek = rows.at(-1)?.week;
  const partialMarker = finalWeek && !isCompleteWeek(finalWeek, asOf) ? (
    <ReferenceLine
      x={finalWeek}
      stroke="var(--ink)"
      strokeWidth={2}
      strokeDasharray="5 4"
      pointerEvents="none"
      zIndex={600}
    />
  ) : null;
  const tooltip = (
    <Tooltip
      cursor={<Crosshair />}
      content={(p) => <FlowTooltip active={p.active} payload={p.payload} asOf={asOf} prefix={prefix} />}
      isAnimationActive={false}
    />
  );

  return (
    <div className="space-y-6">
      <div>
        <ul className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[color:var(--body)]">
          {LEGEND.map((l) => (
            <li key={l.label} className="flex items-center gap-1.5">
              <span aria-hidden className={l.swatch} />
              {l.label}
            </li>
          ))}
          {partialMarker && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="h-4 border-l-2 border-dashed border-[var(--ink)]" />
              Partial week
            </li>
          )}
        </ul>
        <div
          role="group"
          aria-label={`${token} weekly mint volume above zero, redeem volume below zero, net flow line`}
        >
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart
              data={rows}
              syncId={syncId}
              stackOffset="sign"
              barCategoryGap="20%"
              margin={{ top: 10, right: 4, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--hairline)" />
              <XAxis
                dataKey="week"
                tickFormatter={rows.length > 52 ? (week: string) => week.slice(0, 7) : formatWeekShort}
                tick={TICK}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={[-limits.redeem, limits.mint]}
                tickFormatter={(v: number) => formatUsdCompact(v)}
                tick={TICK}
                tickLine={false}
                axisLine={false}
                width={64}
              />
              <ReferenceLine y={0} stroke="var(--mute)" strokeWidth={1} />
              {partialMarker}
              {tooltip}
              <Bar
                dataKey="mintVolumeUsd"
                name="Mint"
                stackId="flow"
                fill="var(--citrus)"
                stroke="var(--series-mint)"
                strokeWidth={1}
                maxBarSize={32}
                isAnimationActive={false}
              />
              <Bar
                dataKey="redeemNegUsd"
                name="Redeem"
                stackId="flow"
                fill="var(--series-redeem)"
                maxBarSize={32}
                isAnimationActive={false}
              />
              <Line
                dataKey="netFlowUsd"
                name="Net flow"
                type="linear"
                stroke="var(--ink)"
                strokeWidth={2.5}
                dot={rows.length <= 12 ? { r: 3, fill: 'var(--ink)' } : false}
                activeDot={{ r: 3, fill: 'var(--ink)', stroke: 'var(--canvas)' }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-[color:var(--ink)]">Distinct wallets per week</p>
        <div role="group" aria-label={`${token} unique wallets per week`}>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart
              data={rows}
              syncId={syncId}
              barCategoryGap="20%"
              margin={{ top: 10, right: 4, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--hairline)" />
              <XAxis dataKey="week" hide />
              <YAxis
                tick={TICK}
                tickLine={false}
                axisLine={false}
                width={64}
                domain={[0, limits.wallets]}
                allowDecimals={false}
                tickCount={3}
              />
              {partialMarker}
              {tooltip}
              <Bar
                dataKey="uniqueWallets"
                name="Unique wallets"
                fill="var(--series-wallets)"
                maxBarSize={32}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
