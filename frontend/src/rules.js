export const bookState = (event, now = new Date()) =>
  new Date(event.startsAt) <= now ? 'started' : event.seats < 1 ? 'sold out' : 'open';
export const canCancel = (booking, now = new Date()) =>
  booking.status === 'confirmed' && new Date(booking.startsAt) > now;
export const toQuery = (filters) =>
  '?' + new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
