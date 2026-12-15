'use client';

import { useId, useRef, useState } from 'react';
import { formatUsd, formatUsdCompact } from '@/lib/format';
import { formatWeek } from '@/lib/flowStats';
import styles from './issuance-explorer.module.css';

interface PlotRow {
  week: string;
  mint: number;
  redeem: number;
  net: number;
}

export function WeeklyIssuancePlot({ asset, rows, partialWeek }: {
  asset: string;
  rows: PlotRow[];
  partialWeek: string;
}) {
  const rangeId = useId();
  const plot = useRef<HTMLDivElement>(null);
  const longSeries = rows.length > 52;
  const [index, setIndex] = useState(longSeries ? 0 : rows.length - 1);
  const selected = rows[index];
  const dateLabel = (week: string) => `Week of ${formatWeek(week)}${week === partialWeek ? ' (partial)' : ''}`;
  const weekLabel = dateLabel(selected.week);
  const values = [
    ['Mints', formatUsd(selected.mint)],
    ['Redemptions', formatUsd(selected.redeem)],
    ['Net', formatUsd(selected.net)],
  ];
  const max = Math.max(1, ...rows.map((row) => Math.max(row.mint, row.redeem)));
  const unit = 10 ** Math.floor(Math.log10(max));
  const ceiling = Math.ceil(max / unit) * unit;
  const intervals = longSeries ? Math.floor(rows.length / 18) : 2;
  const ticks = [...new Set(Array.from({ length: intervals + 1 }, (_, i) => Math.round(i * (rows.length - 1) / intervals)))];

  function selectWeek(next: number) {
    setIndex(next);
    const viewport = plot.current;
    if (!viewport) return;
    const barWidth = viewport.scrollWidth / rows.length;
    const left = next * barWidth;
    if (left < viewport.scrollLeft || left + barWidth > viewport.scrollLeft + viewport.clientWidth) {
      viewport.scrollLeft = left - (viewport.clientWidth - barWidth) / 2;
    }
  }

  return (
    <div className={styles.chartDetail}>
      <p className="sr-only">
        Weekly mints are above zero and redemptions are below. The chart covers weeks starting
        {' '}{formatWeek(rows[0].week)} through {formatWeek(rows[rows.length - 1].week)}.
      </p>
      <div className={styles.chart}>
        <div className={styles.scale} aria-hidden="true">
          <span>{formatUsdCompact(ceiling)}</span>
          <span>$0</span>
          <span>{formatUsdCompact(-ceiling)}</span>
        </div>
        <div ref={plot} className={styles.plot} role="region" aria-label={`${asset} weekly chart`} tabIndex={longSeries ? 0 : undefined}>
          <div style={{ minWidth: longSeries ? `${rows.length * 8}px` : undefined }} aria-hidden="true">
            <div className={styles.bars}>
              {rows.map((row, i) => (
                <div key={row.week} className={styles.week} data-selected={index === i ? '' : undefined}
                  title={`${dateLabel(row.week)} · Mints ${formatUsd(row.mint)} · Redemptions ${formatUsd(row.redeem)} · Net ${formatUsd(row.net)}`}>
                  <div style={{ height: `${(row.mint / ceiling) * 100}%` }} />
                  <div style={{ height: `${(row.redeem / ceiling) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className={styles.dates}>
              {ticks.map((tick, i) => (
                <span key={tick} className={!longSeries && ticks.length > 2 && i === 1 ? 'hidden sm:inline' : undefined}>
                  {formatWeek(rows[tick].week)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className={styles.weekInspector}>
        {rows.length > 1 && (
          <div className={styles.weekControl}>
            <label htmlFor={rangeId}>Inspect a week</label>
            <input
              id={rangeId}
              type="range"
              min={0}
              max={rows.length - 1}
              value={index}
              aria-valuetext={`${weekLabel}. ${values.map(([label, value]) => `${label} ${value}`).join(', ')}.`}
              onChange={(event) => selectWeek(event.currentTarget.valueAsNumber)}
            />
          </div>
        )}
        <p className={styles.inspectedDate}><time dateTime={selected.week}>{weekLabel}</time></p>
        <dl className={styles.inspectedValues} aria-label={`${asset} flows for selected week`}>
          {values.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
