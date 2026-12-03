<?php
require_once __DIR__ . '/subevent-modal-helper.php';

render_subevent_form_modal([
    'modal_id'        => 'modal-add-subevent',
    'title_id'        => 'modal-subevent-title',
    'title_text'      => 'Tambah Sub Event',
    'form_id'         => 'form-add-subevent',
    'on_submit'       => 'return saveNewSubEvent(event)',
    'meeting_action'  => 'create',
    'parent_input_id' => 'new-sub-parent-select',
    'name_id'         => 'new-sub-name',
    'start_id'        => 'new-sub-start',
    'end_id'          => 'new-sub-end',
    'loc_id'          => 'new-sub-loc',
    'submit_icon'     => 'fa-solid fa-plus',
    'submit_label'    => 'Simpan Sub Event',
]);
