const relative = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

export function readAge(value: string, now = Date.now()) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '';
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 365 * 86400], ['month', 30 * 86400], ['week', 7 * 86400],
    ['day', 86400], ['hour', 3600], ['minute', 60],
  ];
  const unit = units.find(([, length]) => seconds >= length);
  return unit ? `Read ${relative.format(-Math.floor(seconds / unit[1]), unit[0])}` : 'Read just now';
}
