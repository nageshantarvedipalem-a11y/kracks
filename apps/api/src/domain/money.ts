export function inclusiveTax(amountPaise: number, gstBps: number): number {
  if (amountPaise <= 0 || gstBps <= 0) return 0;
  return Math.round((amountPaise * gstBps) / (10000 + gstBps));
}

export function commissionOn(amountPaise: number, rateBps: number): number {
  if (amountPaise <= 0 || rateBps <= 0) return 0;
  return Math.round((amountPaise * rateBps) / 10000);
}

export function allocatePaise(total: number, weights: number[]): number[] {
  if (total <= 0 || weights.length === 0) return weights.map(() => 0);
  const sum = weights.reduce((acc, value) => acc + value, 0);
  if (sum <= 0) return weights.map(() => 0);
  const shares = weights.map((weight) => Math.floor((total * weight) / sum));
  let leftover = total - shares.reduce((acc, value) => acc + value, 0);
  for (let index = 0; leftover > 0; index += 1, leftover -= 1) {
    shares[index % shares.length] += 1;
  }
  return shares;
}

export function formatInr(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
