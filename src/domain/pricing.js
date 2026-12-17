export function calculatePrice(room, draft, services, tariffs) {
  if (!room || !draft || !tariffs) {
    return { rent: 0, discount: 0, extras: 0, total: 0, weekend: false, complete: false };
  }
  const hours = Number(draft.hours);
  const validHours = Number.isInteger(hours) && hours >= tariffs.minHours && hours <= tariffs.maxHours;
  const date = typeof draft.date === 'string' ? draft.date : '';
  const weekend = isWeekend(date);

  const rent = validHours ? room.hourlyRate * hours * (weekend ? tariffs.weekendFactor : 1) : 0;
  const discount = validHours && hours >= tariffs.discountFromHours ? rent * tariffs.discountRate : 0;

  const selected = Array.isArray(draft.serviceIds) ? draft.serviceIds : [];
  const extras = (services || [])
    .filter(s => selected.includes(s.id) && room.services.includes(s.id))
    .reduce((sum, s) => sum + s.price, 0);

  const total = Math.round(rent - discount + extras);
  const complete = Boolean(draft.spaceId && date && validHours);
  return { rent, discount, extras, total, weekend, complete };
}

export function isWeekend(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(dateStr + 'T12:00:00');
  if (Number.isNaN(+d)) return false;
  return [0, 6].includes(d.getDay());
}