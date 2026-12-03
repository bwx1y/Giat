<?php
require_once __DIR__ . '/delete-modal-helper.php';

render_delete_confirm_modal(
    modalId: 'modal-delete-confirm',
    title: 'Konfirmasi Hapus',
    bodyHtml: '<p id="delete-confirm-message">Yakin ingin menghapus data ini?</p>',
    confirmButtonId: 'confirm-delete-action',
    onConfirmJs: 'confirmDeleteAction()',
    titleElementId: 'delete-confirm-title'
);
