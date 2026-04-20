// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Plot Merging", {

    refresh(frm) {
        frm.set_df_property('owner_details', 'cannot_add_rows', true);
        frm.disable_save();
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        merge_plot_button(frm);
    },

    setup(frm) {
        filter_application_id(frm);
    },
    hide_n_show_child_table_fields(frm){
        var f_name = frappe.meta.get_docfield("Plot Owner CT","f_name", frm.doc.name);
        f_name.read_only = 1
        var m_name = frappe.meta.get_docfield("Plot Owner CT","m_name", frm.doc.name);
        m_name.read_only = 1
        var sur_name = frappe.meta.get_docfield("Plot Owner CT","sur_name", frm.doc.name);
        sur_name.read_only = 1
        var address = frappe.meta.get_docfield("Plot Owner CT","address", frm.doc.name);
        address.read_only = 1
    
    },
    before_load: function(frm) {
        frm.trigger("hide_n_show_child_table_fields");
    },
});
frappe.ui.form.on("Plot CT", {

    plot_id(frm, cdt, cdn) {

        let row = locals[cdt][cdn];
        if (row.stored_plot_id) {
            remove_owner_rows(frm, row.stored_plot_id);
        }

        if (!row.plot_id) {
            row.stored_plot_id = null;
            return;
        }

        frappe.call({
            method: "frappe.client.get",
            args: {
                doctype: "Plot",
                name: row.plot_id
            },
            callback(r) {

                let plot = r.message;
                if (!plot) return;

                (plot.owner_details || []).forEach(owner => {

                    if (owner.enabled != 1) return;

                    let child = frm.add_child("owner_details");

                    child.f_name = owner.f_name;
                    child.m_name = owner.m_name;
                    child.sur_name = owner.sur_name;
                    child.owner_name = owner.owner_name;
                    child.address = owner.address;
                    child.enabled = owner.enabled;
                    child.source_plot_id = row.plot_id;

                });

                frm.refresh_field("owner_details");

                row.stored_plot_id = row.plot_id;
            }
        });
    },
});

function remove_owner_rows(frm, plot_id) {
    if (!plot_id) return;
    frm.fields_dict.owner_details.grid.grid_rows.forEach(r => r.toggle_view(false));

    let rows = frm.doc.owner_details || [];

    for (let i = rows.length - 1; i >= 0; i--) {

        let r = rows[i];

        if (r.source_plot_id === plot_id) {
            frappe.model.clear_doc(r.doctype, r.name);
        }
    }

    frm.refresh_field("owner_details");
}

function merge_plot_button(frm) {
    frm.add_custom_button("Merge Plot", () => {
        frappe.call({
            method: "gunthewari.gunthewari.doctype.plot_merging.plot_merging.create_merged_plot",
            args: { doc: frm.doc },
            freeze: true,
            freeze_message: "Creating Plot..."
        }).then(r => {
            if (r.message) {
                frappe.msgprint("Plot Merged: " + r.message);
                frappe.set_route("app/gunthewari");
            }
        });
    }).addClass("btn-primary");
}


// function filter_application_id(frm) {
//     frm.set_query("application_id", () => {
//         let plot_ids = (frm.doc.plot_details || [])
//             .map(r => r.plot_id)
//             .filter(Boolean);

//         return { filters: { plot_id: ["in", plot_ids] } };
//     });
// }
function filter_application_id(frm) {

    frm.set_query("application_id", () => {

        let plot_ids = (frm.doc.plot_details || [])
            .map(r => r.plot_id)
            .filter(Boolean);

        return {
            query: "gunthewari.gunthewari.doctype.plot_merging.plot_merging.get_application_by_plots",
            filters: {
                plot_ids: plot_ids
            }
        };
    });
}
