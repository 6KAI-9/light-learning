// A readable time for the teacher's class view, such as "22 Nov, 6:20 pm". It reads the date and clock time as written in the
// timestamp, in the timestamp's own offset (IST for this app), so the result never depends on the phone's zone and reads no
// system clock. A value that is not an ISO timestamp is returned as it came.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISO = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/;

export function formatWhen(timestamp: string): string {
  const found = ISO.exec(timestamp);
  if (!found) return timestamp;
  const [, , month, day, hour, minute] = found;
  const name = MONTHS[Number(month) - 1];
  if (!name) return timestamp;
  const h = Number(hour);
  if (h > 23 || Number(minute) > 59) return timestamp;
  return `${Number(day)} ${name}, ${h % 12 === 0 ? 12 : h % 12}:${minute} ${h < 12 ? 'am' : 'pm'}`;
}
