export const contractEnd = (startValue, duration) => {
  const start = new Date(startValue);
  const match = String(duration || '').trim().toLowerCase().match(/^(\d+)\s*([dwmy])$/);
  if (Number.isNaN(start.getTime()) || !match) return null;

  const amount = Number(match[1]);
  if (amount <= 0) return null;

  const end = new Date(start);
  if (match[2] === 'd') end.setUTCDate(end.getUTCDate() + amount);
  if (match[2] === 'w') end.setUTCDate(end.getUTCDate() + amount * 7);
  if (match[2] === 'm') end.setUTCMonth(end.getUTCMonth() + amount);
  if (match[2] === 'y') end.setUTCFullYear(end.getUTCFullYear() + amount);
  return end;
};
