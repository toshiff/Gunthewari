// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Memo", {
    refresh(frm) {
        frm.disable_save();
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        breadcrumb_setting(frm);
        frm.set_query("plot_id", function () {
            return {
                filters: {
                    applicant_id: frm.doc.applicant_id
                }
            };
        });

        frm.set_query("applicant_id", function () {
            return {
                filters: {
                    plot_id: frm.doc.plot_id
                }
            };
        });

        let btn = frm.add_custom_button(__("Create Memo"), function () {

            if (!frm.doc.applicant_id || !frm.doc.plot_id) {
                frappe.msgprint({
                    title: __("Missing Details"),
                    message: __("Please select Applicant ID and Plot ID"),
                    indicator: "orange"
                });
                return;
            }

            if (!frm.doc.memo_date) {
                frappe.msgprint({
                    title: __("Missing Details"),
                    message: __("Memo Date is required"),
                    indicator: "orange"
                });
                return;
            }

            frappe.call({
                method: "gunthewari.gunthewari.doctype.memo.memo.add_memo_to_plot",
                args: {
                    applicant_id: frm.doc.applicant_id,
                    plot_id: frm.doc.plot_id,
                    memo_date: frm.doc.memo_date,
                    document_attachment: frm.doc.document_attachment,
                    memo_proof: frm.doc.memo_proof,
                    remarks: frm.doc.remarks,
                    event: frm.doc.event
                },
                freeze: true,
                freeze_message: __("Creating Memo..."),
                callback(r) {

                    if (r.exc) return;

                    if (r.message && r.message.status === "success") {

                        frm.reload_doc();

                        let d = new frappe.ui.Dialog({
                            title: __("Success"),
                            fields: [
                                {
                                    fieldtype: "HTML",
                                    fieldname: "msg",
                                    options: `
                                        <div class="text-success">
                                            <b>${__("Memo Created Successfully")}</b>
                                        </div>
                                    `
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
                }
            });

        });
        btn.removeClass("btn-default").addClass("btn-primary");
    },
    setup: function (frm) {
        breadcrumb_setting(frm);
    },
});
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}