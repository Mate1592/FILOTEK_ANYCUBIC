import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  calculateMarketplaceQuote,
  FREE_SHIPPING_PRICE,
  MARKETPLACE_PARCELS,
  MARKETPLACE_PLANS,
  MINIMUM_MARKETPLACE_PRICE,
  suggestMarketplacePrice,
  type MarketplacePlan,
  type MarketplaceShipping,
} from '../../lib/marketplaceQuote';
import type { PrintQuoteResult } from '../../lib/printCalculator';
import { fmtMoney, fmtNum } from '../../lib/roll';
import { useI18n } from '../../lib/i18n';

export interface MarketplaceOptions {
  price: number | '';
  plan: MarketplacePlan;
  parcelGrams: number | null;
}

interface Props {
  result: PrintQuoteResult;
  desiredProfit: number;
  taxPct: number;
  currency: string;
  value: MarketplaceOptions;
  onChange: (value: MarketplaceOptions) => void;
  profitControls: ReactNode;
}

export function MarketplaceQuote({ result, desiredProfit, taxPct, currency, value, onChange, profitControls }: Props) {
  const { lang, t } = useI18n();
  const money = (amount: number) => fmtMoney(amount, currency, lang);
  const isCop = currency === 'COP' || currency === '$';
  const { unitProductionCost } = result;
  const weight = result.totalMaterialGrams / result.batchUnits;
  const billableGrams = Math.max(value.parcelGrams ?? 300, weight);
  const parcel = MARKETPLACE_PARCELS.find((row) => billableGrams <= row.maxGrams);
  const profile = { billableGrams, plan: value.plan, taxPct };
  const plan = MARKETPLACE_PLANS[value.plan];
  const priceIsValid = value.price === '' || value.price >= MINIMUM_MARKETPLACE_PRICE;
  const scenarios: MarketplaceShipping[] = ['buyer', 'free'];

  return (
    <section aria-labelledby="sales-prices" className="lg:col-span-12 rounded-2xl border border-line bg-surface-1 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="sales-prices" className="font-display font-bold text-text">{t('quoteSalesPrices')}</h2>
          <p className="mt-1 text-xs text-muted">
            {t('marketplaceProductionCost')} <strong className="font-mono text-text">{money(unitProductionCost)}</strong>
          </p>
        </div>
        {isCop && (
          <a href="https://www.mercadolibre.com.co/simulador-de-costos" target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-text hover:underline">
            {t('marketplaceOfficial')} <ExternalLink size={13} />
          </a>
        )}
      </div>

      <div className="grid items-end gap-3 md:grid-cols-3">
        {profitControls}
        {isCop && (
          <label className="block text-xs font-medium text-muted">
            <span className="mb-1 block">{t('marketplaceTryPrice')}</span>
            <input className="field font-mono" type="number" min={MINIMUM_MARKETPLACE_PRICE} step={1}
              value={value.price} placeholder={t('marketplaceAutoPrice')}
              onChange={(event) => {
                const amount = event.currentTarget.valueAsNumber;
                onChange({ ...value, price: Number.isSafeInteger(amount) && amount >= 0 ? amount : '' });
              }} />
          </label>
        )}
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-3">
        <section className="min-w-0 rounded-xl border border-line bg-surface-2 p-4 space-y-2">
          <h3 className="text-sm font-semibold text-text">{t('quoteDirectSale')}</h3>
          <p className="font-mono text-2xl font-bold text-accent-text">{money(result.unitTotalWithTax)}</p>
          <p className={`text-xs ${result.profitAmount < 0 ? 'text-crit-text' : 'text-ok'}`}>
            {t('marketplaceUnitProfit')} <strong className="font-mono">{money(result.profitAmount / result.batchUnits)}</strong>
          </p>
          {result.isPriceOverridden && <p className="text-xs text-muted">{t('quoteTargetPriceToggle')}</p>}
        </section>

        {isCop && scenarios.map((shipping) => {
          const estimate = value.price === ''
            ? suggestMarketplacePrice(unitProductionCost, desiredProfit, shipping, profile)
            : calculateMarketplaceQuote(value.price, unitProductionCost, shipping, profile);
          const unavailable = !parcel ? t('marketplaceHeavyParcel')
            : !priceIsValid ? t('marketplacePriceMinimum', { price: money(MINIMUM_MARKETPLACE_PRICE) })
            : shipping === 'buyer' ? t('marketplaceFreeThreshold', { price: money(FREE_SHIPPING_PRICE) })
            : t('marketplaceTargetUnavailable');
          return (
            <section key={shipping} className="min-w-0 rounded-xl border border-line bg-surface-2 p-4 space-y-2">
              <h3 className="text-sm font-semibold text-text">
                Mercado Libre · {t(shipping === 'buyer' ? 'marketplaceBuyer' : 'marketplaceSeller')}
              </h3>
              {estimate ? (
                <>
                  <p className="font-mono text-2xl font-bold text-accent-text">{money(estimate.price)}</p>
                  <p className={`text-xs ${estimate.profit < 0 ? 'text-crit-text' : 'text-ok'}`}>
                    {t('marketplaceUnitProfit')} <strong className="font-mono">{money(estimate.profit)}</strong>
                  </p>
                  <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-line pt-2 text-xs text-muted">
                    <dt>{t('marketplaceSaleFee')}</dt><dd className="font-mono">{money(estimate.saleFee)}</dd>
                    <dt>{t('marketplaceShippingDeduction')}</dt><dd className="font-mono">{money(estimate.shippingDeduction)}</dd>
                    {estimate.withholding > 0 && (
                      <><dt>{t('marketplaceWithholding')}</dt><dd className="font-mono">{money(estimate.withholding)}</dd></>
                    )}
                    <dt>{t('marketplaceReceives')}</dt><dd className="font-mono font-semibold text-text">{money(estimate.receives)}</dd>
                    {estimate.includedTax > 0 && (
                      <><dt>{t('quoteTaxAmount')}</dt><dd className="font-mono">{money(estimate.includedTax)}</dd></>
                    )}
                  </dl>
                </>
              ) : <p className="text-xs text-muted">{unavailable}</p>}
            </section>
          );
        })}
      </div>

      {isCop ? (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer">
            {t('marketplaceAssumptions', { rate: fmtNum(plan.commission * 100, 1, lang), weight: parcel?.maxGrams ?? billableGrams })}
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label>
              <span className="mb-1 block">{t('marketplacePlan')}</span>
              <select className="field" value={value.plan}
                onChange={(event) => onChange({ ...value, plan: event.currentTarget.value as MarketplacePlan })}>
                <option value="standard">{t('marketplaceStandard')}</option>
                <option value="extra">{t('marketplaceExtra')}</option>
                <option value="example">{t('marketplaceExample')}</option>
              </select>
            </label>
            <label>
              <span className="mb-1 block">{t('marketplaceParcel')}</span>
              <select className="field" value={value.parcelGrams ?? ''}
                onChange={(event) => onChange({ ...value, parcelGrams: event.currentTarget.value ? Number(event.currentTarget.value) : null })}>
                <option value="">{t('marketplaceParcelAuto')}</option>
                {MARKETPLACE_PARCELS.map(({ maxGrams }) => <option key={maxGrams} value={maxGrams}>{maxGrams} g</option>)}
              </select>
            </label>
          </div>
          <p className="mt-2">{t(value.plan === 'example' ? 'marketplaceExampleHelp' : 'marketplaceReference')}</p>
          <p className="mt-2">{t('marketplaceShippingReference')}</p>
        </details>
      ) : <p className="text-xs text-muted">{t('marketplaceCopOnly')}</p>}
    </section>
  );
}
