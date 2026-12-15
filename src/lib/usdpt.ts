import { formatUnits } from 'viem';
import evidence from '@/data/usdpt-evidence.json';

export function usdptEvidence() {
  const supply = evidence.supply;
  return {
    mint: evidence.mint,
    supply: {
      ...supply,
      tokenAmount: Number(formatUnits(BigInt(supply.amountAtomic), supply.decimals)),
    },
    reports: evidence.reports.map((report) => ({
      ...report,
      differenceDollarsAtPar: report.reserveDollars - report.redeemableTokens,
      coverageRatioAtPar: report.reserveDollars / report.redeemableTokens,
    })),
  };
}
