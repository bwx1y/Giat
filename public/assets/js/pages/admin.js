// ============================================================
// pages/admin.js — Dashboard Admin / PIC (event yang dikelola)
// ============================================================

function renderAdminDashboard() {
  const container = document.getElementById('admin-managed-container');
  if (!container) return;
  container.innerHTML = '';

  let hasAny = false;

  let list = eventsData;
  if (Array.isArray(window.dbAdminEvents)) {
    list = window.dbAdminEvents.map(ev => {
      const evId = resolveEventId(ev);
      const match = eventsData.find(e => e.id === evId || e.name === ev.title);
      const rawSubs = (Array.isArray(ev.subEvents) && ev.subEvents.length > 0)
        ? ev.subEvents
        : (match && Array.isArray(match.subEvents) ? match.subEvents : (ev.subEvents || []));

      const formattedSubs = rawSubs.map(s => {
        const startPart = s.start_date ? s.start_date.split(' ') : [];
        const endPart = s.end_date ? s.end_date.split(' ') : [];
        const dateStr = s.date || (startPart[0] ? formatDateId(startPart[0]) : '-');
        const startT = startPart[1] ? startPart[1].slice(0, 5) : '';
        const endT = endPart[1] ? endPart[1].slice(0, 5) : '';
        const timeStr = s.time || (startT && endT ? `${startT} - ${endT}` : (startT || '-'));

        return {
          id: resolveMeetingId(s),
          name: s.name || s.title || 'Sub Event',
          date: dateStr,
          time: timeStr,
          loc: s.loc || s.location || '-',
          hadir: s.hadir !== undefined ? s.hadir : (s.present_count || 0),
          total: s.total !== undefined ? s.total : (s.total_peserta || ev.member_count || 0),
          status: computeScheduleStatus(s.start_date, s.end_date, s.status, false),
          pic: s.pic || ''
        };
      });

      return {
        id: evId,
        name: ev.title || ev.name,
        desc: ev.description || ev.desc || '',
        status: computeScheduleStatus(ev.start_date, ev.end_date, ev.status, true),
        totalPeserta: ev.member_count !== undefined ? parseInt(ev.member_count) : (match ? match.totalPeserta : 40),
        subEvents: formattedSubs
      };
    });
  }

  const nearestPicEvent = renderNearestEventCard(
    'admin-nearest-event-container',
    Array.isArray(window.dbAdminAllEvents) ? window.dbAdminAllEvents : (window.dbAdminEvents || list),
    { mode: 'manage' }
  );

  list.forEach(ev => {
    const assignedSubs = Array.isArray(ev.subEvents)
      ? ev.subEvents.filter(s => currentRole === 'admin' || currentRole === 'superadmin' || !s.pic || (s.pic && s.pic.toLowerCase().includes('budi')))
      : [];

    hasAny = true;
    const isNearest = nearestPicEvent && String(nearestPicEvent.id) === String(ev.id);
    const nearestBadgeHtml = isNearest
      ? '<span class="badge badge-blue" style="font-size:11px;"><i class="fa-solid fa-bolt"></i> Terdekat</span>'
      : '';

    let subItemsHtml = '';
    if (assignedSubs.length === 0) {
      subItemsHtml = `
        <div style="padding: 16px; text-align: center; color: var(--slate-400); font-size: 13px;">
          Belum ada Sub Event. Silakan klik tombol <strong>"+ Tambah Sub Event"</strong> untuk menambah aktivitas.
        </div>
      `;
    } else {
      assignedSubs.forEach(s => {
        const statusCls = getScheduleBadgeClass(s.status, 'badge-green', 'badge-gray');
        subItemsHtml += `
          <div class="managed-tree-item">
            <div>
              <div class="managed-sub-name">${escapeHtml(s.name)}</div>
              <div class="managed-sub-meta">
                <span><i class="fa-regular fa-calendar"></i> ${escapeHtml(s.date)}</span>
                <span><i class="fa-regular fa-clock"></i> ${escapeHtml(s.time)}</span>
                <span><i class="fa-solid fa-location-dot"></i> ${escapeHtml(s.loc)}</span>
                <span><i class="fa-solid fa-user-check"></i> ${escapeHtml(s.hadir)} / ${escapeHtml(s.total)} Hadir</span>
                <span class="badge ${statusCls}">${escapeHtml(s.status)}</span>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-blue btn-sm" onclick="openSubEventDetail(${ev.id}, ${s.id})">
                <i class="fa-solid fa-qrcode"></i> Buka Sub Event & QR
              </button>
            </div>
          </div>
        `;
      });
    }

    const card = document.createElement('div');
    card.className = 'managed-tree-card';
    card.innerHTML = `
      <div class="managed-tree-parent" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
        <div>
          <div class="managed-parent-title">
            <i class="fa-solid fa-layer-group" style="color:var(--blue-600)"></i>
            <span>${escapeHtml(ev.name)}</span>
            <span class="badge ${getScheduleBadgeClass(ev.status, 'badge-blue', 'badge-gray')}" style="font-size:11px;">${escapeHtml(ev.status)}</span>
            ${nearestBadgeHtml}
          </div>
          <div style="font-size:12.5px;color:var(--slate-400);margin-top:2px;">
            ${assignedSubs.length} Sub Event
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="openAddSubEventModal(${ev.id})">
            <i class="fa-solid fa-plus"></i> Tambah Sub Event
          </button>
          <button class="btn btn-outline btn-sm" onclick="openEventDetail(${ev.id})">
            <i class="fa-solid fa-eye"></i> Lihat Detail
          </button>
        </div>
      </div>
      <div class="managed-tree-sublist">${subItemsHtml}</div>
    `;
    container.appendChild(card);
  });

  if (!hasAny) {
    const isFiltering = window.location.search.includes('search=') || window.location.search.includes('status=');
    container.innerHTML = isFiltering
      ? `<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i><p>Tidak ada Event atau Sub Event yang cocok dengan pencarian.</p></div>`
      : `<div class="empty-state"><i class="fa-solid fa-calendar-check"></i><p>Belum ada Event atau Sub Event. Klik tombol <strong>"+ Tambah Sub Event"</strong> di atas untuk membuat Sub Event baru.</p></div>`;
  }
}
