  // ============================================================
// pages/event-detail.js — Detail event, sub event CRUD, QR
// ============================================================

  let qrPollTimer = null;
  let qrPollInFlight = false;
  let qrRenderedCode = null;
  let pendingDeleteConfirmHandler = null;
  const selectedEventMemberMap = new Map();

const QR_ACTIVE_STATUS = 'QR aktif. Kode berganti otomatis setelah presensi berhasil atau masa berlakunya habis.';

function clearDeleteConfirmState() {
  pendingDeleteConfirmHandler = null;
  const confirmButton = document.getElementById('confirm-delete-action');
  if (confirmButton) confirmButton.disabled = false;
}

function openDeleteConfirmModal({ title, messageHtml, onConfirm }) {
  const titleEl = document.getElementById('delete-confirm-title');
  const messageEl = document.getElementById('delete-confirm-message');
  const confirmButton = document.getElementById('confirm-delete-action');

  if (!titleEl || !messageEl || !confirmButton) {
    if (typeof onConfirm === 'function') {
      return Promise.resolve(onConfirm());
    }
    return;
  }

  titleEl.textContent = title || 'Konfirmasi Hapus';
  messageEl.innerHTML = messageHtml || 'Yakin ingin menghapus data ini?';
  confirmButton.disabled = false;
  pendingDeleteConfirmHandler = onConfirm;
  openModal('modal-delete-confirm');
}

async function confirmDeleteAction() {
  if (typeof pendingDeleteConfirmHandler !== 'function') return;

  const confirmButton = document.getElementById('confirm-delete-action');
  const handler = pendingDeleteConfirmHandler;
  if (confirmButton) confirmButton.disabled = true;

  try {
    const shouldClose = await handler();
    if (shouldClose !== false) {
      closeModal('modal-delete-confirm');
    }
  } finally {
    if (confirmButton) confirmButton.disabled = false;
  }
}

function syncMemberHiddenInputs() {
  const hiddenContainer = document.getElementById('add-member-hidden-inputs');
  if (!hiddenContainer) return;

  hiddenContainer.innerHTML = '';
  selectedEventMemberMap.forEach((entry, uid) => {
    const idInput = document.createElement('input');
    idInput.type = 'hidden';
    idInput.name = 'user_ids[]';
    idInput.value = String(uid);
    hiddenContainer.appendChild(idInput);

    const roleInput = document.createElement('input');
    roleInput.type = 'hidden';
    roleInput.name = `roles[${uid}]`;
    roleInput.value = entry.role || 'Member';
    hiddenContainer.appendChild(roleInput);
  });
}

function syncCustomMemberSelectionUI() {
  const selectedCountEl = document.getElementById('add-member-selected-count');
  const submitLabelEl = document.getElementById('submit-add-member-label');

  syncMemberHiddenInputs();

  if (selectedCountEl) {
    selectedCountEl.textContent = `${selectedEventMemberMap.size} dipilih`;
  }
  if (submitLabelEl) {
    submitLabelEl.textContent = selectedEventMemberMap.size > 0
      ? `Tambah ${selectedEventMemberMap.size} Peserta`
      : 'Tambah Peserta';
  }

  document.querySelectorAll('#add-member-candidates-tbody tr[data-user-id]').forEach(row => {
    const uid = String(row.dataset.userId || '');
    const isSelected = selectedEventMemberMap.has(uid);
    row.classList.toggle('selected', isSelected);
    const cb = row.querySelector('input[type="checkbox"]');
    if (cb) cb.checked = isSelected;
  });

  renderSelectedMembersTable();
}

function renderSelectedMembersTable() {
  const tbody = document.getElementById('add-member-selected-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (selectedEventMemberMap.size === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:28px 12px;color:var(--slate-400);">Belum ada peserta yang dipilih.</td></tr>';
    return;
  }

  let idx = 1;
  selectedEventMemberMap.forEach((entry, uid) => {
    const isPic = entry.role === 'Admin';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:var(--slate-400);">${idx++}</td>
      <td><strong>${escapeHtml(entry.name)}</strong></td>
      <td>
        <select class="member-role-select ${isPic ? 'is-pic' : ''}" onchange="updateSelectedMemberRole('${escapeHtml(uid)}', this.value, this)">
          <option value="Member" ${!isPic ? 'selected' : ''}>Member</option>
          <option value="Admin" ${isPic ? 'selected' : ''}>PIC</option>
        </select>
      </td>
      <td style="text-align:right;">
        <button type="button" class="action-link danger" onclick="toggleCustomMemberOption('${escapeHtml(uid)}', '')" title="Hapus dari pilihan">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function updateSelectedMemberRole(id, role, selectEl) {
  const key = String(id);
  const entry = selectedEventMemberMap.get(key);
  if (!entry) return;
  entry.role = (role === 'Admin') ? 'Admin' : 'Member';
  if (selectEl) {
    selectEl.classList.toggle('is-pic', entry.role === 'Admin');
  }
  syncMemberHiddenInputs();
}

function toggleCustomMemberOption(id, name) {
  const key = String(id);
  if (selectedEventMemberMap.has(key)) {
    selectedEventMemberMap.delete(key);
  } else {
    selectedEventMemberMap.set(key, { name, role: 'Member' });
  }
  syncCustomMemberSelectionUI();
}

function selectAllVisibleEventMembers() {
  document.querySelectorAll('#add-member-candidates-tbody tr[data-user-id]').forEach(row => {
    if (row.style.display === 'none') return;
    const uid = String(row.dataset.userId || '');
    const name = String(row.dataset.userName || '');
    if (uid && !selectedEventMemberMap.has(uid)) {
      selectedEventMemberMap.set(uid, { name, role: 'Member' });
    }
  });
  syncCustomMemberSelectionUI();
}

function clearSelectedEventMembers() {
  selectedEventMemberMap.clear();
  syncCustomMemberSelectionUI();
}

function filterCustomMemberOptions(query) {
  const q = String(query || '').trim().toLowerCase();
  let visibleCount = 0;
  document.querySelectorAll('#add-member-candidates-tbody tr[data-user-id]').forEach(row => {
    const name = String(row.dataset.userName || '').toLowerCase();
    const match = !q || name.includes(q);
    row.style.display = match ? '' : 'none';
    if (match) visibleCount++;
  });
  const availableCountEl = document.getElementById('add-member-available-count');
  if (availableCountEl) availableCountEl.textContent = String(visibleCount);
}

function escapeToastText(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

document.addEventListener('DOMContentLoaded', function() {
  if (typeof window.eventMemberAddedName === 'string' && window.eventMemberAddedName) {
    showToast(
      `Peserta "${window.eventMemberAddedName}" berhasil ditambahkan`,
      'success'
    );
  }
  if (typeof window.subeventUpdatedTitle === 'string' && window.subeventUpdatedTitle) {
    showToast(
      `Sub Event "${window.subeventUpdatedTitle}" berhasil diperbarui.`,
      'success'
    );
  }
});

function openAddEventMemberModal(eventId) {
  selectedEventMemberMap.clear();

  const searchInput = document.getElementById('add-member-search');
  if (searchInput) searchInput.value = '';

  const form = document.getElementById('form-add-event-member');
  if (form) {
    form.action = `/admin/event/${encodeURIComponent(eventId)}/member/create/handler`;
    form.onsubmit = function(e) {
      if (selectedEventMemberMap.size === 0) {
        e.preventDefault();
        if (typeof showToast === 'function') {
          showToast('Silakan pilih minimal 1 anggota terlebih dahulu.', 'warning');
        } else {
          alert('Silakan pilih minimal 1 anggota terlebih dahulu.');
        }
        return false;
      }
    };
  }

  const tbody = document.getElementById('add-member-candidates-tbody');
  const availableCountEl = document.getElementById('add-member-available-count');
  if (tbody) {
    tbody.innerHTML = '';

    let candidates = Array.isArray(window.dbEventMemberCandidates) ? window.dbEventMemberCandidates : [];
    if (candidates.length === 0 && typeof members !== 'undefined' && Array.isArray(members)) {
      candidates = members
        .filter(m => String(m.role || '').toLowerCase() !== 'admin')
        .map(m => ({ id: resolveUserId(m), full_name: m.name, role: m.role }));
    } else {
      candidates = candidates.filter(u => String(u.role || '').toLowerCase() !== 'admin');
    }

    if (availableCountEl) availableCountEl.textContent = String(candidates.length);

    if (candidates.length === 0) {
      tbody.innerHTML = '<tr><td colspan="2" style="text-align:center;padding:28px 12px;color:var(--slate-400);">Tidak ada anggota yang tersedia.</td></tr>';
    } else {
      candidates.forEach(u => {
        const uid = resolveUserId(u);
        const name = u.full_name || u.name || '';
        const tr = document.createElement('tr');
        tr.className = 'member-candidate-row';
        tr.dataset.userId = String(uid);
        tr.dataset.userName = name;
        tr.innerHTML = `
          <td><input type="checkbox" onclick="event.stopPropagation(); toggleCustomMemberOption('${escapeHtml(uid)}', '${escapeHtml(name)}')" /></td>
          <td><strong>${escapeHtml(name)}</strong></td>
        `;
        tr.onclick = function() {
          toggleCustomMemberOption(uid, name);
        };
        tbody.appendChild(tr);
      });
    }
  }

  syncCustomMemberSelectionUI();
  openModal('modal-add-event-member');
}

document.addEventListener('click', function(e) {
  const wrap = document.getElementById('wrap-add-member-user-id');
  if (wrap && !wrap.contains(e.target)) {
    wrap.classList.remove('open');
  }
});

function deleteEventMember(eventId, userId) {
  openDeleteConfirmModal({
    title: 'Hapus Anggota Event',
    messageHtml: 'Yakin ingin menghapus anggota ini dari event?',
    onConfirm: async () => {
      try {
        const response = await fetch(`/event/${encodeURIComponent(eventId)}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: new URLSearchParams({ member_id: String(userId) }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        window.location.hash = 'event-members';
        window.location.reload();
        return true;
      } catch (error) {
        showToast(`Gagal menghapus anggota: ${error.message}`, 'error');
        return false;
      }
    },
  });
}

function switchEventDetailTab(tabName) {
  const isMembers = tabName === 'members';
  const subPanel = document.getElementById('tab-panel-subevents');
  const memPanel = document.getElementById('tab-panel-members');
  const subBtn = document.getElementById('tab-btn-subevents');
  const memBtn = document.getElementById('tab-btn-members');

  if (subPanel) subPanel.classList.toggle('event-tab-panel-hidden', isMembers);
  if (memPanel) memPanel.classList.toggle('event-tab-panel-hidden', !isMembers);
  if (subBtn) {
    subBtn.classList.toggle('active', !isMembers);
    subBtn.setAttribute('aria-selected', !isMembers ? 'true' : 'false');
  }
  if (memBtn) {
    memBtn.classList.toggle('active', isMembers);
    memBtn.setAttribute('aria-selected', isMembers ? 'true' : 'false');
  }
}

function renderEventMembers(query = '') {
  const tbody = document.getElementById('event-members-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  const isSuperAdmin = currentRole === 'superadmin';
  const colSpan = isSuperAdmin ? 6 : 5;
  const rawList = Array.isArray(window.dbEventMembers) ? window.dbEventMembers : [];
  const q = String(query || '').trim().toLowerCase();

  const filtered = rawList.filter(m => {
    if (!q) return true;
    const name = String(m.full_name || m.name || '').toLowerCase();
    const uname = String(m.username || '').toLowerCase();
    const email = String(m.email || '').toLowerCase();
    return name.includes(q) || uname.includes(q) || email.includes(q);
  });

  if (filtered.length === 0) {
    const emptyText = rawList.length === 0
      ? 'Belum ada peserta yang terdaftar pada event ini.'
      : 'Tidak ada peserta yang cocok dengan pencarian.';
    tbody.innerHTML = `<tr><td colspan="${colSpan}" style="text-align:center;padding:30px;color:var(--slate-400);">${emptyText}</td></tr>`;
    return;
  }

  const activeEventId = Number(window.routeParams?.event_id || currentActiveEventId);
  filtered.forEach((m, idx) => {
    const uid = resolveUserId(m);
    const isPic = String(m.role || '').toLowerCase() === 'admin';
    const roleBadge = isPic
      ? '<span class="badge badge-purple">PIC</span>'
      : '<span class="badge badge-gray">Member</span>';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:var(--slate-400);">${idx + 1}</td>
      <td><strong>${escapeHtml(m.full_name || m.name || '-')}</strong></td>
      <td>${escapeHtml(m.username || '-')}</td>
      <td>${escapeHtml(m.email || '-')}</td>
      <td>${roleBadge}</td>
      ${isSuperAdmin ? `
        <td>
          <button type="button" class="action-link danger" onclick="deleteEventMember(${activeEventId}, ${uid})">Hapus</button>
        </td>
      ` : ''}
    `;
    tbody.appendChild(tr);
  });
}

function renderEventDetail(eventId) {
  // ── Prioritaskan data dari DB, fallback ke mock jika belum ada ──
  let ev = null;
  let subEventRows = null;

  if (window.dbEventDetail && Number(resolveEventId(window.dbEventDetail)) === Number(eventId)) {
    const d = window.dbEventDetail;
    ev = {
      id:           Number(resolveEventId(d)),
      name:         d.title || '',
      desc:         d.description || 'Tidak ada deskripsi kegiatan.',
      dateRange:    (d.start_date && d.end_date)
                      ? (formatDateId(d.start_date.split(' ')[0]) + ' s/d ' + formatDateId(d.end_date.split(' ')[0]))
                      : 'Belum diatur',
      totalPeserta: parseInt(d.member_count) || 0,
      status:       computeScheduleStatus(d.start_date, d.end_date, d.status, true),
      location:     d.location || '-',
      subCount:     parseInt(d.sub_event_count) || 0,
    };
    subEventRows = Array.isArray(window.dbEventMeetings) ? window.dbEventMeetings : [];
  } else {
    // Fallback ke mock-data
    const mock = eventsData.find(e => e.id === eventId);
    if (!mock) return;
    ev = {
      id:           mock.id,
      name:         mock.name,
      desc:         mock.desc,
      dateRange:    mock.dateRange,
      totalPeserta: mock.totalPeserta,
      status:       computeScheduleStatus(mock.startDate, mock.endDate, mock.status, true),
      location:     mock.loc || '-',
      subCount:     mock.subEvents ? mock.subEvents.length : 0,
    };
    subEventRows = null; // akan dirender dari mock di bawah
  }

  document.getElementById('detail-breadcrumb-name').textContent = ev.name;
  document.getElementById('detail-hero-title').textContent = ev.name;
  document.getElementById('detail-hero-desc').textContent = ev.desc;
  document.getElementById('detail-hero-date').textContent = ev.dateRange;
  const heroStatusEl = document.getElementById('detail-hero-status');
  if (heroStatusEl) {
    heroStatusEl.textContent = ev.status;
    heroStatusEl.className = `badge ${getScheduleBadgeClass(ev.status, 'badge-blue', 'badge-gray')}`;
  }
  document.getElementById('detail-hero-total-peserta').textContent = ev.totalPeserta;
  const totalSubCount = (window.dbEventMeetingsPagination && Number.isFinite(Number(window.dbEventMeetingsPagination.total)))
    ? Number(window.dbEventMeetingsPagination.total)
    : (ev.subCount || (subEventRows !== null ? subEventRows.length : 0));
  document.getElementById('detail-hero-sub-count').textContent = totalSubCount;

  const tabCountSub = document.getElementById('tab-count-subevents');
  if (tabCountSub) tabCountSub.textContent = totalSubCount;
  const tabCountMembers = document.getElementById('tab-count-members');
  if (tabCountMembers) tabCountMembers.textContent = ev.totalPeserta;

  renderEventMembers(document.getElementById('event-member-search')?.value || '');
  if (window.location.hash === '#event-members') {
    switchEventDetailTab('members');
  }

  const btnAddSub = document.getElementById('btn-add-subevent');
  if (btnAddSub) {
    btnAddSub.style.display = (currentRole === 'admin' && Boolean(window.isCurrentEventPic)) ? 'inline-flex' : 'none';
  }

  const btnAddMember = document.getElementById('btn-add-member-event');
  if (btnAddMember) btnAddMember.style.display = (currentRole === 'superadmin') ? 'inline-flex' : 'none';

  const tbody = document.getElementById('subevents-tbody');
  tbody.innerHTML = '';

  // ── Render dari data DB ──
  if (subEventRows !== null) {
    if (subEventRows.length === 0) {
      const emptyMsg = (currentRole === 'admin' && Boolean(window.isCurrentEventPic))
        ? 'Belum ada Sub Event. Silakan klik tombol "+ Tambah Sub Event".'
        : 'Belum ada Sub Event yang dijadwalkan pada event ini.';
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:30px;color:var(--slate-400);">${emptyMsg}</td></tr>`;
      if (typeof renderPagination === 'function' && window.dbEventMeetingsPagination) {
        renderPagination('event-subevents-pagination', window.dbEventMeetingsPagination);
      }
      return;
    }

    subEventRows.forEach(sub => {
      const subId = resolveMeetingId(sub);
      const total = parseInt(sub.total_peserta) || 0;
      const hadir = parseInt(sub.hadir) || 0;
      const pct   = parseInt(sub.persentase_kehadiran) || (total > 0 ? Math.round((hadir / total) * 100) : 0);

      const statusLabel = computeScheduleStatus(sub.start_date, sub.end_date, sub.status, false);
      const badgeCls    = getScheduleBadgeClass(statusLabel, 'badge-blue', 'badge-gray');

      const dateStr  = sub.start_date ? formatDateId(sub.start_date.split(' ')[0]) : '-';
      const timeStr  = (sub.start_date && sub.end_date)
                         ? (sub.start_date.split(' ')[1]?.slice(0, 5) || '-') + ' – ' + (sub.end_date.split(' ')[1]?.slice(0, 5) || '-')
                         : '-';
      const locStr   = sub.location || '-';
      const canManage = currentRole === 'superadmin' || Boolean(window.canManageEventMembers);

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <strong style="color:var(--navy);">${escapeHtml(sub.title)}</strong>
        </td>
        <td>${escapeHtml(dateStr)}</td>
        <td>${escapeHtml(timeStr)}</td>
        <td>${escapeHtml(locStr)}</td>
        <td>—</td>
        <td>${escapeHtml(total)}</td>
        <td>
          <div style="display:flex;align-items:center;gap:6px;">
            <div class="attendance-progress-bar"><div class="attendance-progress-fill" style="width:${pct}%"></div></div>
            <span>${escapeHtml(hadir)} / ${escapeHtml(total)} (${escapeHtml(pct)}%)</span>
          </div>
        </td>
        <td><span class="badge ${badgeCls}">${escapeHtml(statusLabel)}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-outline btn-sm" onclick="openSubEventDetail(${ev.id}, ${subId})">
              <i class="fa-solid ${canManage ? 'fa-clipboard-check' : 'fa-eye'}"></i> ${canManage ? 'Kelola Absensi' : 'Lihat Detail'}
            </button>
            ${canManage ? `
              <button class="action-link" onclick="editSubEventPrompt(${ev.id}, ${subId})">Edit</button>
              <button class="action-link danger" onclick="deleteSubEvent(${ev.id}, ${subId})">Hapus</button>
            ` : ''}
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    if (typeof renderPagination === 'function' && window.dbEventMeetingsPagination) {
      renderPagination('event-subevents-pagination', window.dbEventMeetingsPagination);
    }
    return;
  }

  // ── Fallback: render dari mock-data ──
  const mock = eventsData.find(e => e.id === eventId);
  if (!mock || mock.subEvents.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:30px;color:var(--slate-400);">Belum ada Sub Event. Silakan klik tombol "+ Tambah Sub Event".</td></tr>`;
    return;
  }

  mock.subEvents.forEach(sub => {
    const pct = sub.total > 0 ? Math.round((sub.hadir / sub.total) * 100) : 0;
    const badgeCls = (sub.status === 'done' || sub.status === 'Finished') ? 'badge-gray' : (sub.status === 'in progress' || sub.status === 'Active') ? 'badge-blue' : 'badge-amber';
    const canManage = currentRole === 'admin' || currentRole === 'superadmin';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <strong style="color:var(--navy);">${escapeHtml(sub.name)}</strong>
        <div style="font-size:11px;color:var(--slate-400);">${escapeHtml(sub.desc || '')}</div>
      </td>
      <td>${escapeHtml(sub.date)}</td>
      <td>${escapeHtml(sub.time)}</td>
      <td>${escapeHtml(sub.loc)}</td>
      <td><span class="badge badge-blue"><i class="fa-solid fa-user-tie"></i> ${escapeHtml(sub.pic)}</span></td>
      <td>${escapeHtml(sub.total)}</td>
      <td>
        <div style="display:flex;align-items:center;gap:6px;">
          <div class="attendance-progress-bar"><div class="attendance-progress-fill" style="width:${pct}%"></div></div>
          <span>${escapeHtml(sub.hadir)} / ${escapeHtml(sub.total)} (${escapeHtml(pct)}%)</span>
        </div>
      </td>
      <td><span class="badge ${badgeCls}">${escapeHtml(sub.status)}</span></td>
      <td>
        <div class="actions-cell">
          <button class="btn btn-outline btn-sm" onclick="openSubEventDetail(${mock.id}, ${sub.id})">
            <i class="fa-solid fa-clipboard-check"></i> Kelola Absensi
          </button>
          ${canManage ? `
            <button class="action-link" onclick="editSubEventPrompt(${mock.id}, ${sub.id})">Edit</button>
            <button class="action-link danger" onclick="deleteSubEvent(${mock.id}, ${sub.id})">Hapus</button>
          ` : ''}
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function openAddSubEventModal(targetEventId) {
  if (currentRole === 'superadmin') {
    showToast('Super Admin tidak diizinkan membuat Sub Event. Sub Event hanya dapat dibuat oleh Admin.', 'error');
    return;
  }
  if (currentRole === 'member') {
    showToast('Anggota tidak memiliki izin untuk membuat Sub Event.', 'error');
    return;
  }

  if (targetEventId) {
    currentActiveEventId = parseInt(targetEventId, 10);
  } else if (window.dbEventDetail && resolveEventId(window.dbEventDetail)) {
    currentActiveEventId = parseInt(resolveEventId(window.dbEventDetail), 10);
  } else if (!currentActiveEventId && eventsData.length > 0) {
    currentActiveEventId = eventsData[0].id;
  }

  const parentInput = document.getElementById('new-sub-parent-select');
  if (parentInput) {
    parentInput.value = currentActiveEventId;
  }

  const form = document.getElementById('form-add-subevent');
  if (form) {
    form.action = `/event/${encodeURIComponent(currentActiveEventId)}`;
  }

  document.getElementById('new-sub-name').value = '';
  const defaultStart = new Date();
  defaultStart.setMinutes(0, 0, 0);
  const defaultEnd = new Date(defaultStart.getTime() + 60 * 60 * 1000);
  setSubEventDateTimeValue('new-sub-start', formatDateTimeLocal(defaultStart));
  setSubEventDateTimeValue('new-sub-end', formatDateTimeLocal(defaultEnd));
  document.getElementById('new-sub-loc').value = 'Ruang Meeting A';

  openModal('modal-add-subevent');
}

function setSubEventDateTimeValue(inputId, value) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.value = value || '';
  if (input._flatpickr && typeof input._flatpickr.setDate === 'function') {
    input._flatpickr.setDate(value || null, false);
  }
}

function formatDateTimeLocal(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16).replace('T', ' ');
}

function saveNewSubEvent(event) {
  if (currentRole === 'superadmin') {
    showToast('Super Admin tidak dapat membuat Sub Event. Hanya Admin yang berhak.', 'error');
    event.preventDefault();
    return false;
  }
  if (currentRole !== 'admin') {
    showToast('Hanya PIC/Admin event yang dapat menambahkan Sub Event.', 'error');
    event.preventDefault();
    return false;
  }

  const form = document.getElementById('form-add-subevent');
  const parentId = Number(document.getElementById('new-sub-parent-select')?.value);
  if (!form || !Number.isInteger(parentId) || parentId <= 0) {
    showToast('Pilih Event Utama terlebih dahulu.', 'error');
    event.preventDefault();
    return false;
  }

  form.action = `/event/${encodeURIComponent(parentId)}`;
  return true;
}

function toDateTimeLocalValue(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
  if (match) return `${match[1]} ${match[2]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return `${trimmed} 09:00`;
  return '';
}

function editSubEventPrompt(evId, subId) {
  if (currentRole !== 'admin' && currentRole !== 'superadmin') {
    showToast('Anda tidak memiliki izin untuk mengedit Sub Event.', 'error');
    return;
  }

  const dbSub = Array.isArray(window.dbEventMeetings)
    ? window.dbEventMeetings.find(s => Number(resolveMeetingId(s)) === Number(subId))
    : null;
  const mockEv = typeof eventsData !== 'undefined'
    ? eventsData.find(e => Number(e.id) === Number(evId))
    : null;
  const mockSub = mockEv?.subEvents?.find(s => Number(s.id) === Number(subId));
  const sub = dbSub || mockSub;

  if (!sub) {
    showToast('Data Sub Event tidak ditemukan.', 'error');
    return;
  }

  const form = document.getElementById('form-edit-subevent');
  if (form) {
    form.action = `/event/${encodeURIComponent(evId)}`;
  }

  const parentInput = document.getElementById('edit-sub-parent-select');
  if (parentInput) parentInput.value = evId;
  const idInput = document.getElementById('edit-sub-id');
  if (idInput) idInput.value = resolveMeetingId(sub);

  const defaultStart = new Date();
  defaultStart.setMinutes(0, 0, 0);
  const defaultEnd = new Date(defaultStart.getTime() + 60 * 60 * 1000);

  document.getElementById('edit-sub-name').value = sub.title || sub.name || '';
  setSubEventDateTimeValue(
    'edit-sub-start',
    toDateTimeLocalValue(sub.start_date) || formatDateTimeLocal(defaultStart)
  );
  setSubEventDateTimeValue(
    'edit-sub-end',
    toDateTimeLocalValue(sub.end_date) || formatDateTimeLocal(defaultEnd)
  );
  document.getElementById('edit-sub-loc').value = sub.location || sub.loc || '';

  openModal('modal-edit-subevent');
}

function saveEditedSubEvent(event) {
  if (currentRole !== 'admin' && currentRole !== 'superadmin') {
    showToast('Anda tidak memiliki izin untuk mengedit Sub Event.', 'error');
    event.preventDefault();
    return false;
  }

  const parentId = Number(document.getElementById('edit-sub-parent-select')?.value);
  const subId = Number(document.getElementById('edit-sub-id')?.value);
  const title = document.getElementById('edit-sub-name')?.value.trim() || '';
  const startVal = document.getElementById('edit-sub-start')?.value || '';
  const endVal = document.getElementById('edit-sub-end')?.value || '';
  const locVal = document.getElementById('edit-sub-loc')?.value.trim() || '';

  if (!title) {
    showToast('Nama Sub Event wajib diisi.', 'error');
    event.preventDefault();
    return false;
  }

  const startDate = parseScheduleDateTime(startVal, false, false);
  const endDate = parseScheduleDateTime(endVal, true, false);
  if (startDate && endDate && endDate < startDate) {
    showToast('Waktu selesai tidak boleh lebih awal dari waktu mulai.', 'error');
    event.preventDefault();
    return false;
  }

  // Jika menggunakan data DB, kirim form POST ke /event/{parentId}
  if (Array.isArray(window.dbEventMeetings)) {
    const form = document.getElementById('form-edit-subevent');
    if (!form || !Number.isInteger(parentId) || parentId <= 0 || !Number.isInteger(subId) || subId <= 0) {
      showToast('Data Sub Event tidak valid.', 'error');
      event.preventDefault();
      return false;
    }
    form.action = `/event/${encodeURIComponent(parentId)}`;
    return true;
  }

  // Fallback mock-data
  event.preventDefault();
  const ev = eventsData.find(e => Number(e.id) === parentId);
  const sub = ev?.subEvents?.find(s => Number(s.id) === subId);
  if (sub) {
    sub.name = title;
    sub.start_date = startVal.replace('T', ' ');
    sub.end_date = endVal.replace('T', ' ');
    sub.date = formatDateId(startVal.slice(0, 10));
    sub.time = `${startVal.slice(11, 16)} - ${endVal.slice(11, 16)}`;
    sub.loc = locVal || '-';
    sub.status = computeScheduleStatus(sub.start_date, sub.end_date, sub.status, false);
  }
  closeModal('modal-edit-subevent');
  if (currentPage === 'event-detail') renderEventDetail(parentId);
  if (currentPage === 'admin-dashboard') renderAdminDashboard();
  showToast('Sub Event berhasil diperbarui.', 'success');
  return false;
}

function deleteSubEvent(evId, subId) {
  const dbSub = Array.isArray(window.dbEventMeetings)
    ? window.dbEventMeetings.find(s => Number(resolveMeetingId(s)) === Number(subId))
    : null;
  const mockEv = eventsData.find(e => Number(e.id) === Number(evId));
  const mockSub = mockEv?.subEvents?.find(s => Number(s.id) === Number(subId));
  const subTitle = dbSub?.title || mockSub?.name || '';
  const messageHtml = subTitle
    ? `Yakin ingin menghapus sub event <strong>${escapeToastText(subTitle)}</strong>?`
    : 'Yakin ingin menghapus Sub Event ini?';

  openDeleteConfirmModal({
    title: 'Hapus Sub Event',
    messageHtml,
    onConfirm: async () => {
      if (Array.isArray(window.dbEventMeetings)) {
        const endpoint = currentRole === 'superadmin'
          ? `/admin/event/${encodeURIComponent(evId)}/meeting/${encodeURIComponent(subId)}/delete`
          : `/member/event/${encodeURIComponent(evId)}/meeting/${encodeURIComponent(subId)}/delete`;

        try {
          const response = await fetch(endpoint, {
            method: 'DELETE',
            credentials: 'same-origin',
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);

          window.dbEventMeetings = window.dbEventMeetings.filter(
            s => Number(s.id) !== Number(subId)
          );
          if (currentPage === 'event-detail') renderEventDetail(evId);
          showToast('Sub Event berhasil dihapus.', 'success');
          return true;
        } catch (error) {
          showToast(`Gagal menghapus sub event: ${error.message}`, 'error');
          return false;
        }
      }

      const ev = eventsData.find(e => e.id === evId);
      if (!ev) return true;
      ev.subEvents = ev.subEvents.filter(s => s.id !== subId);
      if (currentPage === 'event-detail') renderEventDetail(evId);
      if (currentPage === 'admin-dashboard') renderAdminDashboard();
      renderDashboardStats();
      showToast('Sub Event berhasil dihapus', 'info');
      return true;
    },
  });
}

function openSubEventDetail(evId, subId) {
  currentActiveEventId = evId;
  currentActiveSubEventId = subId;
  navTo('subevent-detail');
}

function backToParentEvent() {
  if (currentRole === 'admin') {
    navTo('admin-dashboard');
  } else {
    openEventDetail(currentActiveEventId);
  }
}

// ---- Sub Event Detail & Absensi ----

function renderSubEventDetail(evId, subId) {
  let parentName = '';
  let subName = '';
  let dateStr = '';
  let timeStr = '';
  let locStr = '';
  let picStr = 'Budi Santoso';
  let statusStr = 'Not started';
  let total = 0;
  let hadir = 0;
  let absen = 0;
  let pct = 0;
  let participants = null;

  if (window.dbSubMeetingDetail && Number(resolveMeetingId(window.dbSubMeetingDetail)) === Number(subId)) {
    const m = window.dbSubMeetingDetail;
    const ev = window.dbSubEventDetail;
    const stats = window.dbSubMeetingStats;

    parentName = (ev && ev.title) ? ev.title : 'Event Utama';
    subName = m.title || 'Sub Event';
    dateStr = m.start_date ? formatDateId(m.start_date.split(' ')[0]) : '-';
    timeStr = (m.start_date && m.end_date)
      ? (m.start_date.split(' ')[1]?.slice(0, 5) || '-') + ' – ' + (m.end_date.split(' ')[1]?.slice(0, 5) || '-')
      : '-';
    locStr = m.location || 'Ruang Meeting';
    statusStr = computeScheduleStatus(m.start_date, m.end_date, m.status, false);

    if (stats) {
      total = parseInt(stats.total_peserta) || 0;
      hadir = parseInt(stats.hadir) || 0;
      absen = parseInt(stats.tidak_hadir) || Math.max(0, total - hadir);
      pct = parseInt(stats.persentase_kehadiran) || (total > 0 ? Math.round((hadir / total) * 100) : 0);
    }

    if (Array.isArray(window.dbSubParticipants)) {
      participants = window.dbSubParticipants.map(p => {
        const isPic = Number(p.is_pic) === 1 || String(p.div || '').toUpperCase() === 'PIC';
        return {
          id: p.user_id,
          name: p.name || 'Peserta',
          div: isPic ? 'PIC' : (p.div || 'Anggota'),
          isPic,
          status: Number(p.status) === 1 ? 'Hadir' : 'Tidak Hadir',
          time: p.attended_at ? p.attended_at.split(' ')[1]?.slice(0, 5) || '—' : '—',
          method: p.method || '—',
          point: Number(p.status) === 1 ? 3 : -1,
        };
      });
    }
  } else {
    const ev = eventsData.find(e => e.id === evId);
    if (!ev) return;
    const sub = ev.subEvents.find(s => s.id === subId);
    if (!sub) return;

    parentName = ev.name;
    subName = sub.name;
    dateStr = sub.date;
    timeStr = sub.time;
    locStr = sub.loc;
    picStr = sub.pic;
    statusStr = computeScheduleStatus(sub.start_date || sub.date, sub.end_date || sub.date, sub.status, false);
    total = sub.total || 40;
    hadir = sub.hadir || 0;
    absen = Math.max(0, total - hadir);
    pct = total > 0 ? Math.round((hadir / total) * 100) : 0;
    participants = sub.participants;
  }

  const subBcParent = document.getElementById('sub-bc-parent');
  if (subBcParent) subBcParent.textContent = parentName;
  const subBcCurrent = document.getElementById('sub-bc-current');
  if (subBcCurrent) subBcCurrent.textContent = subName;
  const subInfoParent = document.getElementById('sub-info-parent');
  if (subInfoParent) subInfoParent.textContent = parentName;
  const subInfoTitle = document.getElementById('sub-info-title');
  if (subInfoTitle) subInfoTitle.textContent = subName;
  const subInfoDate = document.getElementById('sub-info-date');
  if (subInfoDate) subInfoDate.textContent = dateStr;
  const subInfoTime = document.getElementById('sub-info-time');
  if (subInfoTime) subInfoTime.textContent = timeStr;
  const subInfoLoc = document.getElementById('sub-info-loc');
  if (subInfoLoc) subInfoLoc.textContent = locStr;
  const subInfoPic = document.getElementById('sub-info-pic');
  if (subInfoPic) subInfoPic.textContent = picStr;

  const statusEl = document.getElementById('sub-info-status');
  if (statusEl) {
    statusEl.textContent = statusStr;
    statusEl.className = `badge ${getScheduleBadgeClass(statusStr, 'badge-green', 'badge-gray')}`;
  }

  const elTotal = document.getElementById('sub-stat-total');
  if (elTotal) elTotal.textContent = total;
  const elHadir = document.getElementById('sub-stat-hadir');
  if (elHadir) elHadir.textContent = hadir;
  const elAbsen = document.getElementById('sub-stat-absen');
  if (elAbsen) elAbsen.textContent = absen;
  const elPct = document.getElementById('sub-stat-pct');
  if (elPct) elPct.textContent = pct + '%';

  renderSubParticipants(participants);
  showManualAttendanceFlash(subId);
}

const manualAttendanceFlashStorageKey = 'manualAttendanceFlash';

function parseSubEventDateTime(value, isEndOfDayFallback = false) {
  return parseScheduleDateTime(value, isEndOfDayFallback, false);
}

function getCurrentSubEventSchedule() {
  const activeSubId = Number(window.routeParams?.subevent_id || currentActiveSubEventId);

  if (window.dbSubMeetingDetail && Number(resolveMeetingId(window.dbSubMeetingDetail)) === activeSubId) {
    return {
      startDate: parseSubEventDateTime(window.dbSubMeetingDetail.start_date, false),
      endDate: parseSubEventDateTime(window.dbSubMeetingDetail.end_date || window.dbSubMeetingDetail.start_date, true),
    };
  }

  if (typeof eventsData !== 'undefined') {
    const ev = eventsData.find(e => Number(e.id) === Number(currentActiveEventId));
    const sub = ev?.subEvents?.find(s => Number(s.id) === activeSubId);
    if (sub) {
      return {
        startDate: parseSubEventDateTime(sub.start_date || sub.date, false),
        endDate: parseSubEventDateTime(sub.end_date || sub.date, true),
      };
    }
  }

  return { startDate: null, endDate: null };
}

function canPerformSubEventAttendance(actionLabel) {
  const { startDate, endDate } = getCurrentSubEventSchedule();
  const now = new Date();

  if (startDate && now < startDate) {
    showToast(`Belum saatnya absen. Sub event belum dimulai, ${actionLabel} belum dapat dilakukan.`, 'error');
    return false;
  }
  if (endDate && now > endDate) {
    showToast(`Sub event sudah lewat. ${actionLabel} tidak dapat dilakukan.`, 'error');
    return false;
  }

  return true;
}

function showManualAttendanceFlash(subId) {
  const raw = sessionStorage.getItem(manualAttendanceFlashStorageKey);
  if (!raw) return;
  sessionStorage.removeItem(manualAttendanceFlashStorageKey);

  try {
    const flash = JSON.parse(raw);
    if (Number(flash.subId) !== Number(subId)) return;

    const participant = Array.isArray(window.dbSubParticipants)
      ? window.dbSubParticipants.find(p => String(p.user_id) === String(flash.userId))
      : null;

    if (flash.action === 'absen') {
      const isPresent = participant && Number(participant.status) === 1;
      showToast(
        isPresent
          ? `${flash.name || 'Peserta'} berhasil diabsen secara manual (+3 Point)`
          : 'Gagal mencatat absensi manual.',
        isPresent ? 'success' : 'error',
      );
    } else if (flash.action === 'koreksi') {
      const isAbsent = !participant || Number(participant.status) !== 1;
      showToast(
        isAbsent
          ? 'Koreksi berhasil: status diubah menjadi Tidak Hadir (-1 Point)'
          : 'Gagal mengoreksi status kehadiran.',
        isAbsent ? 'info' : 'error',
      );
    }
  } catch {
    // Abaikan data flash yang tidak valid
  }
}

function renderSubParticipants(pList) {
  const tbody = document.getElementById('sub-participants-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!pList || pList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--slate-400);">Tidak ada peserta untuk Sub Event ini.</td></tr>`;
    return;
  }

  const sortedList = [...pList].sort((a, b) => {
    const aPic = a.isPic || String(a.div || '').toUpperCase() === 'PIC' ? 1 : 0;
    const bPic = b.isPic || String(b.div || '').toUpperCase() === 'PIC' ? 1 : 0;
    return bPic - aPic;
  });

  const canManageSub = currentRole === 'superadmin'
    || (window.canManageSubEvent !== undefined ? Boolean(window.canManageSubEvent) : Boolean(window.canManageEventMembers));

  sortedList.forEach((p, idx) => {
    const isHadir = p.status === 'Hadir';
    const actionCellHtml = canManageSub
      ? (!isHadir
        ? `<button class="btn btn-sm btn-green" onclick="manualAbsenSubParticipant(${idx}, ${p.id || 0})"><i class="fa-solid fa-check"></i> Absen Manual</button>`
        : `<button class="action-link danger" onclick="koreksiAbsenSubParticipant(${idx}, ${p.id || 0})">Koreksi (Batal)</button>`)
      : '—';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escapeHtml(p.name)}</strong></td>
      <td>${escapeHtml(p.div || 'Anggota')}</td>
      <td><span class="badge ${isHadir ? 'badge-green' : 'badge-red'}">${escapeHtml(p.status)}</span></td>
      <td>${escapeHtml(p.time || '—')}</td>
      <td>${p.method && p.method !== '—' ? `<span class="badge badge-blue">${escapeHtml(p.method)}</span>` : '—'}</td>
      <td><strong class="${isHadir ? 'point-positive' : 'point-negative'}">${isHadir ? '+3' : (p.status === 'Tidak Hadir' ? '-1' : '0')}</strong></td>
      <td>${actionCellHtml}</td>
    `;
    tbody.appendChild(tr);
  });
}

function submitManualAttendancePost(userId, action, participantName) {
  const subId = Number(window.routeParams?.subevent_id || currentActiveSubEventId);
  sessionStorage.setItem(manualAttendanceFlashStorageKey, JSON.stringify({
    subId,
    userId,
    action,
    name: participantName || 'Peserta',
  }));

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = window.location.pathname;
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'user_id';
  input.value = userId;
  form.appendChild(input);

  if (window.csrfToken) {
    const csrfInput = document.createElement('input');
    csrfInput.type = 'hidden';
    csrfInput.name = 'csrf_token';
    csrfInput.value = window.csrfToken;
    form.appendChild(csrfInput);
  }

  document.body.appendChild(form);
  form.submit();
}

function manualAbsenSubParticipant(idx, userId) {
  if (!canPerformSubEventAttendance('absensi manual')) return;

  if (userId) {
    const participant = Array.isArray(window.dbSubParticipants)
      ? window.dbSubParticipants.find(p => String(p.user_id) === String(userId))
      : null;
    submitManualAttendancePost(userId, 'absen', participant?.name);
    return;
  }

  const ev = eventsData.find(e => e.id === currentActiveEventId);
  const sub = ev ? ev.subEvents.find(s => s.id === currentActiveSubEventId) : null;
  if (!sub || !sub.participants[idx]) return;

  const now = new Date();
  const time = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');

  sub.participants[idx] = { ...sub.participants[idx], status: 'Hadir', time, method: 'Manual', point: 3 };
  sub.hadir = (sub.hadir || 0) + 1;

  attendanceHistory.unshift({
    id: Date.now(),
    member: sub.participants[idx].name,
    event: ev.name,
    subEvent: sub.name,
    date: sub.date,
    status: 'Hadir',
    method: 'Manual',
    point: 3,
  });

  renderSubEventDetail(ev.id, sub.id);
  showToast(sub.participants[idx].name + ' berhasil diabsen secara manual (+3 Point)', 'success');
}

function koreksiAbsenSubParticipant(idx, userId) {
  if (!canPerformSubEventAttendance('koreksi absensi')) return;

  if (userId) {
    const participant = Array.isArray(window.dbSubParticipants)
      ? window.dbSubParticipants.find(p => String(p.user_id) === String(userId))
      : null;
    submitManualAttendancePost(userId, 'koreksi', participant?.name);
    return;
  }

  const ev = eventsData.find(e => e.id === currentActiveEventId);
  const sub = ev ? ev.subEvents.find(s => s.id === currentActiveSubEventId) : null;
  if (!sub || !sub.participants[idx]) return;

  sub.participants[idx] = { ...sub.participants[idx], status: 'Tidak Hadir', time: '—', method: '—', point: -1 };
  sub.hadir = Math.max(0, (sub.hadir || 1) - 1);

  renderSubEventDetail(ev.id, sub.id);
  showToast('Koreksi berhasil: status diubah menjadi Tidak Hadir (-1 Point)', 'info');
}

function filterSubParticipants(q) {
  const query = String(q || '').trim().toLowerCase();
  const tbody = document.getElementById('sub-participants-tbody');
  let visibleCount = 0;
  let hasDataRows = false;

  document.querySelectorAll('#sub-participants-tbody tr').forEach(row => {
    if (row.id === 'sub-participants-empty-filter-row') return;
    if (row.children.length < 2) return;

    hasDataRows = true;
    const match = !query || row.children[0].textContent.toLowerCase().includes(query);
    row.style.display = match ? '' : 'none';
    if (match) visibleCount++;
  });

  if (!tbody || !hasDataRows) return;

  let emptyRow = document.getElementById('sub-participants-empty-filter-row');
  if (visibleCount === 0) {
    if (!emptyRow) {
      emptyRow = document.createElement('tr');
      emptyRow.id = 'sub-participants-empty-filter-row';
      emptyRow.innerHTML = '<td colspan="7" style="text-align:center;padding:30px;color:var(--slate-400);">Tidak ada peserta yang cocok dengan pencarian.</td>';
      tbody.appendChild(emptyRow);
    }
    emptyRow.style.display = '';
  } else if (emptyRow) {
    emptyRow.style.display = 'none';
  }
}

// ---- QR Absensi ----

function openQrForCurrentSubEvent() {
  const eventId = Number(window.routeParams?.event_id || currentActiveEventId);
  const meetingId = Number(window.routeParams?.subevent_id || currentActiveSubEventId);
  if (!Number.isInteger(eventId) || eventId <= 0 || !Number.isInteger(meetingId) || meetingId <= 0) {
    showToast('Event atau sub-event tidak valid.', 'error');
    return;
  }

  const event = eventsData.find(item => Number(item.id) === eventId);
  const subEvent = event?.subEvents.find(item => Number(item.id) === meetingId);
  document.getElementById('qr-modal-sub-name').textContent =
    subEvent?.name || document.getElementById('sub-info-title')?.textContent || 'Sub Event';
  document.getElementById('qr-modal-parent-name').textContent =
    event?.name || document.getElementById('sub-info-parent')?.textContent || 'Event';

  const container = document.getElementById('qr-canvas');
  const status = document.getElementById('qr-stream-status');
  container.replaceChildren();
  status.textContent = 'Menghubungkan ke server QR...';
  openModal('modal-qr');
  startQrPolling(eventId, meetingId);
}

function renderQrPayload(eventId, meetingId, payload) {
  const container = document.getElementById('qr-canvas');
  const status = document.getElementById('qr-stream-status');

  if (
    typeof payload.code !== 'string'
    || payload.code.split('.').length !== 3
    || Number(payload.event_id) !== eventId
    || Number(payload.meeting_id) !== meetingId
  ) {
    throw new Error('Data QR dari server tidak valid.');
  }
  if (typeof QRCode !== 'function') {
    throw new Error('Library pembuat QR tidak tersedia.');
  }

  container.replaceChildren();
  new QRCode(container, {
    text: payload.code,
    width: 300,
    height: 300,
    colorDark: '#0f172a',
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.M,
  });
  if (status) status.textContent = QR_ACTIVE_STATUS;
}

function startQrPolling(eventId, meetingId) {
  stopQrPolling();
  qrRenderedCode = null;

  const poll = async () => {
    if (qrPollInFlight) return;
    qrPollInFlight = true;
    try {
      const response = await fetch(
        `/member/event/${eventId}/meeting/${meetingId}/qr`,
        { headers: { Accept: 'application/json' }, credentials: 'same-origin' }
      );
      const result = await response.json().catch(() => null);
      if (!result || result.status !== 'success') {
        throw new Error(result?.message || `HTTP ${response.status}`);
      }
      if (result.data.code !== qrRenderedCode) {
        renderQrPayload(eventId, meetingId, result.data);
        qrRenderedCode = result.data.code;
      }
      const status = document.getElementById('qr-stream-status');
      if (status) status.textContent = QR_ACTIVE_STATUS;
    } catch (error) {
      const status = document.getElementById('qr-stream-status');
      if (status) status.textContent = `Koneksi terputus; mencoba lagi... (${error.message})`;
    } finally {
      qrPollInFlight = false;
    }
  };

  poll();
  qrPollTimer = setInterval(poll, 1000);
}

function stopQrPolling() {
  if (qrPollTimer !== null) {
    clearInterval(qrPollTimer);
    qrPollTimer = null;
  }
}
