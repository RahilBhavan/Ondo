import { NextResponse } from 'next/server';
import { operations } from '@/lib/operations';
import { issuanceSummary } from '@/lib/issuance';

// Do not serve a stale route response while a new one regenerates. Source caches remain dated.
export const dynamic = 'force-dynamic';
export async function GET() {
  return NextResponse.json({ ...await operations(), issuance: issuanceSummary() },
    { headers: { 'Cache-Control': 'private, no-store' } });
}
