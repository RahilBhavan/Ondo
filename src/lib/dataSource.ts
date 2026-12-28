import type { DataSource, Sourced } from './types';

/** One badge for many rows: live if all live, cached if all cached, else estimated. */
export function combinedSource(rows: Sourced[]): DataSource {
  if (!rows.length) return 'unavailable';
  if (rows.every(r=>r.dataSource===rows[0].dataSource)) return rows[0].dataSource;
  if (rows.some(r=>r.dataSource==='partial'||r.dataSource==='unavailable')) return 'partial';
  return 'estimated';
}

/** Oldest asOf among the cached rows, or undefined when none is cached. */
export function cachedAsOf(rows: Sourced[]): string | undefined {
  return rows
    .filter((r) => r.dataSource === 'cached')
    .reduce<string | undefined>((min, r) => (min === undefined || r.asOf < min ? r.asOf : min), undefined);
}
