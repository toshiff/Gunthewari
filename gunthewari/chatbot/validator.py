from .metadata import METADATA

def validate_filters(doctype, filters):
    allowed = METADATA.get(doctype, {}).get("safe_fields", [])
    validated = {}

    for f in filters:
        if f["field"] in allowed:
            validated[f["field"]] = f["value"]

    return validated
