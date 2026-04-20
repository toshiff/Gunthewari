// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

const SQ_MTR_TO_SQ_FT = 10.7639;

frappe.ui.form.on("Plot Attribute", {
	refresh(frm) {
        frm.disable_save();
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        breadcrumb_setting(frm);
        let btn = frm.add_custom_button(__("Update Plot Details"), function () {
            if (!frm.doc.plot_id) {
                frappe.msgprint({
                    title: __("Missing Details"),
                    message: __("Please select Plot ID"),
                    indicator: "orange"
                });
                return;
            }
            frappe.call({
                method: "gunthewari.gunthewari.doctype.plot_attribute.plot_attribute.update_plot_details",
                args: {
                    plot_id: frm.doc.plot_id,
                    plot_number: frm.doc.plot_number,
                    plot_type: frm.doc.plot_type,
                    sale_deed_date: frm.doc.sale_deed_date,
                    plot_area: frm.doc.plot_area,
                    built_up_area: frm.doc.built_up_area,
                    owner_details: frm.doc.owner_details,
                    plot_area_sq_ft: frm.doc.plot_area_sq_ft,
                    plot_area_sq_mtr: frm.doc.plot_area_sq_mtr,
                    construction_area_sq_ft: frm.doc.construction_area_sq_ft,
                    construction_area_sq_mtr: frm.doc.construction_area_sq_mtr,
                },
                freeze: true,
                freeze_message: __("Updating Details..."),
                callback(r) {
                    if (r.exc || !r.message) {
                        return;
                    }

                    frm.reload_doc();

                    let d = new frappe.ui.Dialog({
                        title: __("Success"),
                        fields: [{
                            fieldtype: "HTML",
                            options: `
                                <div class="text-success">
                                    <b>${__("Plot Details Updated Successfully")}</b>
                                </div>
                            `
                        }],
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
        btn.removeClass("btn-default").addClass("btn-primary");
	},
    setup: function (frm) {
        breadcrumb_setting(frm);
    },
    plot_id(frm) {
        if (!frm.doc.plot_id) return;

        frappe.call({
            method: "frappe.client.get",
            args: {
                doctype: "Plot",
                name: frm.doc.plot_id
            },
            callback(r) {
                if (!r.message) return;

                let plot = r.message;
                frm.set_value("plot_number", plot.plot_number);
                frm.set_value("sale_deed_date", plot.sale_deed_date);
                frm.set_value("plot_area", plot.plot_area);
                frm.set_value("built_up_area", plot.built_up_area);
                frm.set_value("plot_type", plot.plot_type);
                frm.set_value("plot_area_sq_mtr", plot.sale_deed_plot_area);
                frm.set_value("construction_area_sq_mtr", plot.sale_deed_construction_area);

                frm.clear_table("owner_details");

                (plot.owner_details || [])
                    .filter(o => o.enabled == 1)
                    .forEach(o => {

                        let row = frm.add_child("owner_details");

                        row.f_name = o.f_name;
                        row.m_name = o.m_name;
                        row.sur_name = o.sur_name;
                        row.address = o.address;

                    });

                frm.refresh_field("owner_details");

            }
        });
    },
    plot_area_sq_mtr(frm) {
        if (frm.doc.plot_area_sq_mtr) {
            let sq_ft = flt(frm.doc.plot_area_sq_mtr) * SQ_MTR_TO_SQ_FT;
            frm.set_value("plot_area_sq_ft", flt(sq_ft, 2));
        } else {
            frm.set_value("plot_area_sq_ft", null);
        }
    },
    construction_area_sq_mtr(frm) {
        if (frm.doc.construction_area_sq_mtr) {
            let sq_ft = flt(frm.doc.construction_area_sq_mtr) * SQ_MTR_TO_SQ_FT;
            frm.set_value("construction_area_sq_ft", flt(sq_ft, 2));
        } else {
            frm.set_value("construction_area_sq_ft", null);
        }
    }
});
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}