app_name = "gunthewari"
app_title = "Gunthewari"
app_publisher = "NIT"
app_description = "Application for managing Gunthewari land regularization and related processes"
app_email = "tousiff.s@vidarbhainfotech.com"
app_license = "mit"

# Apps
# ------------------

# required_apps = []

# Each item in the list will be shown as an app in the apps page
# add_to_apps_screen = [
# 	{
# 		"name": "gunthewari",
# 		"logo": "/assets/gunthewari/logo.png",
# 		"title": "Gunthewari",
# 		"route": "/gunthewari",
# 		"has_permission": "gunthewari.api.permission.has_app_permission"
# 	}
# ]

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
# app_include_css = "/assets/gunthewari/css/gunthewari.css"
# app_include_js = 
app_include_js = [
    "https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.1/cropper.min.js",
	"/assets/gunthewari/js/gunthewari.js"
]

app_include_css = [
    "https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.1/cropper.min.css"
]
website_route_rules = [
    {"from_route": "/demand-generation/<name>", "to_route": "demand_generation"},
	{"from_route": "/demand-verification/<name>", "to_route": "demand_verification"},
	{"from_route": "/plot/<name>", "to_route": "plot"}
]
# include js, css files in header of web template
# web_include_css = "/assets/gunthewari/css/gunthewari.css"
# web_include_js = "/assets/gunthewari/js/gunthewari.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "gunthewari/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "gunthewari/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "gunthewari.utils.jinja_methods",
# 	"filters": "gunthewari.utils.jinja_filters"
# }

# Installation
# ------------

# before_install = "gunthewari.install.before_install"
# after_install = "gunthewari.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "gunthewari.uninstall.before_uninstall"
# after_uninstall = "gunthewari.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "gunthewari.utils.before_app_install"
# after_app_install = "gunthewari.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "gunthewari.utils.before_app_uninstall"
# after_app_uninstall = "gunthewari.utils.after_app_uninstall"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "gunthewari.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

# permission_query_conditions = {
# 	"Event": "frappe.desk.doctype.event.event.get_permission_query_conditions",
# }
#
# has_permission = {
# 	"Event": "frappe.desk.doctype.event.event.has_permission",
# }

# DocType Class
# ---------------
# Override standard doctype classes

# override_doctype_class = {
# 	"ToDo": "custom_app.overrides.CustomToDo"
# }

# Document Events
# ---------------
# Hook on document methods and events

# doc_events = {
# 	"*": {
# 		"on_update": "method",
# 		"on_cancel": "method",
# 		"on_trash": "method"
# 	}
# }

# Scheduled Tasks
# ---------------

# scheduler_events = {
# 	"all": [
# 		"gunthewari.tasks.all"
# 	],
# 	"daily": [
# 		"gunthewari.tasks.daily"
# 	],
# 	"hourly": [
# 		"gunthewari.tasks.hourly"
# 	],
# 	"weekly": [
# 		"gunthewari.tasks.weekly"
# 	],
# 	"monthly": [
# 		"gunthewari.tasks.monthly"
# 	],
# }

# Testing
# -------

# before_tests = "gunthewari.install.before_tests"

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "gunthewari.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "gunthewari.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["gunthewari.utils.before_request"]
# after_request = ["gunthewari.utils.after_request"]

# Job Events
# ----------
# before_job = ["gunthewari.utils.before_job"]
# after_job = ["gunthewari.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"gunthewari.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
# export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

# fixtures = [
# 	{
# 		"dt": "Workflow",
# 		"filters": {
# 			"name": [
# 				"in",
# 				[
# 					"GUN Layout Application",
# 					"Demand Verification",
# 					"GUN Plot Mutation",
# 					"GUN Demand Clearance",
# 					"GUN Advice Note"
# 				],
# 			]
# 		},
# 	},
	# {
	#     "doctype": "Role",
	#     "filters": [
	#         [
	#             "name",
	#             "in",
	#             [
	#                 "Gunthewari Admin",
	#                 "GUN Chairman",
	#                 "GUN GM",
	#                 "GUN EE",
	#                 "GUN CEA",
	#                 "GUN AE II",
	#                 "GUN Clerk"
	#             ],
	#         ]
	#     ],
	# },
	# {
	#     "dt": "Workflow State",
	#     "filters": {
	#         "name": [
	#             "in",
	#             [
	#                 "Forwarded to Executive Engineer",
	#                 "Forwarded By CEA",
	#                 "Sent to Town Planning",
	#                 "Sent to City Survey",
	#                 "Sent to Survey Agency",
	#                 "Returned By EE",
	#                 "Approved By General Manager",
	#                 "On Hold",
	#                 "On Hold By EE",
	#                 "On Hold By GM",
	#                 "On Hold By Honorable Chairman",
	#                 "Forwarded to EE",
	#                 "Sent For Valuation"
	#             ],
	#         ]
	#     },
	# },
	# {
	#     "dt": "Workflow Action Master",
	#     "filters": {
	#         "name": [
	#             "in",
	#             [
	#                "Send to Town planning",
	#                "Send to City Survey",
	#                "Send to Survey Agency",
	#                "Hold",
	#                "Send For Valuation"
	#             ],
	#         ]
	#     },
	# }
# ]
