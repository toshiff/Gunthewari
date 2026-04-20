// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Layout Reservation", {
    refresh(frm) {
        frm.set_df_property('layout_reservation', 'cannot_add_rows', true);
        frm.set_df_property('layout_reservation', 'cannot_delete_rows', true);
        frm.disable_save();    
        frm.fields_dict.get_details.$input.addClass('btn-primary');  
        breadcrumb_setting(frm);
        reserve_plot(frm);
        unreserve_plot(frm);
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
    },
    setup: function (frm) {
        breadcrumb_setting(frm);
    },
    layout(frm){
        frm.clear_table("layout_reservation");
        frm.refresh_field("layout_reservation");
    },
    get_details(frm) {
        frappe.call({
            method: "gunthewari.gunthewari.doctype.layout_reservation.layout_reservation.get_layout_reservation",
            args: {
                layout: frm.doc.layout,
                company: frm.doc.company
            },
            callback(r) {
                if (!r.message || r.message.length === 0) {
                    frappe.msgprint(__("Layout Not Found"));
                    return;
                }

                frm.clear_table("layout_reservation");
                frm.refresh_field("layout_reservation");

                r.message.forEach(d => {
                    let row = frm.add_child("layout_reservation");
                    row.layout = d.name;
                    row.layout_name = d.layout_name_in_eng;
                    row.is_reserved = d.is_reserved;
                });

                frm.refresh_field("layout_reservation");
            }
        });
    },
});
function unreserve_plot(frm){
    frm.add_custom_button(__("Unreserve Layout"), async function () {
        if (!frm.doc.layout_reservation || frm.doc.layout_reservation.length === 0) {
            frappe.msgprint(__("No Plots are present to unreserve"));
            return;
        }
        let selected_rows = frm.fields_dict.layout_reservation.grid.get_selected_children();

        if (!selected_rows || selected_rows.length === 0) {
            frappe.msgprint(__("Please select at least one row using left checkbox."));
            return;
        }
        let missing_unreservation_type = selected_rows.filter(
            row => !row.unreservation_type
        );

        if (missing_unreservation_type.length > 0) {
            frappe.msgprint({
                title: __("Mandatory"),
                indicator: "red",
                message: __("Please select <b>Unreservation Type</b> for all selected plots.")
            });
            return;
        }
        let missing_reason = selected_rows.filter(
            row => !row.reason
        );
        if (missing_reason.length > 0) {
            frappe.msgprint({
                title: __("Mandatory"),
                indicator: "red",
                message: __("Please Enter <b>Reasons</b> for all selected plots.")
            });
            return;
        }
        let rows = selected_rows.map(row => ({
            plot_id: row.plot_id,
            application_id: row.application_id,
            layout: row.layout,
            unreservation_type: row.unreservation_type,
            reason: row.reason
        }));
        frappe.call({
            method: "gunthewari.gunthewari.doctype.layout_reservation.layout_reservation.unreserve_selected_layout",
            args: {
                layout: frm.doc.layout,
                rows: rows
            },
            freeze: true,
            freeze_message: __("Unreserving Layout..."),
            callback(r) {
                frm.reload_doc();

                let d = new frappe.ui.Dialog({
                    title: __("Success"),
                    fields: [
                        {
                            fieldtype: "HTML",
                            fieldname: "msg",
                            options: `<div class="text-success">
                                        ${r.message || __("Layout Unreserved successfully.")}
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
    frm.custom_buttons[__("Unreserve Layout")].removeClass("btn-default").addClass("btn-primary");
}
function reserve_plot(frm){
    frm.add_custom_button(__("Reserve Layout"), async function () {
        if (!frm.doc.layout_reservation || frm.doc.layout_reservation.length === 0) {
            frappe.msgprint(__("No Plots are present to reserve"));
            return;
        }
        let selected_rows = frm.fields_dict.layout_reservation.grid.get_selected_children();

        if (!selected_rows || selected_rows.length === 0) {
            frappe.msgprint(__("Please select the layout using left checkbox."));
            return;
        }

        let missing_unreservation_type = selected_rows.filter(
            row => !row.reservation_type
        );

        if (missing_unreservation_type.length > 0) {
            frappe.msgprint({
                title: __("Mandatory"),
                indicator: "red",
                message: __("Please select <b>Reservation Type</b> for all selected plots.")
            });
            return;
        }
        let missing_reason = selected_rows.filter(
            row => !row.reason
        );
        if (missing_reason.length > 0) {
            frappe.msgprint({
                title: __("Mandatory"),
                indicator: "red",
                message: __("Please Enter <b>Reasons</b> for all selected plots.")
            });
            return;
        }

        let rows = selected_rows.map(row => ({
            layout: row.layout,
            reservation_type: row.reservation_type,
            reason: row.reason
        }));
        frappe.call({
            method: "gunthewari.gunthewari.doctype.layout_reservation.layout_reservation.reserve_selected_layout",
            args: {
                layout: frm.doc.layout,
                rows: rows
            },
            freeze: true,
            freeze_message: __("Reserving Layout..."),
            callback(r) {
                frm.reload_doc();

                let d = new frappe.ui.Dialog({
                    title: __("Success"),
                    fields: [
                        {
                            fieldtype: "HTML",
                            fieldname: "msg",
                            options: `<div class="text-success">
                                        ${r.message || __("Layout Reserved successfully.")}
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
    frm.custom_buttons[__("Reserve Layout")].removeClass("btn-default").addClass("btn-primary");
}
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}
