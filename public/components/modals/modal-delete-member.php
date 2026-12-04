<?php
require_once __DIR__ . '/delete-modal-helper.php';

render_delete_confirm_modal(
    modalId: 'modal-delete-member',
    title: 'Hapus Anggota',
    bodyHtml: '<p>Yakin ingin menghapus <strong id="delete-member-name"></strong> dari daftar anggota?</p>',
    confirmButtonId: 'confirm-delete-member',
    onConfirmJs: 'confirmDeleteMember()'
);

