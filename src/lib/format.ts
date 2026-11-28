export const number = (value: number) => value.toLocaleString("en-IN");

export const percent = (rate: number | null) =>
  rate === null ? "No data" : `${(rate * 100).toFixed(2)}%`;

const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function monthLabel(month: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? monthFormat.format(new Date(`${month}-01T00:00:00Z`)) : month;
}

export function dateLabel(date: string) {
  return dateFormat.format(new Date(`${date}T00:00:00Z`));
}
