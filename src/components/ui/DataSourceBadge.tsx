import type { DataSource } from '@/lib/types';
import { formatDate } from '@/lib/format';

const LABELS: Record<DataSource, string> = {
  live: 'Live',
  estimated: 'Estimated',
  cached: 'Last good',
};

/** Reads the --badge-* tokens (globals.css) for color and contrast. */
const TONE: Record<DataSource, string> = {
  live: 'text-[color:var(--badge-live-fg)] bg-[var(--badge-live-bg)]',
  estimated: 'text-[color:var(--badge-estimated-fg)] bg-[var(--badge-estimated-bg)]',
  cached: 'text-[color:var(--badge-cached-fg)] bg-[var(--badge-cached-bg)]',
};

interface DataSourceBadgeProps {
  source: DataSource;
  /** Date of the real read behind a cached or mixed value; shown as "Last good, <date>". */
  asOf?: string;
  className?: string;
}

export function DataSourceBadge({ source, asOf, className = '' }: DataSourceBadgeProps) {
  const dated = asOf && source !== 'live' ? `, ${formatDate(asOf)}` : '';
  return (
    <span
      title={source === 'cached' ? 'The live source was unavailable. This is the last good value.' : undefined}
      className={`inline-flex px-1.5 py-0.5 text-xs font-semibold ${TONE[source]} ${className}`}
    >
      {LABELS[source]}
      {dated}
    </span>
  );
}
