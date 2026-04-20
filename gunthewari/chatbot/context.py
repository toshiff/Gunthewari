import frappe

def set_context(data: dict):
    frappe.cache().set_value(
        f"chat_ctx::{frappe.session.user}",
        data,
        expires_in_sec=600
    )

def get_context():
    return frappe.cache().get_value(
        f"chat_ctx::{frappe.session.user}"
    ) or {}
