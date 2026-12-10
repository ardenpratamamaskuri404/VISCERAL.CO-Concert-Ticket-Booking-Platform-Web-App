import { Event, TicketCategory } from '../types';

export function isEventExpired(event?: Partial<Event> | null): boolean {
  if (!event) return false;
  if (event.isExpired) return true;
  if (!event.eventDate) return false;
  return new Date(event.eventDate).getTime() <= Date.now();
}

export function isEventSalesClosed(event?: Partial<Event> | null): boolean {
  if (!event) return false;
  return Boolean(event.salesClosed || isEventExpired(event));
}

export function isEarlyBirdActive(cat?: Partial<TicketCategory> | null): boolean {
  if (!cat?.earlyBirdPrice || !cat?.earlyBirdStartDate || !cat?.earlyBirdEndDate) return false;
  const now = Date.now();
  return (
    now >= new Date(cat.earlyBirdStartDate).getTime() &&
    now <= new Date(cat.earlyBirdEndDate).getTime()
  );
}

export function getEffectiveCategoryPrice(cat?: Partial<TicketCategory> | null): number {
  if (!cat) return 0;
  return Number(isEarlyBirdActive(cat) ? cat.earlyBirdPrice : cat.price || 0);
}

export function isCategoryStanding(
  cat?: Partial<TicketCategory> | null,
  event?: Partial<Event> | null
): boolean {
  if (!cat) return true;
  const explicitType = (cat as any).seatingType;
  if (explicitType === 'STANDING') return true;
  if (explicitType === 'SEATED') return false;
  if (event && event.isSeated === false) return true;
  const n = (cat.name || '').toLowerCase();
  return (
    n.includes('standing') ||
    n.includes('festival') ||
    n.includes('general') ||
    n.includes('presale') ||
    n.includes('pass') ||
    n.includes('ga') ||
    n.includes('bebas')
  );
}
