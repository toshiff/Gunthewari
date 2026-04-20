// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Demand Extension", {
	refresh(frm) {
        breadcrumb_setting(frm);
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        frm.page.set_title("Due Date Extension")
	},
    setup: function (frm) {
        breadcrumb_setting(frm);
    },
    new_due_date: function(frm) {

        let today = frappe.datetime.get_today();

        if (frm.doc.new_due_date < today) {

            frappe.msgprint("Past date is not allowed");

            frm.set_value("new_due_date", today);

        }

    },
    onload: function(frm) {

        if (!frm.doc.division) {

            frappe.call({
                method: "frappe.core.doctype.user_permission.user_permission.get_user_permissions",
                args: {
                    user: frappe.session.user
                },
                callback: function(r) {

                    if (r.message && r.message.Division) {

                        let divisions = r.message.Division;

                        if (divisions.length === 1) {
                            frm.set_value("division", divisions[0].doc);
                        }
                    }

                }
            });

        }
        frm.set_df_property(
            "test",
            "min_date",
            frappe.datetime.get_today()
        );

    },
    plot_id(frm) {
        frm.set_value('demand_note', '');
        if (frm.doc.plot_id){
            set_demand_mutiselect_query(frm);
        }
        

    }
});
function set_demand_mutiselect_query(frm) {
    frm.set_query("demand_note", function() {
        return {
            query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_demands",
            filters: {
                plot_id: frm.doc.plot_id
            }
        };
    });
}
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}