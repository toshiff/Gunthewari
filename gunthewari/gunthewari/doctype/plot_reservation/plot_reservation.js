// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Plot Reservation", {
    refresh(frm) {
        frm.set_df_property('plot_details', 'cannot_add_rows', true);
        frm.set_df_property('plot_details', 'cannot_delete_rows', true);
        frm.disable_save();    
        frm.fields_dict.get_plots.$input.addClass('btn-primary');  
        breadcrumb_setting(frm);
        reserve_plot(frm);
        unreserve_plot(frm);
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
    },
    // setup: function (frm) {
    //     
    // },
    setup: function(frm) {
        breadcrumb_setting(frm);
        frm.set_query("reservation_type", "plot_details", function() {
			return {
				query: "gunthewari.gunthewari.utils.gun_controller.generic_link_query",
				filters: {
					search_fields: ["name"],
                    display_field: "name"
				}
			};
		});
        frm.set_query("unreservation_type", "plot_details", function() {
			return {
				query: "gunthewari.gunthewari.utils.gun_controller.generic_link_query",
				filters: {
					search_fields: ["name"],
                    display_field: "name"
				}
			};
		});
		frm.set_query("blocking_reason", "plot_details", function() {
			return {
				query: "gunthewari.gunthewari.utils.gun_controller.generic_link_query",
				filters: {
					search_fields: ["name", "reason"],
                    display_field: "reason"
				}
			};
		});

	},
    layout(frm){
        if (frm.doc.layout){
            set_plot_multiselect_query(frm);
        }
        frm.clear_table("plot_details");
        frm.refresh_field("plot_details");
    },
    plot_id(frm) {
        frm.clear_table("plot_details");
        frm.refresh_field("plot_details");
    },
    get_plots(frm) {
        frappe.call({
            method: "gunthewari.gunthewari.doctype.plot_reservation.plot_reservation.get_plot_details",
            args: {
                layout: frm.doc.layout,
                plot_number: frm.doc.plot_number,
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
                    row.application_id = d.applicant_id;
                    row.plot_id = d.plot_id;
                    row.layout = d.layout;
                    row.layout_name = d.layout_name;
                    row.plot_number = d.plot_number;
                    row.is_reserved = d.is_reserved;
                });

                frm.refresh_field("plot_details");
            }
        });
    },
    
});
function unreserve_plot(frm){
    frm.add_custom_button(__("Unreserve Plot(s)"), async function () {
        if (!frm.doc.plot_details || frm.doc.plot_details.length === 0) {
            frappe.msgprint(__("No Plots are present to unreserve"));
            return;
        }
        let selected_rows = frm.fields_dict.plot_details.grid.get_selected_children();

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
            unreservation_type: row.unreservation_type,
            reason: row.reason
        }));
        frappe.call({
            method: "gunthewari.gunthewari.doctype.plot_reservation.plot_reservation.unreserve_selected_plots",
            args: {
                layout: frm.doc.layout,
                rows: rows
            },
            freeze: true,
            freeze_message: __("Unreserving Plot(s)..."),
            callback(r) {
                frm.reload_doc();

                let d = new frappe.ui.Dialog({
                    title: __("Success"),
                    fields: [
                        {
                            fieldtype: "HTML",
                            fieldname: "msg",
                            options: `<div class="text-success">
                                        ${r.message || __("Plot(s) Unreserved successfully.")}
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
    frm.custom_buttons[__("Unreserve Plot(s)")].removeClass("btn-default").addClass("btn-primary");
}
function reserve_plot(frm){
    frm.add_custom_button(__("Reserve Plot(s)"), async function () {
        if (!frm.doc.plot_details || frm.doc.plot_details.length === 0) {
            frappe.msgprint(__("No Plots are present to reserve"));
            return;
        }
        let selected_rows = frm.fields_dict.plot_details.grid.get_selected_children();

        if (!selected_rows || selected_rows.length === 0) {
            frappe.msgprint(__("Please select at least one row using left checkbox."));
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
            plot_id: row.plot_id,
            application_id: row.application_id,
            reservation_type: row.reservation_type,
            reason: row.reason
        }));
        frappe.call({
            method: "gunthewari.gunthewari.doctype.plot_reservation.plot_reservation.reserve_selected_plots",
            args: {
                layout: frm.doc.layout,
                rows: rows,
                is_rejected: frm.doc.is_rejected
            },
            freeze: true,
            freeze_message: __("Reserving Plot(s)..."),
            callback(r) {
                frm.reload_doc();

                let d = new frappe.ui.Dialog({
                    title: __("Success"),
                    fields: [
                        {
                            fieldtype: "HTML",
                            fieldname: "msg",
                            options: `<div class="text-success">
                                        ${r.message || __("Plot(s) Reserved successfully.")}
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
    frm.custom_buttons[__("Reserve Plot(s)")].removeClass("btn-default").addClass("btn-primary");
}
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}
function set_plot_multiselect_query(frm) {
    frm.set_query("plot_id", function() {
        return {
            query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_plots",
            filters: {
                layout: frm.doc.layout
            }
        };
    });
}

frappe.ui.form.on("GUN Plot CT", {
	blocking_reason: function(frm, cdt, cdn) {

		let row = locals[cdt][cdn];

		if (row.blocking_reason) {
			frappe.db.get_value(
				"Blocking Reason",
				row.blocking_reason,
				"reason",
				function(r) {
					if (r.reason) {
						frappe.model.set_value(cdt, cdn, "reason", r.reason);
					}
				}
			);
		}else {
			frappe.model.set_value(cdt, cdn, "reason", "");
		}
	}
});