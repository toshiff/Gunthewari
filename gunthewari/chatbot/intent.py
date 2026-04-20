import re


def detect_intent(question: str) -> dict:
    q = question.lower().strip()

    # --------------------------------------------------
    # 1️⃣ PLOTS IN A SPECIFIC LAYOUT
    # --------------------------------------------------
    m = re.search(r"\bplots\s+in\s+layout\s+([a-z0-9\-]+)\b", q)
    if m:
        return {
            "intent": "plots_in_layout",
            "layout": m.group(1).upper(),
            "confidence": 0.95
        }

    # --------------------------------------------------
    # 2️⃣ RESERVED PLOTS COUNT
    # --------------------------------------------------
    if re.search(r"\bhow\s+many\s+reserved\s+plots\b", q) or \
       re.search(r"\breserved\s+plots\b", q):
        return {
            "intent": "reserved_plot_count",
            "confidence": 0.95
        }

    # --------------------------------------------------
    # 3️⃣ TOTAL PLOT COUNT
    # --------------------------------------------------
    if re.search(r"\bhow\s+many\s+plots\b", q) or \
       re.search(r"\btotal\s+plots\b", q):
        return {
            "intent": "plot_count",
            "confidence": 0.95
        }

    # --------------------------------------------------
    # 4️⃣ LAYOUT-WISE SUMMARY
    # --------------------------------------------------
    if re.search(r"\blayout\s+wise\b", q):
        return {
            "intent": "layout_plot_summary",
            "confidence": 0.90
        }

    # --------------------------------------------------
    # 5️⃣ PLOT STATUS PIE / CHART
    # --------------------------------------------------
    if re.search(r"\bplot\s+status\b", q) and \
       re.search(r"\b(chart|pie)\b", q):
        return {
            "intent": "plot_status_chart",
            "confidence": 0.95
        }

    # --------------------------------------------------
    # 6️⃣ LAYOUT APPLICATION STATUS PIE / CHART  ✅ MUST BE FIRST
    # --------------------------------------------------
    if re.search(r"\blayout\s+application\b", q) and \
       re.search(r"\b(status|workflow)\b", q) and \
       re.search(r"\b(chart|pie)\b", q):
        return {
            "intent": "layout_application_status_chart",
            "confidence": 0.95
        }

    # --------------------------------------------------
    # 7️⃣ LAYOUT APPLICATION STATUS SUMMARY (TEXT)
    # --------------------------------------------------
    if re.search(r"\blayout\s+application\s+status\b", q):
        return {
            "intent": "layout_application_status",
            "confidence": 0.90
        }

    # --------------------------------------------------
    # ❌ UNKNOWN
    # --------------------------------------------------
    return {
        "intent": "unknown",
        "confidence": 0.30
    }
