// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on('Plot Charges Setting', {
    refresh(frm) {
        ['basic_rate'].forEach(table => {
            frm.set_df_property(table, 'cannot_add_rows', true);
            frm.set_df_property(table, 'cannot_delete_rows', true);
        });
    },

    onload(frm) {
        sync_child_table(frm, {
            table: 'basic_rate',
            doctype: 'Gunthewari Rate',
            existing_field: 'basic_rate',
            fields: ['name', 'basic_rate', 'enabled'],
            map_row: (row, d) => {
                row.basic_rate = d.name;
                row.basic_rate_name = d.basic_rate;
                row.enabled = d.enabled;
            }
        });

        sync_child_table(frm, {
            table: 'particulars',
            doctype: 'Particulars',
            existing_field: 'particulars',
            fields: [
                "name", "particular", "formula",
                "regularization_charges", "building_charges",
                "mutation_charges", "merging_charges", "separation_charges",
                "is_primary_charge", "particulars_formula", "enabled", "is_advice_note"
            ],
            map_row: (row, p) => {
                row.particulars = p.name;
                row.particular_name = p.particular;
                row.particular_formula = p.formula;
                row.regularization_charges = p.regularization_charges;
                row.building_charges = p.building_charges;
                row.mutation_charges = p.mutation_charges;
                row.merging_charges = p.merging_charges;
                row.separation_charges = p.separation_charges;
                row.enabled = p.enabled;
                row.is_primary_charge = p.is_primary_charge;
                row.is_advice_note = p.is_advice_note;
                row.particulars_formula = p.particulars_formula;
            }
        });

        sync_child_table(frm, {
            table: 'penalty',
            doctype: 'Particulars',
            existing_field: 'particulars',
            fields: [
                "name",
                "regularization_charges", "building_charges",
                "mutation_charges", "merging_charges", "separation_charges",
                "particulars_formula"
            ],
            map_row: (row, p) => {
                row.particulars = p.name;
                row.regularization_charges = p.regularization_charges;
                row.building_charges = p.building_charges;
                row.mutation_charges = p.mutation_charges;
                row.merging_charges = p.merging_charges;
                row.separation_charges = p.separation_charges;
                row.particulars_formula = p.particulars_formula;
            }
        });
    }
});


// Reusable Sync Function
function sync_child_table(frm, config) {
    let existing = (frm.doc[config.table] || []).map(d => d[config.existing_field]);

    frappe.call({
        method: "frappe.client.get_list",
        args: {
            doctype: config.doctype,
            filters: { enabled: 1 },
            fields: config.fields
        },
        callback: function(r) {
            if (!r.message) return;

            r.message.forEach(d => {
                if (!existing.includes(d.name)) {
                    let row = frm.add_child(config.table);
                    config.map_row(row, d);
                }
            });

            frm.refresh_field(config.table);
        }
    });
}
