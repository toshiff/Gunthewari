def text_response(message):
    return {
        "type": "text",
        "message": message
    }

def table_response(title, columns, rows):
    return {
        "type": "table",
        "title": title,
        "columns": columns,
        "rows": rows
    }

def chart_response(title, chart_type, labels, values):
    return {
        "type": "chart",
        "title": title,
        "chart_type": chart_type,
        "labels": labels,
        "values": values
    }
