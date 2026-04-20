// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Layout Attribute", {
    refresh(frm) {
        frm.disable_save();
        breadcrumb_setting(frm);
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        if (!frm.doc.layout || frm.is_new()) return;

        frm.add_custom_button("Update Layout", function() {
            frm.call({
                method: "update_layout",
                doc: frm.doc,
                freeze: true,
                freeze_message: __("Updating Layout..."),
            });
        }).addClass("btn-primary");
    },
    setup: function (frm) {
        breadcrumb_setting(frm);
    },
    layout(frm) {
        if (!frm.doc.layout) return;

        frm.call({
            method: "fetch_layout_details",
            doc: frm.doc,
            freeze: true,
            freeze_message: __("Fetching Layout Details..."),
            callback: function() {
                frm.refresh();
            }
        });
    }
})

function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}