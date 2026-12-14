const weekdayNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

export function toISODate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function fromISODate(value) {
  if (!value) return new Date();
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function offsetDate(amount) {
  return toISODate(addDays(new Date(), amount));
}

export function startOfWeek(date = new Date()) {
  const day = date.getDay();
  return addDays(date, day === 0 ? -6 : 1 - day);
}

export function startOfNextWeek(date = new Date()) {
  return addDays(startOfWeek(date), 7);
}

export function getWeekDates(date = new Date()) {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, index) => {
    const current = addDays(start, index);
    return {
      date: toISODate(current),
      day: weekdayNames[current.getDay()],
      short: `${current.getMonth() + 1}/${current.getDate()}`,
    };
  });
}

export function formatDateCN(date = new Date()) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${weekdayNames[date.getDay()]}`;
}

export function formatShortDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function formatShortDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function dayIndex(dateValue) {
  const index = fromISODate(dateValue).getDay();
  return index === 0 ? 6 : index - 1;
}

export function isWithinCurrentWeek(value) {
  const date = fromISODate(value);
  const start = startOfWeek();
  const end = addDays(start, 6);
  const compare = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return compare >= start && compare <= end;
}

export function isWithinWeekOf(value, anchor = new Date()) {
  const reference = typeof anchor === "string" ? fromISODate(anchor) : anchor;
  const start = startOfWeek(reference);
  const end = addDays(start, 6);
  const compare = fromISODate(value);
  return compare >= start && compare <= end;
}

export function getWorkbenchStart(workspace) {
  return workspace?.startDate || toISODate();
}

export function getActiveDate(workspace) {
  const startDate = getWorkbenchStart(workspace);
  return startDate > toISODate() ? startDate : toISODate();
}

export function isBeforeWorkbenchStart(workspace) {
  return getWorkbenchStart(workspace) > toISODate();
}

export function activeDateObject(workspace) {
  return fromISODate(getActiveDate(workspace));
}

export function activeDayLabel(workspace) {
  return "今日";
}

export function isOnOrAfterWorkbenchStart(value, workspace) {
  return value >= getWorkbenchStart(workspace);
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  return "晚上好";
}
