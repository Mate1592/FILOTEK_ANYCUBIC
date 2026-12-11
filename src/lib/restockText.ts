import type { ProductInventoryGroup } from './replenishment';
import { fmtDate } from './roll';
import { message } from '../shared/messages';

export function getExplanatoryTimelineText(group: ProductInventoryGroup): string {
  if (group.status === 'on_the_way') {
    return message('ReplenishmentView_order_placed_on_estimated_arrival', { v1: fmtDate(group.activeOrder?.orderedAt), v2: fmtDate(group.activeOrder?.expectedArrival) });
  }
  if (group.status === 'insufficient_data') {
    return message('ReplenishmentView_log_at_least_3_prints_or_enter');
  }
  if (!group.depletionDate) return '';

  const depStr = fmtDate(group.depletionDate.toISOString());
  const arrivalDate = new Date(Date.now() + group.deliveryDays * 86400000);
  const arrStr = fmtDate(arrivalDate.toISOString());

  if (group.status === 'order_now') {
    return message('ReplenishmentView_order_deadline_missed_runs_out_on_if', { v1: depStr, v2: arrStr, v3: group.deliveryDays });
  }
  if (group.daysUntilDeadline === null) return message('ReplenishmentView_log_at_least_3_prints_or_enter');
  if (group.status === 'order_soon') {
    return message('ReplenishmentView_runs_out_on_order_today_for_arrival', { v1: depStr, v2: arrStr, v3: group.daysUntilDeadline });
  }
  return message('ReplenishmentView_runs_out_on_order_today_for_arrival_72', { v1: depStr, v2: arrStr, v3: group.daysUntilDeadline });
}
