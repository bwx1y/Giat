<?php
require_once __DIR__ . '/subevent-modal-helper.php';

render_subevent_form_modal([
    'modal_id'         => 'modal-edit-subevent',
    'title_id'         => 'modal-edit-subevent-title',
    'title_text'       => 'Edit Sub Event',
    'form_id'          => 'form-edit-subevent',
    'on_submit'        => 'return saveEditedSubEvent(event)',
    'meeting_action'   => 'update',
    'parent_input_id'  => 'edit-sub-parent-select',
    'meeting_input_id' => 'edit-sub-id',
    'name_id'          => 'edit-sub-name',
    'start_id'         => 'edit-sub-start',
    'end_id'           => 'edit-sub-end',
    'loc_id'           => 'edit-sub-loc',
    'submit_icon'      => 'fa-solid fa-floppy-disk',
    'submit_label'     => 'Simpan Perubahan',
]);
