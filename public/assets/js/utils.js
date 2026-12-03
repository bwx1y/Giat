// ============================================================
// utils.js — Helper umum yang dipakai lintas modul
// ============================================================

function formatDateId(dateStr) {
  const parts = String(dateStr || '').split('-');
  if (parts.length === 3) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parts[2]} ${months[mIdx] || 'Sep'} ${parts[0]}`;
  }
  return dateStr;
}

function parseScheduleDateTime(value, isEndOfDayFallback = false, endOfDayIfMidnight = false) {
  if (!value || typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hasTime = match[4] !== undefined && match[5] !== undefined;

  if (hasTime) {
    const h = Number(match[4]);
    const m = Number(match[5]);
    const s = Number(match[6] || 0);
    if (isEndOfDayFallback && endOfDayIfMidnight && h === 0 && m === 0 && s === 0) {
      return new Date(year, month, day, 23, 59, 59, 999);
    }
    return new Date(year, month, day, h, m, s, 0);
  }

  return isEndOfDayFallback
    ? new Date(year, month, day, 23, 59, 59, 999)
    : new Date(year, month, day, 0, 0, 0, 0);
}

function computeScheduleStatus(startValue, endValue, fallbackStatus = 'Not started', endOfDayIfMidnight = false) {
  const startDate = parseScheduleDateTime(startValue, false, false);
  const endDate = parseScheduleDateTime(endValue || startValue, true, endOfDayIfMidnight);

  if (!startDate && !endDate) {
    const raw = String(fallbackStatus || '').trim().toLowerCase();
    if (raw === 'done' || raw === 'completed' || raw === 'finished') return 'Done';
    if (raw === 'in progress' || raw === 'active') return 'in progress';
    return 'Not started';
  }

  const now = new Date();
  if (startDate && now < startDate) return 'Not started';
  if (endDate && now > endDate) return 'Done';
  return 'in progress';
}

function getScheduleBadgeClass(status, inProgressClass = 'badge-blue', doneClass = 'badge-gray') {
  const raw = String(status || '').trim().toLowerCase();
  if (raw === 'done' || raw === 'completed' || raw === 'finished') return doneClass;
  if (raw === 'in progress' || raw === 'active') return inProgressClass;
  if (raw === 'cancelled') return 'badge-red';
  return 'badge-amber';
}
