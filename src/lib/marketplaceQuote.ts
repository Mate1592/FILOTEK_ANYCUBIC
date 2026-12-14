export type MarketplacePlan = 'standard' | 'extra' | 'example';
export type MarketplaceShipping = 'buyer' | 'free';

export const MINIMUM_MARKETPLACE_PRICE = 2_900;
export const FREE_SHIPPING_PRICE = 60_000;

// Tarifas orientativas según los máximos publicados o la simulación de $27,000 del usuario.
export const MARKETPLACE_PLANS = {
  standard: { commission: 0.19, withholdingReserve: 0 },
  extra: { commission: 0.22, withholdingReserve: 0 },
  example: { commission: 5_805 / 27_000, withholdingReserve: 517 / 27_000 },
} satisfies Record<MarketplacePlan, { commission: number; withholdingReserve: number }>;

// Referencia ME2 sin descuentos. Véase la ayuda 40538 de Mercado Libre Colombia
// y cuantogano.com.co/comision-mercado-libre para la tabla de paquetes livianos transcrita.
export const MARKETPLACE_PARCELS = [
  { maxGrams: 300, rates: [2_500, 2_600, 4_100, 8_000] },
  { maxGrams: 500, rates: [2_600, 2_700, 4_200, 8_100] },
  { maxGrams: 1_000, rates: [2_700, 2_800, 4_300, 8_200] },
  { maxGrams: 2_000, rates: [2_800, 2_900, 4_500, 8_500] },
  { maxGrams: 3_000, rates: [2_900, 3_000, 4_600, 8_600] },
  { maxGrams: 4_000, rates: [3_000, 3_200, 4_700, 10_100] },
] as const;

interface MarketplaceCostProfile {
  plan: MarketplacePlan;
  billableGrams: number;
  taxPct: number;
}

function shippingBands(maxGrams: number, shipping: MarketplaceShipping) {
  const parcel = MARKETPLACE_PARCELS.find((row) => maxGrams <= row.maxGrams);
  if (!parcel) return [];
  const [low, mid, high, free] = parcel.rates;
  if (shipping === 'free') return [{ min: MINIMUM_MARKETPLACE_PRICE, max: Infinity, fixed: free, rate: 0 }];
  return [
    { min: MINIMUM_MARKETPLACE_PRICE, max: 2 * low - 1, fixed: 0, rate: 0.5 },
    { min: 2 * low, max: 14_999, fixed: low, rate: 0 },
    { min: 15_000, max: 29_999, fixed: mid, rate: 0 },
    { min: 30_000, max: FREE_SHIPPING_PRICE - 1, fixed: high, rate: 0 },
  ];
}

export function calculateMarketplaceQuote(
  price: number,
  unitProductionCost: number,
  shipping: MarketplaceShipping,
  profile: MarketplaceCostProfile,
) {
  const band = shippingBands(profile.billableGrams, shipping).find(({ min, max }) => price >= min && price <= max);
  if (!band || !Number.isSafeInteger(price)) return null;
  const fees = MARKETPLACE_PLANS[profile.plan];
  const saleFee = price * fees.commission;
  const withholding = price * fees.withholdingReserve;
  const shippingDeduction = band.fixed + price * band.rate;
  const includedTax = price * profile.taxPct / (100 + profile.taxPct);
  const receives = price - saleFee - shippingDeduction - withholding;
  const profit = receives - includedTax - unitProductionCost;
  return { price, saleFee, withholding, shippingDeduction, includedTax, receives, profit };
}

export function suggestMarketplacePrice(
  unitProductionCost: number,
  desiredProfit: number,
  shipping: MarketplaceShipping,
  profile: MarketplaceCostProfile,
) {
  const fees = MARKETPLACE_PLANS[profile.plan];
  const taxRate = profile.taxPct / (100 + profile.taxPct);
  // Calcular cada tramo por separado: un salto en el costo puede reducir el importe recibido.
  for (const { min, max, fixed, rate } of shippingBands(profile.billableGrams, shipping)) {
    const proceedsRate = 1 - fees.commission - fees.withholdingReserve - taxRate - rate;
    if (proceedsRate <= 0) continue;
    const required = Math.max(min, Math.ceil((unitProductionCost + desiredProfit + fixed) / proceedsRate));
    if (required > max || !Number.isSafeInteger(required)) continue;
    const rounded = Math.min(max, Math.ceil(required / 100) * 100);
    const quote = calculateMarketplaceQuote(rounded, unitProductionCost, shipping, profile);
    if (quote && quote.profit >= desiredProfit - 1e-7) return quote;
  }
  return null;
}
