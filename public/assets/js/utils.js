// ============================================================
// utils.js — Helper umum yang dipakai lintas modul
// ============================================================

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveEventId(obj) {
  return obj ? (obj.id ?? obj.event_id ?? null) : null;
}

function resolveMeetingId(obj) {
  return obj ? (obj.id ?? obj.meeting_id ?? null) : null;
}

function resolveUserId(obj) {
  return obj ? (obj.id ?? obj.user_id ?? null) : null;
}

function buildPaginationUrl(targetPage, extraParams = {}) {
  const url = new URL(window.location.href);
  url.searchParams.set('page', String(targetPage));
  Object.entries(extraParams || {}).forEach(([key, val]) => {
    if (val === undefined || val === null || val === '') {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, String(val));
    }
  });
  return url.pathname + url.search + url.hash;
}

function renderPagination(containerId, meta, extraParams = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const page = Math.max(1, Number(meta?.page) || 1);
  const size = Math.max(1, Number(meta?.size) || 10);
  const total = Math.max(0, Number(meta?.total) || 0);
  const totalPages = Math.max(1, Number(meta?.totalPages) || Math.ceil(total / size) || 1);

  if (total === 0) {
    container.innerHTML = '';
    return;
  }

  const startItem = (page - 1) * size + 1;
  const endItem = Math.min(total, page * size);

  const pages = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('...');
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (page < totalPages - 2) pages.push('...');
    pages.push(totalPages);
  }

  const prevHtml = page > 1
    ? `<a class="page-btn" href="${escapeHtml(buildPaginationUrl(page - 1, extraParams))}" aria-label="Halaman sebelumnya"><i class="fa-solid fa-chevron-left"></i></a>`
    : `<span class="page-btn disabled" aria-disabled="true"><i class="fa-solid fa-chevron-left"></i></span>`;

  const nextHtml = page < totalPages
    ? `<a class="page-btn" href="${escapeHtml(buildPaginationUrl(page + 1, extraParams))}" aria-label="Halaman berikutnya"><i class="fa-solid fa-chevron-right"></i></a>`
    : `<span class="page-btn disabled" aria-disabled="true"><i class="fa-solid fa-chevron-right"></i></span>`;

  const pageButtonsHtml = pages.map(p => {
    if (p === '...') {
      return '<span class="page-ellipsis">…</span>';
    }
    if (p === page) {
      return `<span class="page-btn active" aria-current="page">${p}</span>`;
    }
    return `<a class="page-btn" href="${escapeHtml(buildPaginationUrl(p, extraParams))}">${p}</a>`;
  }).join('');

  container.innerHTML = `
    <div class="pagination-bar">
      <div class="pagination-info">
        Menampilkan <strong>${startItem}–${endItem}</strong> dari <strong>${total}</strong> data
      </div>
      ${totalPages > 1 ? `
        <div class="pagination-controls" role="navigation" aria-label="Navigasi halaman">
          ${prevHtml}
          ${pageButtonsHtml}
          ${nextHtml}
        </div>
      ` : ''}
    </div>
  `;
}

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

function _calendarDayDiff(fromDate, toDate) {
  const a = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const b = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function rankScheduleCloseness(rawStart, rawEnd, fallbackStatus = 'Not started', endOfDayIfMidnight = true, now = new Date()) {
  const startDt = parseScheduleDateTime(rawStart, false, false);
  const endDt = parseScheduleDateTime(rawEnd || rawStart, true, endOfDayIfMidnight);
  const status = computeScheduleStatus(rawStart, rawEnd, fallbackStatus, endOfDayIfMidnight);

  if (!startDt && !endDt) {
    return {
      tier: 3,
      distanceMs: Number.MAX_SAFE_INTEGER,
      secondaryMs: Number.MAX_SAFE_INTEGER,
      status,
      relativeLabel: 'Jadwal Belum Diatur',
      startDt: null,
      endDt: null,
    };
  }

  if (status === 'in progress') {
    const distStart = startDt ? Math.abs(now.getTime() - startDt.getTime()) : 0;
    const distEnd = endDt ? Math.abs(endDt.getTime() - now.getTime()) : 0;
    const endDays = endDt ? _calendarDayDiff(now, endDt) : null;
    let relativeLabel = 'Sedang Berlangsung';
    if (endDays === 0) relativeLabel = 'Sedang Berlangsung · Berakhir Hari Ini';
    else if (endDays === 1) relativeLabel = 'Sedang Berlangsung · Berakhir Besok';

    return {
      tier: 0,
      distanceMs: Math.min(distStart, distEnd),
      secondaryMs: endDt ? endDt.getTime() : 0,
      status,
      relativeLabel,
      startDt,
      endDt,
    };
  }

  if (status === 'Not started') {
    const targetStart = startDt || endDt;
    const diffMs = Math.max(0, targetStart.getTime() - now.getTime());
    const startDays = _calendarDayDiff(now, targetStart);
    let relativeLabel = 'Akan Datang';
    if (startDays <= 0) relativeLabel = 'Dimulai Hari Ini';
    else if (startDays === 1) relativeLabel = 'Dimulai Besok';
    else relativeLabel = `Dimulai dalam ${startDays} Hari`;

    return {
      tier: 1,
      distanceMs: diffMs,
      secondaryMs: endDt ? endDt.getTime() : targetStart.getTime(),
      status,
      relativeLabel,
      startDt,
      endDt,
    };
  }

  const targetEnd = endDt || startDt;
  const elapsedMs = Math.max(0, now.getTime() - targetEnd.getTime());
  const pastDays = _calendarDayDiff(targetEnd, now);
  let relativeLabel = 'Baru Selesai';
  if (pastDays <= 0) relativeLabel = 'Selesai Hari Ini';
  else if (pastDays === 1) relativeLabel = 'Selesai Kemarin';
  else relativeLabel = `Selesai ${pastDays} Hari Lalu`;

  return {
    tier: 2,
    distanceMs: elapsedMs,
    secondaryMs: startDt ? -startDt.getTime() : 0,
    status,
    relativeLabel,
    startDt,
    endDt,
  };
}

function findNearestEventByDate(events) {
  if (!Array.isArray(events) || events.length === 0) return null;

  const now = new Date();
  const candidates = events
    .map(ev => {
      if (!ev || typeof ev !== 'object') return null;
      const id = ev.id ?? ev.event_id ?? null;
      const title = ev.title || ev.name || ev.event_title || 'Event';
      const rawStart = ev.start_date || ev.startDate || ev.event_start_date || '';
      const rawEnd = ev.end_date || ev.endDate || ev.event_end_date || rawStart;
      const location = ev.location || ev.loc || '';
      const myRole = ev.my_role || ev.myRole || '';
      const rawSubs = Array.isArray(ev.subEvents) ? ev.subEvents : [];
      const subEventCount = ev.sub_event_count !== undefined
        ? (parseInt(ev.sub_event_count, 10) || 0)
        : (Array.isArray(ev.subEvents) ? ev.subEvents.length : null);

      const rank = rankScheduleCloseness(rawStart, rawEnd, ev.status || 'Not started', true, now);

      let nearestSubTitle = '';
      let nearestSubDate = '';
      if (rawSubs.length > 0) {
        const rankedSubs = rawSubs
          .map(sub => {
            const subStart = sub.start_date || sub.meeting_start_date || sub.rawStart || '';
            const subEnd = sub.end_date || sub.meeting_end_date || sub.rawEnd || subStart;
            const subTitle = sub.title || sub.name || sub.meeting_title || '';
            if (!subStart && !subEnd) return null;
            const subRank = rankScheduleCloseness(subStart, subEnd, sub.status || 'Not started', false, now);
            return { subTitle, subStart, subRank };
          })
          .filter(Boolean)
          .sort((a, b) => (a.subRank.tier - b.subRank.tier)
            || (a.subRank.distanceMs - b.subRank.distanceMs)
            || (a.subRank.secondaryMs - b.subRank.secondaryMs));

        if (rankedSubs.length > 0) {
          nearestSubTitle = rankedSubs[0].subTitle;
          const dPart = String(rankedSubs[0].subStart || '').slice(0, 10);
          const tPart = String(rankedSubs[0].subStart || '').slice(11, 16);
          nearestSubDate = dPart ? `${formatDateId(dPart)}${tPart ? `, ${tPart}` : ''}` : '';
        }
      }

      return {
        id,
        title,
        rawStart,
        rawEnd,
        location,
        myRole,
        subEventCount,
        nearestSubTitle,
        nearestSubDate,
        ...rank,
      };
    })
    .filter(Boolean);

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => (a.tier - b.tier)
    || (a.distanceMs - b.distanceMs)
    || (a.secondaryMs - b.secondaryMs));

  return candidates[0];
}

function renderNearestEventCard(containerId, events, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return null;

  const nearest = findNearestEventByDate(events);
  if (!nearest) {
    container.innerHTML = '';
    return null;
  }

  const startDatePart = String(nearest.rawStart || '').slice(0, 10);
  const endDatePart = String(nearest.rawEnd || '').slice(0, 10);
  const dateRangeText = (startDatePart && endDatePart)
    ? (startDatePart === endDatePart
      ? formatDateId(startDatePart)
      : `${formatDateId(startDatePart)} s/d ${formatDateId(endDatePart)}`)
    : (startDatePart ? formatDateId(startDatePart) : 'Jadwal belum diatur');

  const statusBadgeCls = getScheduleBadgeClass(nearest.status, 'badge-blue', 'badge-gray');
  const indicatorHtml = nearest.status === 'Done'
    ? '<i class="fa-regular fa-calendar-check"></i>'
    : '<span class="live-dot"></span>';

  let roleBadgeHtml = '';
  if (options.showMyRole && nearest.myRole) {
    const isPic = String(nearest.myRole).toLowerCase() === 'admin';
    roleBadgeHtml = `<span class="badge ${isPic ? 'badge-purple' : 'badge-gray'}" style="margin-left:6px;vertical-align:middle;">${isPic ? 'PIC' : 'Anggota'}</span>`;
  }

  const locationHtml = (nearest.location && nearest.location !== '-')
    ? `<span><i class="fa-solid fa-location-dot"></i> ${escapeHtml(nearest.location)}</span>`
    : '';

  let subMetaHtml = '';
  if (nearest.nearestSubTitle) {
    subMetaHtml = `<span><i class="fa-solid fa-sitemap"></i> Sub Event Terdekat: <strong>${escapeHtml(nearest.nearestSubTitle)}</strong>${nearest.nearestSubDate ? ` (${escapeHtml(nearest.nearestSubDate)})` : ''}</span>`;
  } else if (nearest.subEventCount !== null) {
    subMetaHtml = `<span><i class="fa-solid fa-sitemap"></i> ${nearest.subEventCount} Sub Event</span>`;
  }

  let actionsHtml = '';
  const eventIdNum = Number(nearest.id);
  if (options.mode === 'member') {
    const buttons = [];
    if (Number.isInteger(eventIdNum) && eventIdNum > 0) {
      buttons.push(`
        <button type="button" class="btn btn-outline btn-sm" onclick="scrollToUserEventBlock(${eventIdNum})">
          <i class="fa-solid fa-list-check"></i> Lihat Progres
        </button>
      `);
      if (String(nearest.myRole).toLowerCase() === 'admin') {
        buttons.push(`
          <button type="button" class="btn btn-outline btn-sm" onclick="openEventDetail(${eventIdNum})">
            <i class="fa-solid fa-gear"></i> Kelola Event
          </button>
        `);
      }
    }
    if (nearest.status !== 'Done') {
      buttons.push(`
        <button type="button" class="btn btn-blue btn-sm" onclick="openAttendanceQrScanner()">
          <i class="fa-solid fa-qrcode"></i> Scan QR
        </button>
      `);
    }
    actionsHtml = `<div style="display:flex;gap:8px;flex-wrap:wrap;">${buttons.join('')}</div>`;
  } else if (Number.isInteger(eventIdNum) && eventIdNum > 0) {
    actionsHtml = `
      <button type="button" class="btn btn-blue btn-sm" onclick="openEventDetail(${eventIdNum})">
        <i class="fa-solid fa-eye"></i> Lihat Detail Event
      </button>
    `;
  }

  container.innerHTML = `
    <div class="card card-active-session">
      <div class="card-body card-body-between">
        <div>
          <div class="session-tag">
            ${indicatorHtml}
            <span>Event Terdekat · ${escapeHtml(nearest.relativeLabel)}</span>
          </div>
          <div class="session-title">
            ${escapeHtml(nearest.title)}
            <span class="badge ${statusBadgeCls}" style="margin-left:8px;vertical-align:middle;">${escapeHtml(nearest.status)}</span>
            ${roleBadgeHtml}
          </div>
          <div class="session-meta">
            <span><i class="fa-regular fa-calendar"></i> ${escapeHtml(dateRangeText)}</span>
            ${locationHtml}
            ${subMetaHtml}
          </div>
        </div>
        ${actionsHtml}
      </div>
    </div>
  `;

  return nearest;
}

function findNearestSubEventByDate(events) {
  if (!Array.isArray(events) || events.length === 0) return null;

  const now = new Date();
  const candidates = [];

  events.forEach(ev => {
    if (!ev || typeof ev !== 'object') return;
    const eventId = ev.id ?? ev.event_id ?? null;
    const eventTitle = ev.title || ev.name || ev.event_title || 'Event';
    const myRole = ev.my_role || ev.myRole || '';
    const rawSubs = Array.isArray(ev.subEvents) ? ev.subEvents : [];

    rawSubs.forEach(sub => {
      if (!sub || typeof sub !== 'object') return;
      const subId = sub.meeting_id ?? sub.id ?? null;
      const subTitle = sub.meeting_title || sub.title || sub.name || 'Sub Event';
      const rawStart = sub.meeting_start_date || sub.start_date || sub.rawStart || '';
      const rawEnd = sub.meeting_end_date || sub.end_date || sub.rawEnd || rawStart;
      const attendanceStatus = sub.status_kehadiran || '';

      if (!rawStart && !rawEnd) return;

      const rank = rankScheduleCloseness(rawStart, rawEnd, sub.status || 'Not started', false, now);
      candidates.push({
        id: subId,
        title: subTitle,
        eventId,
        eventTitle,
        myRole,
        attendanceStatus,
        rawStart,
        rawEnd,
        ...rank,
      });
    });
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => (a.tier - b.tier)
    || (a.distanceMs - b.distanceMs)
    || (a.secondaryMs - b.secondaryMs));

  return candidates[0];
}

function renderNearestSubEventCard(containerId, events, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return null;

  const nearest = findNearestSubEventByDate(events);
  if (!nearest) {
    container.innerHTML = '';
    return null;
  }

  const startDatePart = String(nearest.rawStart || '').slice(0, 10);
  const startTimePart = String(nearest.rawStart || '').slice(11, 16);
  const endDatePart = String(nearest.rawEnd || '').slice(0, 10);
  const endTimePart = String(nearest.rawEnd || '').slice(11, 16);

  let scheduleText = 'Jadwal belum diatur';
  if (startDatePart) {
    const dateLabel = (endDatePart && endDatePart !== startDatePart)
      ? `${formatDateId(startDatePart)} s/d ${formatDateId(endDatePart)}`
      : formatDateId(startDatePart);
    const timeLabel = startTimePart
      ? (endTimePart ? `${startTimePart} – ${endTimePart}` : startTimePart)
      : '';
    scheduleText = timeLabel ? `${dateLabel}, ${timeLabel}` : dateLabel;
  }

  const statusBadgeCls = getScheduleBadgeClass(nearest.status, 'badge-blue', 'badge-gray');
  const indicatorHtml = nearest.status === 'Done'
    ? '<i class="fa-regular fa-calendar-check"></i>'
    : '<span class="live-dot"></span>';

  let attendanceBadgeHtml = '';
  if (nearest.attendanceStatus === 'Hadir') {
    attendanceBadgeHtml = '<span class="badge badge-green" style="margin-left:6px;vertical-align:middle;">Hadir</span>';
  } else if (nearest.attendanceStatus === 'Tidak Hadir') {
    attendanceBadgeHtml = '<span class="badge badge-red" style="margin-left:6px;vertical-align:middle;">Tidak Hadir</span>';
  }

  const eventIdNum = Number(nearest.eventId);
  const subIdNum = Number(nearest.id);
  const buttons = [];
  if (Number.isInteger(eventIdNum) && eventIdNum > 0) {
    const detailOnClick = (Number.isInteger(subIdNum) && subIdNum > 0)
      ? `openSubEventDetail(${eventIdNum}, ${subIdNum})`
      : `openEventDetail(${eventIdNum})`;
    buttons.push(`
      <button type="button" class="btn btn-outline btn-sm" onclick="${detailOnClick}">
        <i class="fa-solid fa-eye"></i> Lihat Detail
      </button>
    `);
  }
  if (nearest.status !== 'Done' && nearest.attendanceStatus !== 'Hadir') {
    buttons.push(`
      <button type="button" class="btn btn-blue btn-sm" onclick="openAttendanceQrScanner()">
        <i class="fa-solid fa-qrcode"></i> Scan QR
      </button>
    `);
  }
  const actionsHtml = buttons.length > 0
    ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">${buttons.join('')}</div>`
    : '';

  container.innerHTML = `
    <div class="card card-active-session">
      <div class="card-body card-body-between">
        <div>
          <div class="session-tag">
            ${indicatorHtml}
            <span>Sub Event Terdekat · ${escapeHtml(nearest.relativeLabel)}</span>
          </div>
          <div class="session-title">
            ${escapeHtml(nearest.title)}
            <span class="badge ${statusBadgeCls}" style="margin-left:8px;vertical-align:middle;">${escapeHtml(nearest.status)}</span>
            ${attendanceBadgeHtml}
          </div>
          <div class="session-meta">
            <span><i class="fa-solid fa-layer-group"></i> ${escapeHtml(nearest.eventTitle)}</span>
            <span><i class="fa-regular fa-calendar"></i> ${escapeHtml(scheduleText)}</span>
          </div>
        </div>
        ${actionsHtml}
      </div>
    </div>
  `;

  return nearest;
}
