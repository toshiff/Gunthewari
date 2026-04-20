METADATA = {

    "Plot": {
        "primary_key": "name",
        "safe_fields": [
            "name",
            "layout",
            "mouza",
            "area",
            "status",
            "creation"
        ],
        "relations": {
            "Plot Reservation CT": "parent",
            "Plot Memo CT": "parent",
            "Layout": "layout"
        }
    },

    "Plot Reservation CT": {
        "parent_doctype": "Plot",
        "safe_fields": [
            "reservation_date",
            "status",
            "applicant"
        ]
    },

    "Plot Memo CT": {
        "parent_doctype": "Plot",
        "safe_fields": [
            "memo_no",
            "memo_date",
            "status"
        ]
    },

    "Layout": {
        "primary_key": "name",
        "safe_fields": [
            "name",
            "mouza",
            "total_area",
            "status"
        ]
    },

    "Layout Application": {
        "primary_key": "name",
        "safe_fields": [
            "workflow_state",
            "applicant",
            "creation"
        ],
        "workflow": True
    },

    "Mouza": {
        "primary_key": "name",
        "safe_fields": [
            "name",
            "district"
        ]
    },

    "GUN Application": {
        "primary_key": "name",
        "safe_fields": [
            "workflow_state",
            "creation",
            "status"
        ],
        "relations": {
            "GUN Property": "parent",
            "GUN Owner": "parent"
        }
    },

    "GUN Property": {
        "parent_doctype": "GUN Application",
        "safe_fields": [
            "plot_no",
            "area",
            "property_type"
        ]
    },

    "GUN Owner": {
        "parent_doctype": "GUN Application",
        "safe_fields": [
            "owner_name",
            "ownership_type"
        ]
    }
}
