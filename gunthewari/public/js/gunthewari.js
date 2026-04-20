frappe.provide('gunthewari');

gunthewari.show_confirmation_dialog = function(title, message, action_label, callback) {
	let dialog = new frappe.ui.Dialog({
		title: __(title),
		static: true,
		fields: [{
			fieldtype: 'HTML',
			options: __(message)
		}],
		primary_action_label: __(action_label),
		primary_action: function () {
			callback();
			dialog.hide();
		},
		secondary_action_label: __("Close"),
		secondary_action: function () {
			dialog.hide();
		}
	});
	dialog.show();
}


gunthewari.show_completion_dialog = function(title, message, action_label, callback) {
	let dialog = new frappe.ui.Dialog({
		title: __(title),
		static: true,
		fields: [{
			fieldtype: 'HTML',
			options: __(message)
		}],
		primary_action_label: __(action_label),
		primary_action: function () {
			callback();
			dialog.hide();
		}
	});
	dialog.show();
}