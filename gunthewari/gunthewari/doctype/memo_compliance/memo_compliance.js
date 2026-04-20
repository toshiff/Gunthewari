// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Memo Compliance", {
    refresh(frm) {
        frm.disable_save();
        
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        breadcrumb_setting(frm);
        frm.fields_dict.get_details.$input.addClass('btn-primary'); 
        frm.set_df_property('memo_details', 'cannot_add_rows', true);
        frm.set_df_property('memo_details', 'cannot_delete_rows', true);

        frm.add_custom_button("Update Compliance", function () {
            update_compliance(frm);
        }).addClass("btn-primary");

    },
    hide_n_show_child_table_fields(frm){
        var df = frappe.meta.get_docfield("Plot Memo CT","document_attachment", frm.doc.name);
        df.reqd = 1

    },
    before_load: function(frm) {
        frm.trigger("hide_n_show_child_table_fields");
    },
	get_details: function(frm) {

		if (!frm.doc.plot_id) {
			frappe.msgprint("Please select Plot first");
			return;
		}
		frappe.call({
			method: "gunthewari.gunthewari.doctype.memo_compliance.memo_compliance.get_plot_memo_details",
			args: {
				plot_id: frm.doc.plot_id
			},
			callback: function(r) {

				if (!r.message) return;

				frm.clear_table("memo_details");

				r.message.forEach(row => {
					let child = frm.add_child("memo_details");

                    child.source_row_id = row.source_row_id;
					child.event = row.event;
					child.memo_date = row.memo_date;
					child.memo_proof = row.memo_proof;
					child.document_attachment = row.document_attachment;
					child.memo_given_by = row.memo_given_by;
                    child.remarks = row.remarks;
                    child.compliance = row.compliance;
				});

				frm.refresh_field("memo_details");
			}
		});
	}
});
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}
function update_compliance(frm) {

    if (!frm.doc.plot_id) {
        frappe.msgprint("Please select Plot first");
        return;
    }

    if (!frm.doc.memo_details || frm.doc.memo_details.length === 0) {
        frappe.msgprint("No memo details to update");
        return;
    }

    frappe.confirm(
        "Are you sure you want to update compliance in Plot?",
        function () {

            frappe.call({
                method: "gunthewari.gunthewari.doctype.memo_compliance.memo_compliance.update_plot_compliance",
                args: {
                    plot_id: frm.doc.plot_id,
                    memo_rows: frm.doc.memo_details
                },
                callback: function (r) {
                    frappe.msgprint(r.message || "Compliance updated successfully");
                }
            });

        }
    );
}
