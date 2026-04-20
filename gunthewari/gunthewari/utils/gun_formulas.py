import frappe
from frappe.utils import flt
import math

def calculate_area_based_amount(row, market_value, plot_area_sq_ft, plot_area_sq_mtr):
	"""Common formula for area-based Particular calculations"""

	# RULE 1: If fixed grand amount is defined, use it directly
	if flt(getattr(row, "grand_amount", 0)) > 0:
		return math.ceil(flt(row.grand_amount))

	# Determine rate and plot area based on measurement unit
	if row.measurement_unit == "Square Foot":
		rate = flt(row.amount_per_sq_ft)
		plot_area = flt(plot_area_sq_ft)

	elif row.measurement_unit == "Square Meter":
		rate = flt(row.amount_per_sq_mtr)
		plot_area = flt(plot_area_sq_mtr)

	else:
		return 0

	rr_percent = flt(row.ready_reckoner_percent)
	base_line = flt(row.base_line_amount)

	# Direct area-based calculation
	direct_area_amount = rate * plot_area

	# RULE 2: If RR% is 0 → Only area calculation applies
	if rr_percent <= 0:
		return math.ceil(max(direct_area_amount, base_line))

	# RULE 3: Baseline comparison logic
	if direct_area_amount > base_line:
		return math.ceil(direct_area_amount)
	else:
		rr_based_amount = flt(market_value) * (rr_percent / 100) * plot_area
		return math.ceil(rr_based_amount)


# import math
# from frappe.utils import flt


def calculate_advice_note_amount(
	row,
	market_value,
	remaining_plot_area,
	plot_area_sq_ft,
	plot_area_sq_mtr,
	remaining_plot_area_in_sq_ft
):
	"""
	Advice Note calculation:

	1) Determine logic using FULL plot area (sq ft)
	   via area-based rules
	2) Apply SAME logic to remaining_plot_area
	"""

	# --------------------------------------------------
	# STEP 1 — Determine branch using FULL plot area
	# --------------------------------------------------

	if row.measurement_unit == "Square Foot":
		rate = flt(row.amount_per_sq_ft)
		full_area = flt(plot_area_sq_ft)

	elif row.measurement_unit == "Square Meter":
		rate = flt(row.amount_per_sq_mtr)
		full_area = flt(plot_area_sq_mtr)

	else:
		return 0

	base_line = flt(row.base_line_amount)
	rr_percent = flt(row.ready_reckoner_percent)

	direct_area_amount = rate * full_area

	# Determine which logic applies
	if rr_percent <= 0:
		use_direct = True

	elif direct_area_amount > base_line:
		use_direct = True

	else:
		use_direct = False   # RR logic applies


	# --------------------------------------------------
	# STEP 2 — Apply SAME logic to remaining area
	# --------------------------------------------------
	if row.measurement_unit == "Square Foot":
		rate = flt(row.amount_per_sq_ft)
		full_area = flt(remaining_plot_area_in_sq_ft)

	elif row.measurement_unit == "Square Meter":
		rate = flt(row.amount_per_sq_mtr)
		full_area = flt(remaining_plot_area) 

	else:
		return 0
	# remaining_area = flt(remaining_plot_area)

	if use_direct:

		remaining_amount = rate * full_area
		return math.ceil(remaining_amount)

	else:

		rr_amount = (
			flt(market_value)
			* (rr_percent / 100)
			* full_area
		)

		return math.ceil(rr_amount)