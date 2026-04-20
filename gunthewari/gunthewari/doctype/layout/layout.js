// Copyright (c) 2025, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Layout", {
    refresh: function(frm) {

        if (frm.doc.dwg_file) {

            frm.add_custom_button("Extract Plots", () => {

                frappe.call({
                    method: "gunthewari.gunthewari.gun_api.layout_processing.process_layout",
                    args: {
                        layout_name: frm.doc.name
                    },
                    freeze: true,
                    freeze_message: "Extracting plots..."
                }).then(r => {

                    frappe.msgprint(
                        "Plots created Successfully"
                    );

                });

            });

        }
    }
});
