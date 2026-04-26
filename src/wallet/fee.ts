import { getFeeEstimates } from '../api';

export async function estimateFeeSatPerVb(): Promise<number> {
  try {
    const e = await getFeeEstimates();
    for (const blocks of [3, 6, 20]) {
      const v = e[String(blocks)];
      if (typeof v === 'number' && v > 0) return Math.max(1, Math.ceil(v));
    }
    const fallback = Object.values(e).find((v) => typeof v === 'number' && v > 0);
    if (fallback) return Math.max(1, Math.ceil(fallback));
  } catch {
    // fall through
  }
  return 1;
}
