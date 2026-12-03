<div class="modal-overlay modal-toast-overlay" id="modal-toast">
  <div class="modal modal-toast-card" role="alertdialog" aria-modal="true" aria-labelledby="modal-toast-title" aria-describedby="modal-toast-message" onclick="event.stopPropagation()">
    <div class="modal-header">
      <div class="modal-toast-heading">
        <span class="modal-toast-icon is-info" id="modal-toast-icon">
          <i class="fa-solid fa-circle-info" id="modal-toast-icon-el"></i>
        </span>
        <h3 id="modal-toast-title">Informasi</h3>
      </div>
      <button type="button" class="modal-close" onclick="closeModal('modal-toast')" aria-label="Tutup">&times;</button>
    </div>
    <div class="modal-body">
      <p class="modal-toast-message" id="modal-toast-message"></p>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-blue" id="modal-toast-ok" onclick="closeModal('modal-toast')">Tutup</button>
    </div>
  </div>
</div>
