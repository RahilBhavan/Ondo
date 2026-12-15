import { issuanceCsv, issuanceView } from '@/lib/issuanceExplorer';

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const value = (key: string) => {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : undefined;
  };
  const view = issuanceView({ asset: value('asset'), weeks: value('weeks'), bridge: value('bridge') });
  return new Response(issuanceCsv(view), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${view.filters.asset.toLowerCase()}-ethereum-${view.filters.weeks}-weeks.csv"`,
    },
  });
}
