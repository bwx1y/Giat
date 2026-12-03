<?php

if (!function_exists('render_delete_confirm_modal')) {
    /**
     * Render a consistent delete confirmation modal using the shared modal design.
     */
    function render_delete_confirm_modal(
        string $modalId,
        string $title,
        string $bodyHtml,
        string $confirmButtonId,
        string $onConfirmJs,
        ?string $titleElementId = null
    ): void {
        $titleIdAttr = $titleElementId !== null
            ? ' id="' . htmlspecialchars($titleElementId, ENT_QUOTES, 'UTF-8') . '"'
            : '';
        $safeModalId = htmlspecialchars($modalId, ENT_QUOTES, 'UTF-8');
        $safeConfirmId = htmlspecialchars($confirmButtonId, ENT_QUOTES, 'UTF-8');
        $safeTitle = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
        ?>
<div class="modal-overlay" id="<?= $safeModalId ?>">
  <div class="modal" onclick="event.stopPropagation()">
    <div class="modal-header">
      <h3<?= $titleIdAttr ?>><?= $safeTitle ?></h3>
      <button type="button" class="modal-close" onclick="closeModal('<?= $safeModalId ?>')">&times;</button>
    </div>
    <div class="modal-body">
      <?= $bodyHtml ?>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-outline" onclick="closeModal('<?= $safeModalId ?>')">Batal</button>
      <button type="button" class="btn btn-danger" id="<?= $safeConfirmId ?>" onclick="<?= htmlspecialchars($onConfirmJs, ENT_QUOTES, 'UTF-8') ?>">Ya, Hapus</button>
    </div>
  </div>
</div>
<?php
    }
}
