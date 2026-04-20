// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Regularization Letter", {
	refresh(frm) {
		frm.disable_save();
		breadcrumb_setting(frm);
		frm.fields_dict.generate_rl.$input.addClass('btn-primary'); 
		if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
	},
	setup: function (frm) {
        breadcrumb_setting(frm);
    },
	generate_rl(frm) {
		if (!frm.doc.plot_id || frm.is_new()) return;
		generate_rl_certificate(frm);
	},
});
function generate_rl_certificate(frm) {
	frappe.call({
		method: "gunthewari.gunthewari.doctype.regularization_letter.regularization_letter.generate_rl",
		args: { docname: frm.doc.plot_id },
		freeze: true,
		freeze_message: __("Generating RL ..."),
		callback: function (r) {
			if (!r.message) return;
			window.open(r.message.file_url, "_blank");
		}
	});
}
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}