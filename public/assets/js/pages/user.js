// ============================================================
// pages/user.js — Dashboard & riwayat anggota (member)
// ============================================================

let attendanceCameraStream = null;
let attendanceQrDetector = null;
let attendanceScanCanvas = null;
let attendanceScanCtx = null;
let attendanceScanFrame = null;
let attendanceScanBusy = false;
let attendanceScannerStarting = false;
let attendanceScannerGeneration = 0;
let lastScannedQrValue = null;
let attendanceLastScanTime = 0;      // throttle — hindari scan terlalu cepat
let attendanceErrorCooldown = 0;     // timestamp sampai kapan QR yg sama diblokir setelah error
let attendanceScanStartedAt = 0;     // kapan scanner mulai mencari QR (untuk hint)
let attendanceScanBusySince = 0;     // watchdog: kapan kunci scan diambil

// ==== State verifikasi OTP absensi ====
let otpFlowContext = null;        // { eventId, meetingId, email }
let otpCountdownInterval = null;  // interval countdown timer
let otpSubmitting = false;        // lock cegah submit ganda
let otpBoxesBound = false;        // flag: input event sudah terpasang

function scrollToUserEventBlock(eventId) {
  const el = document.getElementById(`user-event-block-${eventId}`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function renderUserDashboard() {
  const container = document.getElementById('user-events-progress-container');
  if (!container) return;
  container.innerHTML = '';

  const progressRows = Array.isArray(window.dbUserDashboardProgress)
    ? window.dbUserDashboardProgress
    : [];
  const joinedEvents = Array.isArray(window.dbUserEvents)
    ? window.dbUserEvents
    : [];

  const events = new Map();
  joinedEvents.forEach(ev => {
    const rawEvId = resolveEventId(ev);
    if (rawEvId === null) return;
    const eventId = String(rawEvId);
    if (!events.has(eventId)) {
      events.set(eventId, {
        id: Number(rawEvId),
        name: ev.title || '',
        startDate: ev.start_date || '',
        endDate: ev.end_date || '',
        location: ev.location || '',
        status: ev.status || 'Not started',
        myRole: ev.my_role || 'Member',
        subEvents: [],
      });
    }
  });

  progressRows.forEach(row => {
    const eventId = String(row.event_id);
    if (!events.has(eventId)) {
      events.set(eventId, {
        id: Number(row.event_id),
        name: row.event_title,
        startDate: row.event_start_date,
        endDate: row.event_end_date,
        location: '',
        status: 'Not started',
        myRole: '',
        subEvents: [],
      });
    }
    events.get(eventId).subEvents.push(row);
  });

  const allUserEvents = Array.from(events.values());
  renderNearestSubEventCard('user-nearest-event-container', allUserEvents);
  const nearestEvent = findNearestEventByDate(allUserEvents);

  if (allUserEvents.length === 0) {
    container.innerHTML = '<div class="card"><div class="card-body">Belum ada event yang diikuti.</div></div>';
    return;
  }

  const now = new Date();
  allUserEvents.sort((a, b) => {
    const rA = rankScheduleCloseness(a.startDate, a.endDate, a.status, true, now);
    const rB = rankScheduleCloseness(b.startDate, b.endDate, b.status, true, now);
    return (rA.tier - rB.tier) || (rA.distanceMs - rB.distanceMs) || (rA.secondaryMs - rB.secondaryMs);
  });

  const visibleUserEvents = allUserEvents.slice(0, 1);

  visibleUserEvents.forEach(ev => {
    let completedCount = 0;
    let eventPoints = 0;
    const rowsHtml = ev.subEvents.length === 0
      ? '<div style="padding:12px 14px;font-size:13px;color:var(--slate-400);background:var(--slate-50);border-radius:8px;">Belum ada Sub Event yang dijadwalkan pada event ini.</div>'
      : ev.subEvents.map(sub => {
        const status = sub.status_kehadiran || 'Upcoming';
        const point = Number(sub.point_obtained) || 0;
        const statusCls = status === 'Hadir'
          ? 'status-hadir'
          : status === 'Tidak Hadir'
            ? 'status-absen'
            : 'status-upcoming';
        const statusIcon = status === 'Hadir'
          ? '<i class="fa-solid fa-check"></i>'
          : status === 'Tidak Hadir'
            ? '<i class="fa-solid fa-xmark"></i>'
            : '<i class="fa-regular fa-circle"></i>';
        const pointText = status === 'Upcoming'
          ? '<span style="color:var(--slate-400)">Upcoming</span>'
          : `<strong class="${point > 0 ? 'point-positive' : 'point-negative'}">${point > 0 ? '+' : ''}${point} Point</strong>`;
        const date = formatUserDashboardDate(sub.meeting_start_date);
        const startTime = formatUserDashboardTime(sub.meeting_start_date);
        const endTime = formatUserDashboardTime(sub.meeting_end_date);

        if (status !== 'Upcoming') completedCount++;
        eventPoints += point;

        return `
          <div class="user-subevent-row ${statusCls}">
            <div style="display:flex;align-items:center;">
              <span class="subevent-status-icon">${statusIcon}</span>
              <div>
                <strong>${escapeUserDashboardText(sub.meeting_title || '')}</strong>
                <span style="font-size:12px;color:var(--slate-400);margin-left:8px;">· ${escapeUserDashboardText(date)}, ${escapeUserDashboardText(startTime)}${endTime ? ` - ${escapeUserDashboardText(endTime)}` : ''}</span>
              </div>
            </div>
            <div>${pointText}</div>
          </div>
        `;
      }).join('');

    const computedStatus = computeScheduleStatus(ev.startDate, ev.endDate, ev.status, true);
    const statusBadgeCls = getScheduleBadgeClass(computedStatus, 'badge-blue', 'badge-gray');
    const isNearest = nearestEvent && String(nearestEvent.id) === String(ev.id);
    const nearestBadgeHtml = isNearest
      ? '<span class="badge badge-blue" style="margin-left:6px;"><i class="fa-solid fa-bolt"></i> Terdekat</span>'
      : '';
    const roleBadgeHtml = ev.myRole
      ? `<span class="badge ${String(ev.myRole).toLowerCase() === 'admin' ? 'badge-purple' : 'badge-gray'}" style="margin-left:6px;">${String(ev.myRole).toLowerCase() === 'admin' ? 'PIC' : 'Anggota'}</span>`
      : '';

    const dateRange = ev.startDate && ev.endDate
      ? `${formatUserDashboardDate(ev.startDate)} s/d ${formatUserDashboardDate(ev.endDate)}`
      : (ev.startDate ? formatUserDashboardDate(ev.startDate) : 'Belum diatur');
    const block = document.createElement('div');
    block.className = 'user-event-block';
    block.id = `user-event-block-${ev.id}`;
    if (isNearest) {
      block.style.borderColor = 'var(--blue-300)';
    }
    block.innerHTML = `
      <div class="user-event-head">
        <div>
          <div class="user-event-title">
            ${escapeUserDashboardText(ev.name || '')}
            <span class="badge ${statusBadgeCls}" style="margin-left:8px;">${escapeUserDashboardText(computedStatus)}</span>
            ${roleBadgeHtml}
            ${nearestBadgeHtml}
          </div>
          <div class="user-event-dates"><i class="fa-regular fa-calendar"></i> ${escapeUserDashboardText(dateRange)}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:12px;color:var(--slate-400);">Progress Selesai</div>
          <div style="font-weight:700;font-size:14px;color:var(--navy);">${completedCount} / ${ev.subEvents.length} Sub Event Selesai</div>
          <div style="font-size:12px;margin-top:2px;">
            Total Point Event: <strong style="color:var(--blue-600);font-size:13px;">${eventPoints >= 0 ? '+' + eventPoints : eventPoints} Point</strong>
          </div>
        </div>
      </div>
      <div style="font-size:12.5px;font-weight:600;color:var(--navy-600);text-transform:uppercase;letter-spacing:.04em;">Daftar Sub Event:</div>
      <div class="user-subevent-list">${rowsHtml}</div>
    `;
    container.appendChild(block);
  });
}

function escapeUserDashboardText(value) {
  const element = document.createElement('span');
  element.textContent = String(value);
  return element.innerHTML;
}

function formatUserDashboardDate(value) {
  const date = String(value || '').slice(0, 10);
  return date ? formatDateId(date) : '-';
}

function formatUserDashboardTime(value) {
  return String(value || '').slice(11, 16);
}

function hasSupportedQrDecoder() {
  return typeof BarcodeDetector === 'function' || typeof jsQR === 'function';
}

function createAttendanceQrDetector() {
  if (typeof BarcodeDetector !== 'function') return null;
  try {
    return new BarcodeDetector({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}

async function requestAttendanceCameraStream() {
  // Constraint lengkap: resolusi tinggi + continuous autofocus
  const preferredConstraints = {
    audio: false,
    video: {
      facingMode: { ideal: 'environment' },
      width:  { ideal: 1280, min: 640 },
      height: { ideal: 720,  min: 480 },
    },
  };

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(preferredConstraints);
  } catch {
    // Fallback: lepas semua constraint video selain facingMode
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
    } catch {
      // Fallback terakhir: kamera mana saja
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    }
  }

  // Aktifkan continuous autofocus jika browser mendukung
  const videoTrack = stream.getVideoTracks()[0];
  if (videoTrack) {
    const caps = videoTrack.getCapabilities?.() || {};
    const constraints = {};
    if (caps.focusMode?.includes?.('continuous')) {
      constraints.focusMode = 'continuous';
    }
    if (caps.zoom) {
      // Pastikan zoom di minimum supaya tidak crop QR
      constraints.zoom = caps.zoom.min ?? 1;
    }
    if (Object.keys(constraints).length > 0) {
      await videoTrack.applyConstraints(constraints).catch(() => {});
    }
  }

  return stream;
}

function decodeQrRegion(video, sx, sy, sw, sh, targetSize) {
  if (!attendanceScanCanvas) {
    attendanceScanCanvas = document.createElement('canvas');
    attendanceScanCtx = attendanceScanCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!attendanceScanCtx) return null;

  const scale = targetSize / Math.max(sw, sh);
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));

  if (attendanceScanCanvas.width !== width || attendanceScanCanvas.height !== height) {
    attendanceScanCanvas.width = width;
    attendanceScanCanvas.height = height;
  }

  attendanceScanCtx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
  const imageData = attendanceScanCtx.getImageData(0, 0, width, height);
  const decoded = jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
  return decoded?.data || null;
}

async function detectAttendanceQrValue(video) {
  if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }

  if (attendanceQrDetector) {
    try {
      const detections = await attendanceQrDetector.detect(video);
      return detections[0]?.rawValue || null;
    } catch (error) {
      if (typeof jsQR !== 'function') throw error;
      // Fallback ke jsQR jika BarcodeDetector gagal pada runtime browser
      attendanceQrDetector = null;
    }
  }

  if (typeof jsQR !== 'function') return null;

  const vw = video.videoWidth;
  const vh = video.videoHeight;

  // Pass 1: crop area panduan (0.7 × sisi terpendek), upscale ke 640 px.
  const side = Math.round(Math.min(vw, vh) * 0.7);
  const sx = Math.round((vw - side) / 2);
  const sy = Math.round((vh - side) / 2);
  const cropped = decodeQrRegion(video, sx, sy, side, side, 640);
  if (cropped) return cropped;

  // Pass 2: seluruh frame, maksimal 720 px.
  return decodeQrRegion(video, 0, 0, vw, vh, 720);
}

async function openAttendanceQrScanner() {
  openModal('modal-scanner');
  if (attendanceCameraStream || attendanceScannerStarting) return;

  const status = document.getElementById('qr-scanner-status');
  const video = document.getElementById('qr-scanner-video');
  const frame = video?.closest('.scanner-frame');
  if (!status || !video || !frame) return;

  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = `Kamera tidak tersedia di ${location.origin}. Buka lewat https:// atau localhost.`;
    return;
  }
  if (!hasSupportedQrDecoder()) {
    status.textContent = 'Decoder QR belum tersedia. Muat ulang halaman atau gunakan browser terbaru.';
    return;
  }

  const generation = ++attendanceScannerGeneration;
  attendanceScannerStarting = true;
  lastScannedQrValue = null;
  status.textContent = 'Meminta izin kamera...';

  try {
    attendanceQrDetector = createAttendanceQrDetector();
    const stream = await requestAttendanceCameraStream();

    if (
      generation !== attendanceScannerGeneration
      || !document.getElementById('modal-scanner')?.classList.contains('open')
    ) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }

    attendanceCameraStream = stream;
    video.srcObject = stream;
    frame.classList.add('has-camera');
    await video.play();

    // Tunggu kamera warm-up: beri waktu autofokus settle sebelum mulai deteksi
    await new Promise(resolve => setTimeout(resolve, 800));

    // Cek lagi setelah delay — user mungkin sudah tutup modal
    if (
      generation !== attendanceScannerGeneration
      || !document.getElementById('modal-scanner')?.classList.contains('open')
    ) {
      return;
    }

    status.textContent = 'Kamera aktif. Arahkan ke QR absensi.';
    attendanceLastScanTime = 0;
    attendanceScanStartedAt = performance.now();
    scanAttendanceQrFrame();
  } catch (error) {
    if (generation === attendanceScannerGeneration) {
      stopAttendanceQrScanner();
      status.textContent = `Kamera tidak dapat dibuka: ${error.message}`;
      showToast('Tidak dapat membuka kamera untuk scan QR.', 'error');
    }
  } finally {
    if (generation === attendanceScannerGeneration) {
      attendanceScannerStarting = false;
    }
  }
}

async function scanAttendanceQrFrame() {
  if (!attendanceCameraStream) return;

  const now = performance.now();
  if (attendanceScanBusy) {
    if (now - attendanceScanBusySince > 25000) {
      attendanceScanBusy = false; // paksa lepas kunci
    } else {
      attendanceScanFrame = requestAnimationFrame(scanAttendanceQrFrame);
      return;
    }
  }

  // Throttle: scan maksimal 1× per 150ms — beri napas ke autofokus
  if (now - attendanceLastScanTime < 150) {
    attendanceScanFrame = requestAnimationFrame(scanAttendanceQrFrame);
    return;
  }
  // Jika baru saja error atau modal notifikasi sedang terbuka, tahan deteksi
  if (now < attendanceErrorCooldown || document.getElementById('modal-toast')?.classList.contains('open')) {
    attendanceScanFrame = requestAnimationFrame(scanAttendanceQrFrame);
    return;
  }
  attendanceLastScanTime = now;
  attendanceScanBusy = true;
  attendanceScanBusySince = now;

  try {
    const video = document.getElementById('qr-scanner-video');
    const rawValue = await detectAttendanceQrValue(video);
    if (rawValue && rawValue !== lastScannedQrValue) {
      lastScannedQrValue = rawValue;
      await submitAttendanceQr(rawValue);
    } else if (!rawValue && performance.now() - attendanceScanStartedAt > 10000) {
      const status = document.getElementById('qr-scanner-status');
      if (status) {
        status.textContent = 'QR belum terdeteksi. Dekatkan kamera (±15 cm), pastikan layar terang, dan tahan stabil.';
      }
    }
  } catch (error) {
    const status = document.getElementById('qr-scanner-status');
    if (status) status.textContent = `Gagal membaca QR: ${error.message}`;
  } finally {
    attendanceScanBusy = false;
    if (attendanceCameraStream) {
      attendanceScanFrame = requestAnimationFrame(scanAttendanceQrFrame);
    }
  }
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Server tidak merespons. Periksa koneksi lalu coba lagi.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Membaca klaim payload JWT tanpa verifikasi tanda tangan.
 * Verifikasi otentik tetap di server; di sini hanya untuk routing + cek exp cepat.
 */
function readQrTokenClaims(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const claims = JSON.parse(atob(padded));
    return claims && typeof claims === 'object' ? claims : null;
  } catch {
    return null;
  }
}

async function submitAttendanceQr(rawValue) {
  const status = document.getElementById('qr-scanner-status');
  const token = String(rawValue || '').trim();
  const claims = readQrTokenClaims(token);

  if (!claims) {
    if (status) status.textContent = 'QR tidak dikenali. Arahkan kamera ke QR absensi GIAT.';
    return;
  }

  const eventId = Number(claims.ev);
  const meetingId = Number(claims.mt);
  if (!Number.isInteger(eventId) || eventId <= 0 || !Number.isInteger(meetingId) || meetingId <= 0) {
    if (status) status.textContent = 'QR tidak dikenali. Arahkan kamera ke QR absensi GIAT.';
    return;
  }

  if (typeof claims.exp === 'number' && Date.now() / 1000 >= claims.exp) {
    lastScannedQrValue = null;
    if (status) status.textContent = 'QR sudah kedaluwarsa. Minta PIC menampilkan QR terbaru.';
    showToast('QR sudah kedaluwarsa. Minta PIC menampilkan QR terbaru.', 'error');
    return;
  }

  if (status) status.textContent = 'Memverifikasi QR...';
  attendanceScanStartedAt = performance.now();

  try {
    const response = await fetchWithTimeout(
      `/member/event/${eventId}/meeting/${meetingId}/qr`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ code: token }),
      },
      20000
    );
    const result = await response.json().catch(() => null);

    if (!result) {
      throw new Error(`Respons server tidak valid (HTTP ${response.status}).`);
    }

    // ── Phase 1 sukses: server minta verifikasi OTP ──────────────────────────
    if (result.status === 'pending_verification') {
      const expiresIn = Number(result.data?.expires_in) || 120;
      const email = result.data?.email || '';
      stopAttendanceQrScanner(); // juga clearOtpState()
      closeModal('modal-scanner');
      // Set context SETELAH stop scanner (stop memanggil clearOtpState)
      otpFlowContext = { eventId, meetingId, email };
      openOtpModal(email, expiresIn);
      return;
    }

    // ── Phase 1 gagal: QR tidak valid (409 atau error lain) ──────────────────
    if (!response.ok || result.status !== 'success') {
      // Reset lastScannedQrValue agar scan QR baru bisa langsung diproses
      lastScannedQrValue = null;
      // Cooldown 3 detik — cegah spam ke server jika QR sama masih di depan kamera
      attendanceErrorCooldown = performance.now() + 3000;
      const msg = result.message || 'Presensi gagal dicatat.';
      if (status) status.textContent = msg;
      showToast(msg, 'error');
      return;
    }

    // ── Sukses langsung (tanpa OTP) ──────────────────────────────────────────
    stopAttendanceQrScanner();
    closeModal('modal-scanner');
    showToast('Presensi berhasil dicatat.', 'success');
    setTimeout(() => window.location.reload(), 1200);
  } catch (error) {
    // Reset agar QR bisa discan ulang
    lastScannedQrValue = null;
    attendanceErrorCooldown = performance.now() + 3000;
    const msg = error.message || 'Presensi gagal dicatat.';
    if (status) status.textContent = msg;
    showToast(msg, 'error');
  }
}

function stopAttendanceQrScanner() {
  attendanceScannerGeneration++;
  attendanceScannerStarting = false;
  if (attendanceScanFrame !== null) {
    cancelAnimationFrame(attendanceScanFrame);
    attendanceScanFrame = null;
  }
  if (attendanceCameraStream) {
    attendanceCameraStream.getTracks().forEach(track => track.stop());
    attendanceCameraStream = null;
  }
  const video = document.getElementById('qr-scanner-video');
  video?.pause();
  if (video) video.srcObject = null;
  video?.closest('.scanner-frame')?.classList.remove('has-camera');
  attendanceQrDetector = null;
  attendanceScanCanvas = null;
  attendanceScanCtx = null;
  attendanceScanBusy = false;
  attendanceLastScanTime = 0;
  attendanceErrorCooldown = 0;
  attendanceScanStartedAt = 0;
  attendanceScanBusySince = 0;
  // Reset OTP state agar tidak ada sisa dari sesi sebelumnya
  clearOtpState();
}

// ============================================================
// OTP flow helpers
// ============================================================

function clearOtpState() {
  otpFlowContext = null;
  otpSubmitting = false;
  if (otpCountdownInterval !== null) {
    clearInterval(otpCountdownInterval);
    otpCountdownInterval = null;
  }
}

function openOtpModal(email, expiresIn) {
  const emailEl = document.getElementById('otp-email-display');
  const timerEl = document.getElementById('otp-timer');
  const errorEl = document.getElementById('otp-error');
  const submitBtn = document.getElementById('otp-submit-btn');
  const submitLabel = document.getElementById('otp-submit-label');
  const boxes = document.querySelectorAll('#otp-boxes .otp-box');

  if (!emailEl || !timerEl || boxes.length === 0) return;

  // Reset tampilan
  if (emailEl) emailEl.textContent = email || '—';
  if (errorEl) { errorEl.style.display = 'none'; errorEl.textContent = ''; }
  if (submitBtn) submitBtn.disabled = false;
  if (submitLabel) submitLabel.textContent = 'Kirim OTP';
  boxes.forEach(b => { b.value = ''; b.disabled = false; b.classList.remove('otp-box-error'); });

  // Pasang event keyboard navigasi antar kotak (hanya sekali)
  if (!otpBoxesBound) {
    otpBoxesBound = true;
    boxes.forEach((box, idx) => {
      box.addEventListener('input', () => {
        // Bersihkan input non-digit
        box.value = box.value.replace(/\D/g, '').slice(-1);
        if (box.value && idx < boxes.length - 1) {
          boxes[idx + 1].focus();
        }
      });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && idx > 0) {
          boxes[idx - 1].focus();
        }
        if (e.key === 'Enter') {
          submitOtpCode();
        }
      });
      box.addEventListener('paste', (e) => {
        e.preventDefault();
        const pasted = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
        [...pasted].slice(0, boxes.length).forEach((ch, i) => {
          if (boxes[i]) boxes[i].value = ch;
        });
        const nextEmpty = [...boxes].findIndex(b => !b.value);
        (boxes[nextEmpty !== -1 ? nextEmpty : boxes.length - 1]).focus();
      });
    });
  }

  // Mulai countdown
  if (otpCountdownInterval !== null) clearInterval(otpCountdownInterval);
  let remaining = Math.max(0, Math.floor(expiresIn));

  function updateTimer() {
    if (!timerEl) return;
    const m = String(Math.floor(remaining / 60)).padStart(2, '0');
    const s = String(remaining % 60).padStart(2, '0');
    timerEl.textContent = `${m}:${s}`;
    if (remaining <= 0) {
      clearInterval(otpCountdownInterval);
      otpCountdownInterval = null;
      setOtpExpired();
    }
    remaining--;
  }
  updateTimer();
  otpCountdownInterval = setInterval(updateTimer, 1000);

  // Fokus ke kotak pertama setelah modal terbuka
  const el = document.getElementById('modal-otp');
  if (el) {
    el.classList.add('open');
    setTimeout(() => boxes[0]?.focus(), 100);
  }
}

function setOtpExpired() {
  const errorEl = document.getElementById('otp-error');
  const submitBtn = document.getElementById('otp-submit-btn');
  const boxes = document.querySelectorAll('#otp-boxes .otp-box');
  if (errorEl) {
    errorEl.textContent = 'Kode OTP telah kedaluwarsa. Silakan scan QR ulang.';
    errorEl.style.display = 'block';
  }
  if (submitBtn) submitBtn.disabled = true;
  boxes.forEach(b => { b.disabled = true; });
}

function closeOtpModal() {
  const el = document.getElementById('modal-otp');
  if (el) el.classList.remove('open');
  clearOtpState();
  // Pastikan lastScannedQrValue direset agar user bisa scan ulang
  lastScannedQrValue = null;
}

async function submitOtpCode() {
  if (otpSubmitting || !otpFlowContext) return;

  const boxes = document.querySelectorAll('#otp-boxes .otp-box');
  const errorEl = document.getElementById('otp-error');
  const submitBtn = document.getElementById('otp-submit-btn');
  const submitLabel = document.getElementById('otp-submit-label');

  const otp = [...boxes].map(b => b.value.trim()).join('');
  if (otp.length !== 5 || !/^\d{5}$/.test(otp)) {
    if (errorEl) {
      errorEl.textContent = 'Masukkan 5 digit kode OTP.';
      errorEl.style.display = 'block';
    }
    boxes[0]?.focus();
    return;
  }

  otpSubmitting = true;
  if (errorEl) { errorEl.style.display = 'none'; errorEl.textContent = ''; }
  if (submitBtn) submitBtn.disabled = true;
  if (submitLabel) submitLabel.textContent = 'Memverifikasi...';
  boxes.forEach(b => { b.disabled = true; b.classList.remove('otp-box-error'); });

  const { eventId, meetingId } = otpFlowContext;

  try {
    const response = await fetchWithTimeout(
      `/member/event/${eventId}/meeting/${meetingId}/qr`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ otp }),
      },
      20000
    );
    const result = await response.json().catch(() => null);

    if (response.status === 201 && result?.status === 'success') {
      // Sukses — tutup modal, toast, reload
      closeOtpModal();
      showToast('Presensi berhasil dicatat.', 'success');
      setTimeout(() => window.location.reload(), 1200);
      return;
    }

    if (response.status === 422) {
      // OTP salah — boleh retry
      const msg = result?.message || 'Kode OTP tidak valid. Silakan coba lagi.';
      if (errorEl) { errorEl.textContent = msg; errorEl.style.display = 'block'; }
      boxes.forEach(b => { b.disabled = false; b.classList.add('otp-box-error'); });
      if (submitBtn) submitBtn.disabled = false;
      if (submitLabel) submitLabel.textContent = 'Kirim OTP';
      // Kosongkan dan fokus ulang
      boxes.forEach(b => { b.value = ''; b.classList.add('otp-box-error'); });
      boxes[0]?.focus();
      otpSubmitting = false;
      return;
    }

    if (response.status === 410 || response.status === 404) {
      // Expired atau belum scan — tutup form, arahkan scan ulang
      const msg = response.status === 410
        ? (result?.message || 'Sesi OTP telah kedaluwarsa. Silakan scan QR ulang.')
        : (result?.message || 'Sesi tidak ditemukan. Silakan scan QR ulang.');
      closeOtpModal();
      showToast(msg, 'error');
      lastScannedQrValue = null;
      return;
    }

    // Error lain
    throw new Error(result?.message || `Verifikasi gagal (HTTP ${response.status}).`);
  } catch (error) {
    if (errorEl) {
      errorEl.textContent = error.message || 'Terjadi kesalahan. Silakan coba lagi.';
      errorEl.style.display = 'block';
    }
    boxes.forEach(b => { b.disabled = false; });
    if (submitBtn) submitBtn.disabled = false;
    if (submitLabel) submitLabel.textContent = 'Kirim OTP';
    otpSubmitting = false;
  }
}

function renderUserHistory() {
  const tbody = document.getElementById('user-history-tbody');
  tbody.innerHTML = '';

  const userItems = Array.isArray(window.dbUserHistory) ? window.dbUserHistory : [];
  if (userItems.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--slate-400);">Belum ada riwayat kehadiran.</td></tr>';
    if (typeof renderPagination === 'function' && window.dbUserHistoryPagination) {
      renderPagination('user-history-pagination', window.dbUserHistoryPagination);
    }
    return;
  }

  userItems.forEach(item => {
    const isHadir = item.status === 'Present';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escapeHtml(item.main_event)}</strong></td>
      <td><span class="subevent-tree-badge"><i class="fa-solid fa-sitemap"></i> ${escapeHtml(item.sub_event)}</span></td>
      <td>${escapeHtml(item.date)}</td>
      <td><span class="badge ${isHadir ? 'badge-green' : 'badge-red'}">${isHadir ? 'Hadir' : 'Tidak Hadir'}</span></td>
      <td>${item.method !== '—' ? `<span class="badge badge-blue">${escapeHtml(item.method)}</span>` : '—'}</td>
      <td><strong class="${isHadir ? 'point-positive' : 'point-negative'}">${escapeHtml(item.point)}</strong></td>
    `;
    tbody.appendChild(tr);
  });

  if (typeof renderPagination === 'function' && window.dbUserHistoryPagination) {
    renderPagination('user-history-pagination', window.dbUserHistoryPagination);
  }
}
