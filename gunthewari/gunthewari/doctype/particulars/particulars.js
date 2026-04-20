// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on('Particulars', {

    regularization_charges(frm) {
        make_radio_behavior(frm, 'regularization_charges');
        handle_other_checks(frm);
    },

    building_charges(frm) {
        make_radio_behavior(frm, 'building_charges');
        handle_other_checks(frm);
    },

    mutation_charges(frm) {
        make_radio_behavior(frm, 'mutation_charges');
        handle_other_checks(frm);
    },

    merging_charges(frm) {
        make_radio_behavior(frm, 'merging_charges');
        handle_other_checks(frm);
    },

    separation_charges(frm) {
        make_radio_behavior(frm, 'separation_charges');
        handle_other_checks(frm);
    },

    is_advice_note(frm) {

        if (frm.doc.is_advice_note) {
            frm.set_value({
                regularization_charges: 1,
                building_charges: 0,
                merging_charges: 0,
                separation_charges: 0
            });
        }
    },

});

function make_radio_behavior(frm, selected_field) {
    const checkboxes = [
        'regularization_charges',
        'building_charges',
        'mutation_charges',
        'merging_charges',
        'separation_charges'
    ];

    if (frm.doc[selected_field]) {
        checkboxes.forEach(field => {
            if (field !== selected_field) {
                frm.set_value(field, 0);
            }
        });
    }
}
function handle_other_checks(frm) {

    const any_other_checked =
        frm.doc.regularization_charges ||
        frm.doc.mutation_charges ||
        frm.doc.building_charges ||
        frm.doc.merging_charges ||
        frm.doc.separation_charges;

    if (any_other_checked) {
        frm.set_value("is_advice_note", 0);
    }
}
