from .context import get_context

def fallback_response():
    ctx = get_context()

    if ctx.get("layout"):
        return {
            "type": "text",
            "message": "Do you want more details about this layout?\n• Reserved plots\n• Total plot area\n• Pending memos"
        }

    return {
        "type": "text",
        "message": (
            "I didn’t fully understand 🤔\n"
            "You can try:\n"
            "• How many plots are available?\n"
            "• Layout wise plot count\n"
            "• Pending layouts\n"
            "• GUN applications summary"
        )
    }
