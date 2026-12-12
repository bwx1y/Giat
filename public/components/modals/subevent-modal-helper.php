<?php

if (!function_exists('render_subevent_form_modal')) {
    /**
     * Render modal form untuk Tambah atau Edit Sub Event dengan desain seragam.
     */
    function render_subevent_form_modal(array $cfg): void
    {
        $modalId     = htmlspecialchars($cfg['modal_id'], ENT_QUOTES, 'UTF-8');
        $titleId     = htmlspecialchars($cfg['title_id'], ENT_QUOTES, 'UTF-8');
        $titleText   = htmlspecialchars($cfg['title_text'], ENT_QUOTES, 'UTF-8');
        $formId      = htmlspecialchars($cfg['form_id'], ENT_QUOTES, 'UTF-8');
        $onSubmit    = htmlspecialchars($cfg['on_submit'], ENT_QUOTES, 'UTF-8');
        $actionVal   = htmlspecialchars($cfg['meeting_action'], ENT_QUOTES, 'UTF-8');
        $parentId    = htmlspecialchars($cfg['parent_input_id'], ENT_QUOTES, 'UTF-8');
        $meetingIdEl = isset($cfg['meeting_input_id'])
            ? htmlspecialchars($cfg['meeting_input_id'], ENT_QUOTES, 'UTF-8')
            : null;
        $nameId      = htmlspecialchars($cfg['name_id'], ENT_QUOTES, 'UTF-8');
        $startId     = htmlspecialchars($cfg['start_id'], ENT_QUOTES, 'UTF-8');
        $endId       = htmlspecialchars($cfg['end_id'], ENT_QUOTES, 'UTF-8');
        $locId       = htmlspecialchars($cfg['loc_id'], ENT_QUOTES, 'UTF-8');
        $submitIcon  = htmlspecialchars($cfg['submit_icon'], ENT_QUOTES, 'UTF-8');
        $submitLabel = htmlspecialchars($cfg['submit_label'], ENT_QUOTES, 'UTF-8');
        ?>
<div class="modal-overlay" id="<?= $modalId ?>">
  <div class="modal" onclick="event.stopPropagation()">
    <div class="modal-header">
      <h3 id="<?= $titleId ?>"><?= $titleText ?></h3>
      <button type="button" class="modal-close" onclick="closeModal('<?= $modalId ?>')">&times;</button>
    </div>
    <form method="POST" id="<?= $formId ?>" onsubmit="<?= $onSubmit ?>">
      <?= csrf_field() ?>
      <input type="hidden" name="meeting_action" value="<?= $actionVal ?>" />
      <?php if ($meetingIdEl !== null): ?>
        <input type="hidden" name="meeting_id" id="<?= $meetingIdEl ?>" />
      <?php endif; ?>
      <div class="modal-body">
        <input type="hidden" id="<?= $parentId ?>" />
        <div class="field-group">
          <label for="<?= $nameId ?>">Nama Sub Event</label>
          <input type="text" name="title" id="<?= $nameId ?>" maxlength="255" placeholder="Contoh: Rapat Persiapan 1, Technical Meeting, dll" required />
        </div>
        <div class="field-row">
          <div class="field-group">
            <label for="<?= $startId ?>">Mulai</label>
            <input type="text" name="start_date" id="<?= $startId ?>" class="datetimepicker" placeholder="Pilih tanggal &amp; jam mulai" required />
          </div>
          <div class="field-group">
            <label for="<?= $endId ?>">Selesai</label>
            <input type="text" name="end_date" id="<?= $endId ?>" class="datetimepicker" placeholder="Pilih tanggal &amp; jam selesai" required />
          </div>
        </div>
        <div class="field-group">
          <label for="<?= $locId ?>">Lokasi / Ruangan</label>
          <input type="text" name="location" id="<?= $locId ?>" maxlength="255" placeholder="Ruang Meeting A / Zoom Link" />
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" onclick="closeModal('<?= $modalId ?>')">Batal</button>
        <button type="submit" class="btn btn-blue"><i class="<?= $submitIcon ?>"></i> <?= $submitLabel ?></button>
      </div>
    </form>
  </div>
</div>
<?php
    }
}
?>
<script>
  if (!window.__subeventDatetimePickerInit) {
    window.__subeventDatetimePickerInit = true;
    document.addEventListener('DOMContentLoaded', function () {
      if (typeof flatpickr === 'function') {
        flatpickr('.datetimepicker', {
          enableTime: true,
          time_24hr: true,
          dateFormat: 'Y-m-d H:i',
          allowInput: true,
        });
      }
    });
  }
</script>
