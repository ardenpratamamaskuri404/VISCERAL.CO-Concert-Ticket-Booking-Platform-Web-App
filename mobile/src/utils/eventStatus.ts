import { Event } from '../types';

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
