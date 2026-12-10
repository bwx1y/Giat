// ============================================================
// pages/dashboard.js — Dashboard Super Admin
// ============================================================

function renderDashboardStats() {
  const db = window.dbDashboard;

  if (db && db.stats) {
    document.getElementById('stat-total-events').textContent = db.stats.totalEvents;
    document.getElementById('stat-total-subevents').textContent = db.stats.totalSubEvents;
    const tm = document.getElementById('stat-total-members');
    if (tm) tm.textContent = db.stats.totalMembers;
    const ta = document.getElementById('stat-avg-attendance');
    if (ta) ta.textContent = db.stats.avgAttendance + '%';
  } else {
    let totalSubs = 0;
    eventsData.forEach(ev => totalSubs += ev.subEvents.length);
    document.getElementById('stat-total-events').textContent = eventsData.length;
    document.getElementById('stat-total-subevents').textContent = totalSubs;
  }

  const nearestSource = (db && Array.isArray(db.allEvents))
    ? db.allEvents
    : (db && Array.isArray(db.events) ? db.events : eventsData);
  const nearestAdminEvent = renderNearestEventCard('superadmin-nearest-event-container', nearestSource, {
    mode: 'manage',
  });

  _renderLeaderboard(db);
  _renderDashboardEventsTable(db, nearestAdminEvent ? nearestAdminEvent.id : null);
}

function _renderLeaderboard(db) {
  const topContainer = document.getElementById('dashboard-top-members');
  topContainer.innerHTML = '';

  if (db && db.leaderboard && db.leaderboard.length > 0) {
    db.leaderboard.forEach((m, idx) => {
      topContainer.appendChild(_leaderboardRow(idx, m.member_name, `Hadir: ${m.hadir} sesi · Absen: ${m.absen} sesi`, m.point));
    });
  } else {
    const sorted = [...members].sort((a, b) => b.point - a.point).slice(0, 5);
    sorted.forEach((m, idx) => {
      topContainer.appendChild(_leaderboardRow(idx, m.name, `${m.div} · Hadir: ${m.hadir} sesi`, m.point));
    });
  }
}

function _leaderboardRow(idx, name, meta, point) {
  const bg = idx === 0 ? '#fef3c7' : idx === 1 ? '#e2e8f0' : '#f1f5f9';
  const color = idx === 0 ? '#d97706' : 'var(--navy)';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid var(--slate-100);';
  row.innerHTML = `
    <div style="width:24px;height:24px;border-radius:50%;background:${bg};color:${color};font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">${idx + 1}</div>
    <div style="flex:1;">
      <div style="font-weight:600;font-size:13.5px;color:var(--navy);">${escapeHtml(name)}</div>
      <div style="font-size:11px;color:var(--slate-400);">${escapeHtml(meta)}</div>
    </div>
    <div style="font-size:14px;font-weight:800;color:var(--blue-600);">${escapeHtml(point)} pt</div>
  `;
  return row;
}

function _renderDashboardEventsTable(db, nearestEventId = null) {
  const tbody = document.getElementById('dashboard-events-tbody');
  tbody.innerHTML = '';

  let eventList = eventsData;
  if (db && Array.isArray(db.events)) {
    eventList = db.events.map(ev => ({
      id: ev.id,
      name: ev.title,
      dateRange: (ev.start_date && ev.end_date)
        ? (formatDateId(ev.start_date.split(' ')[0]) + ' s/d ' + formatDateId(ev.end_date.split(' ')[0]))
        : 'Belum diatur',
      subEvents: { length: parseInt(ev.sub_event_count) || 0 },
      totalPeserta: parseInt(ev.member_count) || 0,
      status: computeScheduleStatus(ev.start_date, ev.end_date, ev.status, true),
    }));
  }

  if (eventList.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--slate-400);">Tidak ada event yang ditemukan.</td></tr>';
    return;
  }

  eventList.forEach(ev => {
    const badgeCls = getScheduleBadgeClass(ev.status, 'badge-blue', 'badge-gray');
    const isNearest = nearestEventId !== null && String(ev.id) === String(nearestEventId);
    const nearestBadgeHtml = isNearest
      ? ' <span class="badge badge-blue" style="margin-left:6px;"><i class="fa-solid fa-bolt"></i> Terdekat</span>'
      : '';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escapeHtml(ev.name)}</strong></td>
      <td>${escapeHtml(ev.dateRange)}</td>
      <td><span class="subevent-tree-badge"><i class="fa-solid fa-sitemap"></i> ${escapeHtml(ev.subEvents.length || 0)} Sub Event</span></td>
      <td>${escapeHtml(ev.totalPeserta)} Peserta</td>
      <td><span class="badge ${badgeCls}">${escapeHtml(ev.status)}</span></td>
      <td><button class="action-link" onclick="openEventDetail(${ev.id})">Lihat Detail</button></td>
    `;
    tbody.appendChild(tr);
  });
}
