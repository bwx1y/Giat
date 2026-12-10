// ============================================================
// ui.js — Toast, modal, sidebar, topbar
// ============================================================

function showToast(msg, type = 'info') {
  const modal = document.getElementById('modal-toast');
  const titleEl = document.getElementById('modal-toast-title');
  const messageEl = document.getElementById('modal-toast-message');
  const iconWrap = document.getElementById('modal-toast-icon');
  const iconEl = document.getElementById('modal-toast-icon-el');
  const okBtn = document.getElementById('modal-toast-ok');

  if (!modal || !titleEl || !messageEl) return;

  const variants = {
    success: { title: 'Berhasil', icon: 'fa-circle-check', cls: 'is-success' },
    error:   { title: 'Terjadi Kesalahan', icon: 'fa-circle-xmark', cls: 'is-error' },
    warning: { title: 'Peringatan', icon: 'fa-triangle-exclamation', cls: 'is-warning' },
    info:    { title: 'Informasi', icon: 'fa-circle-info', cls: 'is-info' },
  };
  const cfg = variants[type] || variants.info;

  titleEl.textContent = cfg.title;
  messageEl.textContent = String(msg ?? '');

  if (iconWrap) {
    iconWrap.className = `modal-toast-icon ${cfg.cls}`;
  }
  if (iconEl) {
    iconEl.className = `fa-solid ${cfg.icon}`;
  }

  openModal('modal-toast');
  if (okBtn) {
    setTimeout(() => okBtn.focus(), 50);
  }
}

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && document.getElementById('modal-toast')?.classList.contains('open')) {
    closeModal('modal-toast');
  }
});

function openModal(id) {
  if (id === 'modal-add-event' && currentRole !== 'superadmin') {
    showToast('Admin tidak dapat membuat Event Utama. Hanya Super Admin yang berhak.', 'error');
    return;
  }
  if (id === 'modal-add-subevent' && currentRole === 'superadmin') {
    showToast('Super Admin tidak dapat membuat Sub Event. Sub Event hanya dapat dibuat oleh Admin.', 'error');
    return;
  }
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
  if (id === 'modal-qr') {
    stopQrPolling();
  }
  if (id === 'modal-scanner') {
    stopAttendanceQrScanner();
  }
  if (id === 'modal-otp' && typeof clearOtpState === 'function') {
    // Hanya bersihkan state; classList sudah di-handle closeModal di atas
    clearOtpState();
    lastScannedQrValue = null;
  }
  if (id === 'modal-delete-confirm' && typeof clearDeleteConfirmState === 'function') {
    clearDeleteConfirmState();
  }
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  const overlay = document.getElementById('sidebar-overlay');
  overlay.style.display = overlay.style.display === 'block' ? 'none' : 'block';
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').style.display = 'none';
}

function applyRoleUI(role) {
  const roleBadge = document.getElementById('topbar-role-badge');
  roleBadge.textContent = userInfo[role].role;

  pageTitles.event = (role === 'superadmin') ? 'Manajemen Event Utama' : 'Event Saya';

  const btnCreateMain = document.getElementById('btn-create-event-main');
  const btnCreateDash = document.getElementById('btn-create-event-dash');
  if (btnCreateMain) btnCreateMain.style.display = (role === 'superadmin') ? 'inline-flex' : 'none';
  if (btnCreateDash) btnCreateDash.style.display = (role === 'superadmin') ? 'inline-flex' : 'none';

  // Tombol di event detail: superadmin → Tambah Peserta, PIC event ini → Tambah Sub Event
  const btnAddSub = document.getElementById('btn-add-subevent');
  const btnAddMember = document.getElementById('btn-add-member-event');
  if (btnAddSub) {
    btnAddSub.style.display = (role === 'admin' && window.isCurrentEventPic !== false) ? 'inline-flex' : 'none';
  }
  if (btnAddMember) btnAddMember.style.display = (role === 'superadmin') ? 'inline-flex' : 'none';

  const eventRootLabel = (role === 'superadmin') ? 'Event' : 'Event Saya';
  const subBcRoot = document.getElementById('sub-bc-root');
  if (subBcRoot) subBcRoot.textContent = eventRootLabel;
  const detailBcRoot = document.getElementById('detail-bc-root');
  if (detailBcRoot) detailBcRoot.textContent = eventRootLabel;
}

function buildSidebar(role) {
  const nav = document.getElementById('sidebar-nav');
  nav.innerHTML = '';
  const items = navConfig[role] || [];

  const secTitle = document.createElement('div');
  secTitle.className = 'nav-section-title';
  secTitle.textContent = (role === 'superadmin')
    ? 'Super Admin Portal'
    : (role === 'admin' ? 'Admin / PIC Portal' : 'Member Portal');
  nav.appendChild(secTitle);

  items.forEach(item => {
    const el = document.createElement('div');
    el.className = 'nav-item';
    el.dataset.page = item.id;
    el.innerHTML = `<i class="${item.icon}"></i><span>${item.label}</span>`;
    el.onclick = () => { navTo(item.id); closeSidebar(); };
    nav.appendChild(el);
  });
}

function setUserInfo(role) {
  const u = userInfo[role];
  document.getElementById('sb-name').textContent = u.name;
  document.getElementById('sb-role').textContent = u.role;
  document.getElementById('sb-avatar').textContent = u.initials;
  document.getElementById('top-avatar').textContent = u.initials;
}

function doLogout() {
  window.location.href = '/logout';
}

// Prototype function — login ditangani PHP, tidak digunakan di production
function doLogin() {
  const role = document.getElementById('login-role')?.value;
  if (!role) return;
  currentRole = role;
  document.getElementById('login-page').style.display = 'none';
  document.getElementById('app-shell').style.display = 'flex';
  applyRoleUI(role);
  buildSidebar(role);
  setUserInfo(role);
  navTo(defaultPage[role]);
  showToast('Masuk sebagai ' + userInfo[role].name + ' (' + userInfo[role].role + ')', 'success');
}
