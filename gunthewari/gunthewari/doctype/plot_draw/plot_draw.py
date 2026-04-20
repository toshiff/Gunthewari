# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
import os
import subprocess
import shutil
import uuid
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe import _

class PlotDraw(Document):
	def validate(self):
		self.validate_plot_area()
		if self.mouza and self.layout:

			layout_mouza = frappe.db.get_value(
				"Layout",
				self.layout,
				"mouza"
			)

			if layout_mouza != self.mouza:
				frappe.throw(
					f"Selected Layout <b>{self.layout_name}</b> "
					f"does not belong to Mouza <b>{self.mouza_name}</b>"
				)

		if self.plot_id:

			plot_layout = frappe.db.get_value(
				"Plot",
				self.plot_id,
				"layout"
			)

			if plot_layout != self.layout:
				frappe.throw(
					f"Plot <b>{self.plot_id}</b> "
					f"does not belong to Layout <b>{self.layout_name}</b>"
				)
	def on_submit(self):
		try:
			if not self.plot_id:
				frappe.throw(_("Plot is not selected"))

			if not self.plot_diagram:
				frappe.throw(_("No Plot Diagram attached"))

			plot_doc = frappe.get_doc("Plot", self.plot_id)
			plot_doc.diagram_file = self.plot_diagram
			plot_doc.number_of_corners = self.number_of_corners
			plot_doc.deduct_area_road_widening = self.deduct_area_road_widening
			plot_doc.deduct_area_for = self.deduct_area_for
			plot_doc.plot_side_ab = self.plot_side_ab
			plot_doc.plot_side_bc = self.plot_side_bc
			plot_doc.plot_side_ca = self.plot_side_ca
			plot_doc.plot_side_cd = self.plot_side_cd
			plot_doc.plot_side_da = self.plot_side_da
			plot_doc.plot_side_de = self.plot_side_de
			plot_doc.plot_side_ea = self.plot_side_ea
			plot_doc.plot_side_ef = self.plot_side_ef
			plot_doc.plot_side_fa = self.plot_side_fa
			plot_doc.plot_side_fg = self.plot_side_fg
			plot_doc.plot_side_ga = self.plot_side_ga
			plot_doc.plot_side_gh = self.plot_side_gh
			plot_doc.plot_side_ha = self.plot_side_ha
			plot_doc.tangent_area = self.tangent_area
			plot_doc.road_width = self.road_width
			plot_doc.north_right = self.north_right
			plot_doc.north_left = self.north_left
			plot_doc.north_up = self.north_up
			plot_doc.north_down = self.north_down
	
			plot_doc.save(ignore_permissions=True)

			frappe.msgprint(_("Plot diagram updated in Plot"))

		except Exception:
			gun_log_error("on_submit", frappe.get_traceback())  
			
	def validate_plot_area(self):
		plot_area = self.plot_area or 0
		calculated_area = self.calculated_area or 0

		if abs(plot_area - calculated_area) > 0.0001:
			frappe.throw("Plot Area and System Calculated Area must match.")

@frappe.whitelist()
def get_layout_file(layout_name):
	if not layout_name:
		return None

	layout_doc = frappe.get_doc("Layout", layout_name)

	# layout_file is Attach field
	return layout_doc.layout_pdf


@frappe.whitelist()
def get_dwg_preview(file_url):

	# ==========================================================
	# GET FILE PATH
	# ==========================================================

	file_doc = frappe.get_doc("File", {"file_url": file_url})
	input_file = file_doc.get_full_path()

	if not os.path.exists(input_file):
		frappe.throw(_("DWG file not found"))

	base_name = os.path.splitext(os.path.basename(input_file))[0]

	# ==========================================================
	# TEMP WORK FOLDERS
	# ==========================================================

	temp_id = str(uuid.uuid4())

	temp_input = f"/tmp/dwg_in_{temp_id}"
	temp_output = f"/tmp/dwg_out_{temp_id}"

	os.makedirs(temp_input, exist_ok=True)
	os.makedirs(temp_output, exist_ok=True)

	temp_dwg = os.path.join(temp_input, base_name + ".dwg")
	shutil.copy(input_file, temp_dwg)

	# ==========================================================
	# DWG → DXF USING ODA FILE CONVERTER
	# ==========================================================

	try:
		subprocess.run([
			"xvfb-run",
			"/usr/bin/ODAFileConverter",
			temp_input,
			temp_output,
			"ACAD2018",
			"DXF",
			"0",
			"1",
			"*.DWG"
		], check=True)

	except subprocess.CalledProcessError as e:
		frappe.throw(f"DWG → DXF conversion failed: {e}")

	dxf_path = os.path.join(temp_output, base_name + ".dxf")

	if not os.path.exists(dxf_path):
		frappe.throw("DXF file not generated")

	# ==========================================================
	# DXF - PNG USING EZDXF (HIGH QUALITY)
	# ==========================================================

	try:
		import ezdxf
		import matplotlib.pyplot as plt
		from ezdxf.addons.drawing import Frontend, RenderContext
		from ezdxf.addons.drawing.matplotlib import MatplotlibBackend

		doc = ezdxf.readfile(dxf_path)
		msp = doc.modelspace()

		context = RenderContext(doc)

		fig = plt.figure(figsize=(16, 16))
		ax = fig.add_axes([0, 0, 1, 1])
		ax.set_axis_off()

		backend = MatplotlibBackend(ax)

		Frontend(context, backend).draw_layout(msp, finalize=True)

		preview_dir = frappe.get_site_path("public", "files", "dwg_previews")
		os.makedirs(preview_dir, exist_ok=True)

		png_path = os.path.join(preview_dir, base_name + ".png")

		fig.savefig(
			png_path,
			dpi=300,
			facecolor="white",
			bbox_inches="tight",
			pad_inches=0
		)

		plt.close(fig)

	except Exception as e:
		frappe.throw(f"DXF → PNG rendering failed: {str(e)}")

	# ==========================================================
	# CLEANUP TEMP FILES
	# ==========================================================

	shutil.rmtree(temp_input, ignore_errors=True)
	shutil.rmtree(temp_output, ignore_errors=True)

	# ==========================================================
	# RETURN PUBLIC IMAGE URL
	# ==========================================================

	return "/files/dwg_previews/" + base_name + ".png"

@frappe.whitelist()
def get_pdf_preview(file_url):

    from pdf2image import convert_from_path

    # ===============================
    # GET FILE PATH
    # ===============================

    file_doc = frappe.get_doc("File", {"file_url": file_url})
    input_file = file_doc.get_full_path()

    if not os.path.exists(input_file):
        frappe.throw(_("PDF file not found"))

    base_name = os.path.splitext(os.path.basename(input_file))[0]

    # ===============================
    # CONVERT PDF → IMAGE
    # ===============================

    try:

        pages = convert_from_path(
            input_file,
            dpi=300,
            first_page=1,
            last_page=1
        )

        image = pages[0]

        preview_dir = frappe.get_site_path("public", "files", "pdf_previews")
        os.makedirs(preview_dir, exist_ok=True)

        png_path = os.path.join(preview_dir, base_name + ".png")

        image.save(png_path, "PNG")

    except Exception as e:
        frappe.throw(f"PDF conversion failed: {str(e)}")

    # ===============================
    # RETURN URL
    # ===============================

    return "/files/pdf_previews/" + base_name + ".png"