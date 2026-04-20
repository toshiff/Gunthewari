// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Layout Allotment", {
    refresh(frm) {
        frm.set_df_property('plot_details', 'cannot_add_rows', true);
        frm.set_df_property('plot_details', 'cannot_delete_rows', true);
        frm.disable_save();    
        frm.fields_dict.get_plots.$input.addClass('btn-primary');  
        frm.fields_dict.create_layout.$input.addClass('btn-primary');
        breadcrumb_setting(frm);
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
    },
    setup: function (frm) {
        breadcrumb_setting(frm);
    },
    layout(frm){
        frm.add_custom_button(__("Allot Layout"), async function () {
            if (!frm.doc.layout) {
                frappe.msgprint(__("Please select Layout first."));
                return;
            }
            let selected_rows = frm.fields_dict.plot_details.grid.get_selected_children();

            if (!selected_rows || selected_rows.length === 0) {
                frappe.msgprint(__("Please select at least one row using left checkbox."));
                return;
            }

            let rows = selected_rows.map(row => ({
                plot_id: row.plot_id,
                application_id: row.application_id
            }));

            frappe.call({
                method: "gunthewari.gunthewari.doctype.layout_allotment.layout_allotment.set_layout_for_selected_plots",
                args: {
                    layout: frm.doc.layout,
                    rows: rows
                },
                freeze: true,
                freeze_message: __("Updating Layout..."),
                callback(r) {
                    frm.reload_doc();

                    let d = new frappe.ui.Dialog({
                        title: __("Success"),
                        fields: [
                            {
                                fieldtype: "HTML",
                                fieldname: "msg",
                                options: `<div class="text-success">
                                            ${r.message || __("Layout updated successfully.")}
                                        </div>`
                            }
                        ],
                        primary_action_label: __("OK"),
                        primary_action() {
                            d.hide();
                            frappe.set_route("app/gunthewari");
                        }
                    });

                    d.show();
                }

            });
        });
        frm.custom_buttons[__("Allot Layout")].removeClass("btn-default").addClass("btn-primary");
        if (!frm.doc.layout) {
            frm.remove_custom_button(__("Allot Layout"));
            return;
        }
    },
    
    mouza(frm) {
        if (frm.doc.mouza){
            set_plot_multiselect_query(frm);
        }
    
        frm.clear_table("plot_id");
        frm.refresh_field("plot_id");

        frm.clear_table("plot_details");
        frm.refresh_field("plot_details");
    },
    khasra(frm) {
        frm.clear_table("plot_details");
        frm.refresh_field("plot_details");
    },
    plot_id(frm) {
        frm.clear_table("plot_details");
        frm.refresh_field("plot_details");
    },
    get_plots(frm) {
        frappe.call({
            method: "gunthewari.gunthewari.doctype.layout_allotment.layout_allotment.get_plot_details",
            args: {
                company: frm.doc.company,
                mouza: frm.doc.mouza,
                khasra: frm.doc.khasra,
                plot_id: frm.doc.plot_id
            },
            callback(r) {
                if (!r.message || r.message.length === 0) {
                    frappe.msgprint(__("No Plots Found"));
                    return;
                }

                frm.clear_table("plot_details");
                frm.refresh_field("plot_details");

                r.message.forEach(d => {
                    let row = frm.add_child("plot_details");
                    row.application_id = d.application_id;
                    row.layout_name = d.layout_name_e;
                    row.mouza = d.mouza_id;
                    row.mouza_name = d.layout_mouza
                    row.khasra_name = d.layout_khasra;
                    row.plot_id = d.plot_id;
                    row.plot_number = d.plot_number;
                    row.plot_area = d.plot_area;
                    row.application_id = d.application_id;
                });

                frm.refresh_field("plot_details");
            }
        });
    },
    create_layout(frm) {
        let d = new frappe.ui.Dialog({
            title: __("Create Layout"),
            fields: [
                {
                    fieldtype: "Data",
                    fieldname: "layout_name_in_eng",
                    label: __("Layout Name (English)"),
                    reqd: 1
                },
                {
                    fieldtype: "Link",
                    fieldname: "mouza",
                    label: __("Mouza"),
                    options: "Mouza",
                    reqd: 1
                }
            ],
            primary_action_label: __("Create"),
            primary_action(values) {
                frappe.call({
                    method: "gunthewari.gunthewari.doctype.layout_allotment.layout_allotment.create_layout",
                    args: {
                        layout_name_in_eng: values.layout_name_in_eng,
                        mouza: values.mouza
                    },
                    callback(r) {
                        if (r.message) {
                            frappe.msgprint({
                                title: __("Success"),
                                message: __("Layout Created: ") + r.message,
                                indicator: "green"
                            });
                            d.hide();
                        }
                    }
                });
            }
        });
        d.show();
    }
});
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}
function set_plot_multiselect_query(frm) {
    frm.set_query("plot_id", function() {
        return {
            query: "gunthewari.gunthewari.utils.gun_controller.get_mouza_filtered_plots",
            filters: {
                mouza_id: frm.doc.mouza
            }
        };
    });
}