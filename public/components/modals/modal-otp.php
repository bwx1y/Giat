<div class="modal-overlay" id="modal-otp">
  <div class="modal">
    <div class="modal-header">
      <h3>Verifikasi OTP Absensi</h3>
      <button class="modal-close" onclick="closeOtpModal()">&times;</button>
    </div>
    <div class="modal-body">
      <p class="otp-email-hint">
        Kode OTP telah dikirim ke <strong id="otp-email-display"></strong>
      </p>
      <div class="otp-boxes" id="otp-boxes" role="group" aria-label="Masukkan 5 digit OTP">
        <input class="otp-box" type="text" inputmode="numeric" pattern="[0-9]" maxlength="1" aria-label="Digit OTP ke-1" autocomplete="one-time-code" />
        <input class="otp-box" type="text" inputmode="numeric" pattern="[0-9]" maxlength="1" aria-label="Digit OTP ke-2" />
        <input class="otp-box" type="text" inputmode="numeric" pattern="[0-9]" maxlength="1" aria-label="Digit OTP ke-3" />
        <input class="otp-box" type="text" inputmode="numeric" pattern="[0-9]" maxlength="1" aria-label="Digit OTP ke-4" />
        <input class="otp-box" type="text" inputmode="numeric" pattern="[0-9]" maxlength="1" aria-label="Digit OTP ke-5" />
      </div>
      <p class="otp-countdown" id="otp-countdown" role="status">
        Berlaku selama <strong id="otp-timer">10:00</strong>
      </p>
      <p class="otp-error" id="otp-error" role="alert" style="display:none;"></p>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeOtpModal()">Batal</button>
      <button class="btn btn-primary" id="otp-submit-btn" onclick="submitOtpCode()">
        <span id="otp-submit-label">Kirim OTP</span>
      </button>
    </div>
  </div>
</div>
