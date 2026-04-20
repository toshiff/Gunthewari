// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Layout Application", {
	refresh(frm) {
        frm.set_df_property('plot_details', 'cannot_add_rows', true);
        frm.set_df_property('plot_details', 'cannot_delete_rows', true);
        frm.fields_dict.get_details.$input.addClass('btn-primary');  
        custom_action_button(frm);        
        frm.disable_save();
        breadcrumb_setting(frm);
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        filter_not_regularized_layouts(frm);
        frm.page.clear_indicator();
        $(".actions-btn-group").hide();
        frm.fields_dict.view_note_sheet.$input.addClass('btn-primary');
        frm.fields_dict.view_layout_plan.$input.addClass('btn-primary');  
        frm.fields_dict.view_measurement_sheet.$input.addClass('btn-primary'); 
        frm.fields_dict.view_layout_demarkation.$input.addClass('btn-primary'); 
        frm.fields_dict.view_vanila_layout_plan.$input.addClass('btn-primary'); 
        frm.fields_dict.view_valuation_document.$input.addClass('btn-primary'); 
        
        if (frm.doc.workflow_state == "Sent to Town Planning" && !frm.doc.note_sheet) {
            frm.add_custom_button('Create Note Sheet', () => {

                frappe.set_route('app','gunthewari-notice', frm.doc.name);

            });
            frm.custom_buttons[__("Create Note Sheet")].removeClass("btn-default").addClass("btn-primary");
        }
        if (!frm.is_new() && frm.doc.note_sheet) {

            if (frm.note_sheet_preview_shown) return;

            frm.note_sheet_preview_shown = true;

            setTimeout(() => {
                show_note_sheet_preview(frm.doc.note_sheet);
            }, 800);
        }
	},
    setup: function (frm) {
        filter_not_regularized_layouts(frm);
        breadcrumb_setting(frm);
        custom_action_button(frm); 
    },
    download_layout_plan: function(frm){
        download_layout_plan(frm);
    },
    download_measurement_sheet: function(frm){
        view_measurement_sheet(frm);
    },
    download_layout_demarkation: function(frm){
        view_layout_demarkation(frm);
    },
    view_layout_plan: function(frm){
        preview_pdf(frm.doc.layout_plan);
    },
    view_measurement_sheet: function(frm){
        preview_pdf(frm.doc.measurement_sheet);
    },
    view_layout_demarkation: function(frm){
        preview_pdf(frm.doc.layout_demarkation);
    },
    view_vanila_layout_plan: function(frm){
        preview_pdf(frm.doc.vanila_layout_plan);
    },
    view_note_sheet: function(frm){
        preview_pdf(frm.doc.note_sheet);
    },
    view_valuation_document: function(frm){
        preview_pdf(frm.doc.valuation_document);
    },
    get_details(frm) {
        frappe.call({
            method: "gunthewari.gunthewari.doctype.layout_application.layout_application.get_gun_applications_with_plots",
            args: {
                layout: frm.doc.layout
            },
            callback(r) {
                const data = r.message || [];

                if (!data.length) {
                    frappe.msgprint(__("No Applications / Plots Found"));
                    frm.clear_table("plot_details");
                    frm.refresh_field("plot_details");
                    return;
                }

                frm.clear_table("plot_details");

                data.forEach(app => {
                    const plots = app.plots || [];

                    if (!plots.length) {
                        let row = frm.add_child("plot_details");
                        row.application_id = app.name;
                        row.layout_name = app.layout_name_e;
                        row.mouza = app.mouza_id;
                        row.mouza_name = app.layout_mouza;
                        row.khasra_name = app.layout_khasra;
                        return;
                    }
                   
                    plots.forEach(p => {
                        let row = frm.add_child("plot_details");
                        row.application_id = app.name;
                        row.layout_name = app.layout_name_e;
                        row.mouza = app.mouza_id;
                        row.mouza_name = app.layout_mouza;
                        row.khasra_name = app.layout_khasra;
                        row.is_reserved = p.is_reserved
                        row.plot_id = p.plot_id;
                        row.plot_number = p.plot_number;
                        row.plot_area = p.plot_area;
                        row.built_up_area = p.built_up_area;
                    });
                });

                frm.refresh_field("plot_details");
                frm.set_value("total_number_of_plots", frm.doc.plot_details.length || 0);
            }
        });
    },
});
function download_layout_plan(frm) {
    let link = document.createElement('a');
    link.href = frm.doc.layout_plan;
    link.download = frm.doc.layout_plan.split('/').pop();
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
function view_measurement_sheet(frm) {
    let link = document.createElement('a');
    link.href = frm.doc.measurement_sheet;
    link.download = frm.doc.measurement_sheet.split('/').pop();
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
function view_layout_demarkation(frm) {
    let link = document.createElement('a');
    link.href = frm.doc.layout_demarkation;
    link.download = frm.doc.layout_demarkation.split('/').pop();
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
function preview_pdf(file_url) {
    let url = file_url;

    if (!file_url.includes("/files/") && !file_url.includes("/private/files/")) {
        frappe.db.get_doc("File", file_url).then(file => {
            url = file.file_url;
            open_pdf_dialog(url);
        });
    } else {
        open_pdf_dialog(url);
    }
}
function open_pdf_dialog(url) {
    const d = new frappe.ui.Dialog({
        title: "Layout Document",
        size: "large",
        primary_action_label: "Close",
        primary_action() {
            d.hide();
        }
    });
    d.$body.html(`
        <div style="height: 80vh;">
            <iframe src="${url}" style="width:100%; height:100%; border:none;"></iframe>
        </div>
    `);

    d.show();
}
function show_preview(frm) {
    const project_general_details = generateGeneralDetails(frm);

    const preview_details_html = $(`
        <div style="font-size: 12px;">
            ${project_general_details}
        </div>`);

    const dialog = new frappe.ui.Dialog({
        title: "Layout Application",
        fields: [
            { fieldname: "preview_html", fieldtype: "HTML", options: preview_details_html },
            { fieldname: "workflow_action_buttons", fieldtype: "HTML" },
        ],
        size: "extra-large",
    });

    generate_workflow_action_buttons(frm, dialog);
    dialog.show();
    setTimeout(() => {
        dialog.$wrapper.find(".preview-remarks-input").on("input", function () {
            const value = $(this).val();
            frm.set_value("remarks_by_approvers", value);
        });
    }, 300);

}

// GENERATE INPUT ROWS
function generateInputRows(fields) {
    const rowSize = 4;
    let rows = "";

    for (let i = 0; i < fields.length; i += rowSize) {
        rows += '<div class="row">';

        for (let j = 0; j < rowSize; j++) {
            if (i + j < fields.length) {
                const field = fields[i + j];

                rows += `<div class="col-md-3">`;

                rows += `
                    <label>
                        ${field.label}
                        ${field.required ? '<span style="color:red">*</span>' : ""}
                    </label>
                `;

                if (field.type === "checkbox") {
                    rows += `
                        <div style="padding-top: 6px;">
                            <input type="checkbox" ${field.value ? "checked" : ""} disabled>
                        </div>
                    `;
                } else if (field.type === "textarea") {
                    rows += `
                        <textarea class="form-control"
                                style="background-color:#f3f3f3; height:80px;"
                                readonly>${field.value || ""}</textarea>
                    `;
                } else {
                    rows += `
                        <input style="background-color:#f3f3f3;" 
                            type="text" 
                            class="form-control"
                            value="${field.value || ""}" 
                            readonly>
                    `;
                }

                rows += `</div>`;
            }
        }

        rows += `</div><br>`;
    }
    return rows;
}

// GENERAL DETAILS
function generateGeneralDetails(frm) {
    const khasra_text = (frm.doc.khasra || [])
        .map(r => r.khasra_number || r.khasra || r.name)
        .filter(Boolean)
        .join(", ");
    const detailsFields = [
        { label: "Layout Name", value: frm.doc.layout_name},
        { label: "Division", value: frm.doc.division_name},
        { label: "Mouza", value: frm.doc.mouza_name},
        { label: "Khasra", value: khasra_text || "-" },
        { label: "Organization", value: frm.doc.company},
    ];
    return `
        ${generateInputRows(detailsFields)}
        ${generateRemarksSection(frm)}
        ${generateAttachmentTable(frm)}
        <hr>
    `;
}

function generateRemarksSection(frm) {
    if (frm.is_new()) {
        return `
            <h4 style="margin-top:20px;">Remarks</h4>
            <div class="row">
                <div class="col-md-12">
                    <textarea class="form-control"
                        style="background-color:#f3f3f3; height:120px;"
                        readonly>${frm.doc.remarks || ""}</textarea>
                </div>
            </div>
            <hr>
        `;
    } 
    else {
        return `
            <h4 style="margin-top:20px;"><b>Approver Remarks<span style="color:red">*</span></b></h4>
            <div class="row">
                <div class="col-md-12">
                    <textarea 
                        class="form-control preview-remarks-input"
                        data-fieldname="remarks_by_approvers"
                        style="background-color:#fff; height:120px;">${frm.doc.remarks_by_approvers || ""}</textarea>
                </div>
            </div>
            <hr>
        `;
    }
}

function generateAttachmentTable(frm) {
    if ((!frm.is_new() && frm.doc.workflow_state != "Submitted")){
        const attachments = frm.doc.approval_attachment || [];

        let html = `
            <h4 style="margin-top:20px;"><b>Approval Attachments</b></h4>
        `;

        if (!attachments.length) {
            html += `<p style="color:#888;">No attachments added.</p><hr>`;
            return html;
        }

        html += `
            <table class="table table-bordered" style="font-size:12px;">
                <thead>
                    <tr>
                        <th style="width:30%">Action By</th>
                        <th style="width:40%">Remarks</th>
                        <th style="width:20%">Submission Date and Time</th>
                        <th style="width:30%">Status</th>
                    </tr>
                </thead>
                <tbody>
        `;
        attachments.forEach(row => {
            html += `
                <tr>
                    <td>${row.action_by || ""}</td>
                    <td>${row.remarks || ""}</td>
                    <td>${frappe.format(row.submittedcomment_datetime,  { fieldtype: 'Datetime' }) || ""}</td>
                    <td>${row.verification_type || ""}</td>
                </tr>
            `;
        });

        html += `
                </tbody>
            </table>
            <hr>
        `;

        return html;
    }
    else{
        return "";
    }
    
}

// WORKFLOW ACTION BUTTONS
function generate_workflow_action_buttons(frm, dialog) {
    if (!frm.is_new()) {
        frappe.call({
            method: "gunthewari.gunthewari.utils.workflow.get_action",
            args: {
                doctype: frm.doc.doctype,
                docname: frm.doc.name,
            },
            callback: function (response) {
                if (response?.message?.length > 0) {
                    let buttons = response.message
                        .map(
                            (action) =>
                                `<button type="button" class="workflow-action-button btn btn-primary btn-md mr-2" data-action="${action}">
                                    ${__(action)}
                                </button>`
                        )
                        .join("");

                    dialog.fields_dict.workflow_action_buttons.$wrapper.html(`
                        <div class="container">
                            <div class="row">
                                <div class="col-md-12 d-flex justify-content-end">
                                    ${buttons}
                                </div>
                            </div>
                        </div>
                    `);

                    dialog.$wrapper.on("click", ".workflow-action-button", async function () {
                        const action = $(this).data("action");
                        showWorkflowConfirmationDialog(frm, dialog, action);
                    });
                }
            },
        });
    } else {
        dialog.set_primary_action(__("Submit"), function () {
            showConfirmationDialog(frm, dialog);
        });
    }
}

// PROCESS WORKFLOW ACTION
async function processWorkflowAction(frm, dialog, action) {
    try {
        await frm.save();

        let response = await frappe.call({
            method: "gunthewari.gunthewari.utils.workflow.update_document_status",
            args: {
                doctype: frm.doc.doctype,
                doc_name: frm.doc.name,
                action: action,
                attachment: "",
                remarks: frm.doc.remarks_by_approvers,
            },
        });

        if (!response.exc) {
            await frm.reload_doc();
            dialog.hide();
            frappe.set_route("app/gunthewari");
        }
    } catch (error) {
        frappe.msgprint({
            title: __("Error"),
            indicator: "red",
            message: __("Could not save the form. Please check for mandatory fields."),
        });
    }
}

async function fetchDocDetailsAndShowOverlay(frm) {
    let docData = await frappe.db.get_value("Layout Application", frm.doc.name, [
        "workflow_state",
    ]);

    let workflowState = docData.message.workflow_state || "";
    showSuccessOverlay(frm.doc.name, workflowState);
}

function showSuccessOverlay(formId, workflowState) {
    let message =
        `${__("Your Layout Application with ID")} <b style="color:#164897;">${formId}</b> ${__(
                  "has been Successfully Submitted."
              )}`;

    let overlay = document.createElement("div");
    overlay.id = "overlay";
    overlay.style = `
        position: fixed; top:0; left:0; width:100%; height:100%;
        background: rgba(0,0,0,0.5); z-index:9999;
        display:flex; justify-content:center; align-items:center;
    `;

    overlay.innerHTML = `
        <div style="background:white; padding:20px; border-radius:8px; text-align:center;">
            <p>${message}</p>
            <br/>
            <button id="redirect-button" style="
                padding:10px 20px; background:#164897; color:white;
                border:none; border-radius:5px; cursor:pointer;">
                ${__("OK")}
            </button>
        </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById("redirect-button").onclick = function () {
        document.body.removeChild(overlay);
        frappe.set_route("app/gunthewari");
    };
}

// CONFIRMATION POPUP
function showConfirmationDialog(frm, parentDialog) {
    const confirmationDialog = new frappe.ui.Dialog({
        fields: [
            {
                fieldname: "confirmation_message",
                fieldtype: "HTML",
                options: `
                    <div style="text-align:center; font-size:21px; color:var(--primary); margin-bottom:20px;">
                        ${__("Do you want to Confirm Submission?")}
                    </div>`,
            },
        ],
    });

    appendConfirmationButtons(confirmationDialog, frm, parentDialog);
    confirmationDialog.show();
}

function appendConfirmationButtons(dialog, frm, parentDialog) {
    dialog.$wrapper.find(".modal-body").append(`
        <div style="display:flex; justify-content:center; gap:20px; margin-top:20px;">
            <button class="btn btn-secondary btn-no" style="width:177px; height:40px;">${__("No")}</button>
            <button class="btn btn-primary btn-yes" style="width:177px; height:40px;">${__("Yes")}</button>
        </div>
    `);

    dialog.$wrapper.find('.btn-yes').on('click', async function () {
        try {
            await frm.save();

            dialog.hide();
            parentDialog.hide();
            fetchDocDetailsAndShowOverlay(frm);

        } catch (err) {
            frappe.msgprint({
                title: __('Error'),
                indicator: 'red',
                message: __('Could not save the form. Please fix errors.')
            });
        }
    });

    dialog.$wrapper.find(".btn-no").on("click", function () {
        const action = $(this).data('action');
        dialog.hide();
    });
}
function showWorkflowConfirmationDialog(frm, parentDialog, action) {
    const confirmDialog = new frappe.ui.Dialog({
        title: __("Confirm Action"),
        fields: [
            {
                fieldtype: "HTML",
                fieldname: "message",
                options: `
                    <div style="text-align:center; font-size:18px; color:#f5740cf8; margin-bottom:20px;">
                        ${__("Do you want to ")} <b>${action}</b> ?
                    </div>
                `
            }
        ]
    });
    // blue color - #164897
    confirmDialog.$wrapper.find(".modal-body").append(`
        <div style="display:flex; justify-content:center; gap:20px; margin-top:20px;">
            <button class="btn btn-secondary btn-no" style="width:150px;">${__("No")}</button>
            <button class="btn btn-primary btn-yes" style="width:150px;">${__("Yes")}</button>
        </div>
    `);
    confirmDialog.$wrapper.find('.btn-yes').on('click', async function () {

        let remarks = frm.doc.remarks_by_approvers;

        if (!remarks || remarks.trim() === "") {
            frappe.msgprint({
                title: __("Missing Remarks"),
                indicator: "red",
                message: __("Please enter remarks before proceeding.")
            });
            return;
        }

        confirmDialog.hide();
        await processWorkflowAction(frm, parentDialog, action);
    });

    confirmDialog.$wrapper.find('.btn-no').on('click', function () {
        confirmDialog.hide();
    });

    confirmDialog.show();
}
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}
function filter_not_regularized_layouts(frm){
    frm.set_query("layout", function() {
        return {
            filters: {
                "is_regularized": 0
            }
        };
    });
}
function custom_action_button(frm){
    frm.add_custom_button(__("Action"), async function () {
        show_preview(frm);
    })
    frm.custom_buttons[__("Action")].removeClass("btn-default").addClass("btn-primary");
}

function show_note_sheet_preview(file_url) {

    let file_ext = file_url.split('.').pop().toLowerCase();

    function make_large(d) {
        d.show();

        d.$wrapper.find('.modal-dialog').css({
            "max-width": "80vw",
            "width": "80vw"
        });
    }

    // ===== IMAGE =====
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(file_ext)) {

        let d = new frappe.ui.Dialog({
            title: 'Note Sheet Preview',
            size: 'large',
            fields: [
                { fieldtype: 'HTML', fieldname: 'preview_html' }
            ]
        });

        d.fields_dict.preview_html.$wrapper.html(`
            <div style="text-align:center">
                <img src="${file_url}" 
                     style="max-width:100%; max-height:80vh;" />
            </div>
        `);

        make_large(d);
    }

    // ===== PDF =====
    else if (file_ext === 'pdf') {

        let d = new frappe.ui.Dialog({
            title: 'Note Sheet Preview',
            size: 'large',
            fields: [
                { fieldtype: 'HTML', fieldname: 'preview_html' }
            ]
        });

        d.fields_dict.preview_html.$wrapper.html(`
            <iframe src="${file_url}#zoom=page-width" 
                style="width:100%; height:80vh; border:none;">
            </iframe>
        `);

        make_large(d);
    }

    // ===== OTHER =====
    else {
        frappe.msgprint(__('Preview not supported for this file type.'));
        window.open(file_url, '_blank');
    }
}
