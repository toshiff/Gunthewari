// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Demand Verification", {
	refresh(frm) {
        frm.disable_save();
        breadcrumb_setting(frm);
        custom_action_button(frm);        
        frm.page.clear_indicator();
        $(".actions-btn-group").hide();
        if (frm.timeline && frappe.session.user != "Administrator") {
            frm.timeline.wrapper.hide();
            $('.form-footer').hide();
        }
	},
    setup: function (frm) {
        breadcrumb_setting(frm);
        custom_action_button(frm);        
    },
});

function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}
function custom_action_button(frm){
    frm.add_custom_button(__("Action"), async function () {
        show_preview(frm);
    })
    frm.custom_buttons[__("Action")].removeClass("btn-default").addClass("btn-primary");
}

function show_preview(frm) {
    const project_general_details = generateGeneralDetails(frm);

    const preview_details_html = $(`
        <div style="font-size: 12px;">
            ${project_general_details}
        </div>`);

    const dialog = new frappe.ui.Dialog({
        title: "Demand Verification",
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

function generateGeneralDetails(frm) {
    return `
        ${generateRemarksSection(frm)}
        ${generateAttachmentTable(frm)}
        <hr>
    `;
}

function generateRemarksSection(frm) {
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
    }
}

// PROCESS WORKFLOW ACTION
async function processWorkflowAction(frm, dialog, action) {
    try {
        await frm.save();
        const docName = frm.doc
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
            frappe.show_alert({
                message: __("Demand has been {0}", [frm.doc.workflow_state]),
                indicator: "green"
            }, 5);
            dialog.hide();
            // print_receipts_model(frm, docName);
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

// function print_receipts_model(frm, docName) {
//     let receipt_dialog = new frappe.ui.Dialog({
//         title: __('Receipt Options'),
//         static: true,
//         fields: [
//             {
//                 fieldtype: 'HTML',
//                 options: `
//                     <div style="text-align: center;">
//                         <button class="btn btn-primary" id="receipt-in-english" style="margin: 5px;">${__('Demand Note In English')}</button>
//                         <button class="btn btn-primary" id="receipt-in-marathi" style="margin: 5px;">${__('Demand Note In Marathi')}</button>
//                         <button class="btn btn-danger" id="close-receipt" style="margin: 5px;">${__('Close')}</button>
//                     </div>
//                 `
//             }
//         ]
//     });

//     receipt_dialog.$wrapper.find('#receipt-in-english').on('click', function () {
//         download_pdf(frm.doc);
//         frappe.set_route("app/gunthewari");
//         receipt_dialog.hide();
//     });

//     receipt_dialog.$wrapper.find('#receipt-in-marathi').on('click', function () {
//         download_pdf(frm.doc, "mr");
//         frappe.set_route("app/gunthewari");
//         receipt_dialog.hide();
//     });


//     receipt_dialog.$wrapper.find('#close-receipt').on('click', function () {
//         frappe.set_route("app/gunthewari");
//         receipt_dialog.hide();
//     });

//     receipt_dialog.show();
// }

// function download_pdf(doc, lang = null) {
//     let url = `/api/method/gunthewari.gunthewari.doctype.demand_verification.demand_verification.download_demand_print?document_name=${doc.name}`;

//     if (lang) {
//         url += `&language=${lang}`;
//     }

//     // This tells browser to download file directly
//     window.open(url, "_blank");
// }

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