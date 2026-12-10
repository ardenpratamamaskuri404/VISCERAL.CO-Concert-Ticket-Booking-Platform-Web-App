/**
 * Formats a date/timestamp as `HH:mm WIB` in Asia/Jakarta timezone.
 * Optionally shifts by `offsetHours` (e.g. `-1` for Open Gate 1 hour before event).
 */
export const formatWibTime = (dateInput, offsetHours = 0) => {
  if (!dateInput) return '-';
  const date = new Date(new Date(dateInput).getTime() + offsetHours * 60 * 60 * 1000);
  if (Number.isNaN(date.getTime())) return '-';
  const formatted = date
    .toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    .replace('.', ':');
  return `${formatted} WIB`;
};

export const isEventExpired = (event) => {
  if (!event) return false;
  if (event.isExpired) return true;
  const dt = event.eventDate || event.event_date;
  if (!dt) return false;
  return new Date(dt).getTime() <= Date.now();
};

export const isEventSalesClosed = (event) => {
  if (!event) return false;
  return Boolean(event.salesClosed || event.sales_closed || isEventExpired(event));
};
