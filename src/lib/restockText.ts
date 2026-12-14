import type { TranslationKey, TranslationVars } from '../shared/i18nCatalog';
import type { Language } from '../shared/types';
import type { ProductInventoryGroup } from './replenishment';
import { fmtDate } from './roll';

export function getExplanatoryTimelineText(
  group: ProductInventoryGroup,
  t: (key: TranslationKey, vars?: TranslationVars) => string,
  lang: Language,
): string {
  if (group.status === 'on_the_way') {
    return t('replenishExplainOnTheWay', {
      orderedDate: fmtDate(group.activeOrder?.orderedAt, lang),
      arrivalDate: fmtDate(group.activeOrder?.expectedArrival, lang),
    });
  }
  if (group.status === 'insufficient_data') {
    return t('replenishExplainInsufficient');
  }
  if (!group.depletionDate) return '';

  const depStr = fmtDate(group.depletionDate.toISOString(), lang);
  const arrivalDate = new Date(Date.now() + group.deliveryDays * 86400000);
  const arrStr = fmtDate(arrivalDate.toISOString(), lang);

  if (group.status === 'order_now') {
    return t('replenishExplainOrderNow', {
      depletionDate: depStr,
      arrivalDate: arrStr,
      days: group.deliveryDays,
    });
  }
  const d = group.daysUntilDeadline;
  if (d == null) return t('replenishExplainInsufficient');
  if (group.status === 'order_soon') {
    return t(d === 1 ? 'replenishExplainOrderSoonOne' : 'replenishExplainOrderSoon', {
      depletionDate: depStr,
      arrivalDate: arrStr,
      days: d,
    });
  }
  return t(d === 1 ? 'replenishExplainGoodTimingOne' : 'replenishExplainGoodTiming', {
    depletionDate: depStr,
    arrivalDate: arrStr,
    days: d,
  });
}
