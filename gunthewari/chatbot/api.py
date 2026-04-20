import frappe
import time
import json

from .intent import detect_intent
from .executor import execute_intent
from .fallback import fallback_response

@frappe.whitelist()
def ask(question):
    start_time = time.time()
    intent = {}
    confidence = 0
    response = {"type": "text", "message": "No response"}
    status = "Failed"

    try:
        intent = detect_intent(question)
        confidence = intent.get("confidence", 0)

        if confidence < 0.6:
            response = fallback_response()
        else:
            # 🔑 executor MUST return dict, NOT string
            response = execute_intent(intent)
            status = "Success"

        return response  # ✅ RETURN DICT DIRECTLY

    except Exception:
        frappe.log_error(frappe.get_traceback(), "Chatbot Error")
        return {
            "type": "text",
            "message": "Something went wrong while processing your request."
        }

    finally:
        try:
            frappe.get_doc({
                "doctype": "Chatbot Log",
                "user": frappe.session.user,
                "question": question,
                "intent_json": json.dumps(intent),
                "response": json.dumps(response),  # logging only
                "confidence": confidence,
                "status": status
            }).insert(ignore_permissions=True)
        except Exception:
            pass
