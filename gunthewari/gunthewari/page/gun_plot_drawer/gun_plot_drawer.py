import frappe
import base64
from frappe.utils.file_manager import save_file
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

@frappe.whitelist()
def save_rl_layout(plot_id, image):
	try:
		header, encoded = image.split(",", 1)
		filedata = base64.b64decode(encoded)

		file_doc = save_file(
			f"{plot_id}_layout.png",
			filedata,
			"Plot",
			plot_id,
			is_private=0
		)

		rl = frappe.new_doc("Plot Diagram")
		rl.plot_id = plot_id
		rl.plot_layout = file_doc.file_url
		rl.insert(ignore_permissions=True)

		return rl.name

	except Exception:
			gun_log_error("save_rl_layout", frappe.get_traceback())
			frappe.throw("Failed to save PLot Diagram")
