// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Plot Draw", {
	refresh(frm) {
        frm.fields_dict.get_layout.$input.addClass('btn-primary');  
        breadcrumb_setting(frm);
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        frm.fields_dict.draw_plot.$input.addClass('btn-primary'); 
        frm.fields_dict.view_layout_map.$input.addClass('btn-primary'); 
        frm.fields_dict.view_plot_diagram.$input.addClass('btn-primary'); 
        frm.add_custom_button('Calculate Plot Area', function() {
            open_calculator(frm);
        });
        frm.custom_buttons[__("Calculate Plot Area")].removeClass("btn-default").addClass("btn-primary");
        
    },
    view_layout_map: function(frm){
        preview_pdf(frm.doc.layout_map);
    },
    view_plot_diagram: function(frm){
        preview_pdf(frm.doc.plot_diagram);
    },
    mouza(frm) {
        get_filtered_layouts(frm);
    },
    layout(frm) {
        if (frm.doc.mouza){
            get_filtered_layouts(frm);
        }
        get_filtered_plots(frm);
        if (!frm.doc.layout) {
            frm.set_value("layout_map", null);
            frm.set_value("plot_id", null);
            
        }
    },
    plot_id(frm) {
        if (frm.doc.layout){
            get_filtered_plots(frm);
        }
    },
    get_layout(frm) {

        if (!frm.doc.layout) {
            frappe.msgprint("Please select Layout");
            return;
        }
        if (!frm.doc.plot_id) {
            frappe.msgprint("Please select Plot ID");
            return;
        }
        frappe.call({
            method: "gunthewari.gunthewari.doctype.plot_draw.plot_draw.get_layout_file",
            args: {
                layout_name: frm.doc.layout
            }
        }).then(r => {

            if (r.message) {
                frm.set_value("layout_map", r.message).then(() => {});
            } else {
                frappe.msgprint(__("No Layout Map attached in selected Layout"));
            }
        });
    },
    draw_plot(frm){

        if (!frm.doc.layout_map) {
            frappe.msgprint(__("No Layout Map is Present"));
            return;
        }

        const file_url = frm.doc.layout_map.toLowerCase();

        const is_dwg = file_url.endsWith(".dwg");
        const is_pdf = file_url.endsWith(".pdf");

        if (is_dwg) {

            frappe.dom.freeze("Generating DWG preview… Please wait");

            frappe.call({
                method: "gunthewari.gunthewari.doctype.plot_draw.plot_draw.get_dwg_preview",
                args: { file_url: frm.doc.layout_map },
                callback: function (r) {
                    frappe.dom.unfreeze();

                    if (!r.message) {
                        frappe.msgprint(__("DWG preview not available"));
                        return;
                    }

                    open_snip_dialog(frm, r.message);
                }
            });

        }

        else if (is_pdf) {

            frappe.dom.freeze("Converting PDF… Please wait");

            frappe.call({
                method: "gunthewari.gunthewari.doctype.plot_draw.plot_draw.get_pdf_preview",
                args: { file_url: frm.doc.layout_map },
                callback: function (r) {

                    frappe.dom.unfreeze();

                    if (!r.message) {
                        frappe.msgprint(__("PDF preview not available"));
                        return;
                    }

                    open_snip_dialog(frm, r.message);
                }
            });

        }

        else {
            open_snip_dialog(frm, frm.doc.layout_map);
        }
    },
    north_right(frm) {
        make_radio_behavior(frm, 'north_right');
    },

    north_left(frm) {
        make_radio_behavior(frm, 'north_left');
    },

    north_up(frm) {
        make_radio_behavior(frm, 'north_up');
    },

    north_down(frm) {
        make_radio_behavior(frm, 'north_down');
    },

});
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
function get_filtered_layouts(frm) {
    frm.set_query("layout", function() {
        return {
            query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_layouts",
            filters: {
                mouza: frm.doc.mouza
            }
        };
    });
}
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}
function get_filtered_plots(frm) {
    frm.set_query("plot_id", function() {
        return {
            query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_plots",
            filters: {
                layout: frm.doc.layout
            }
        };
    });
}

function open_snip_dialog(frm, image_url) {

    let cropper;

    const dialog = new frappe.ui.Dialog({
        title: "Snip Image",
        size: 'extra-large',
        fields: [{ fieldtype: 'HTML', fieldname: 'image_area' }],
        primary_action_label: "OK",

        primary_action() {

            if (!cropper) {
                frappe.msgprint("Cropper not ready");
                return;
            }

            const canvas = cropper.getCroppedCanvas();

            if (!canvas) {
                frappe.msgprint(__("Please select area to snip"));
                return;
            }

            canvas.toBlob(function (blob) {

                const file = new File([blob], "snip.png", {
                    type: "image/png"
                });

                const form_data = new FormData();
                form_data.append("file", file);
                form_data.append("is_private", 0);
                form_data.append("csrf_token", frappe.csrf_token);

                fetch("/api/method/upload_file", {
                    method: "POST",
                    body: form_data,
                    credentials: "same-origin"
                })
                .then(r => r.json())
                .then(data => {

                    frm.set_value("plot_diagram", data.message.file_url)
                    .then(() => {
                        dialog.hide();
                        frm.save().then(() => {
                        frappe.msgprint(__("Plot Diagram saved successfully"));
                        });
                    });
                });

            }, "image/png");
        }
    });

    dialog.show();

    const $wrapper = dialog.$wrapper;

    // ================= FULLSCREEN =================

    $wrapper.find('.modal-dialog').css({
        width: '90vw',
        maxWidth: '90vw',
        height: '85vh',
        margin: '1vh auto'
    });

    $wrapper.find('.modal-content').css({
        height: '85vh',
        display: 'flex',
        flexDirection: 'column'
    });

    $wrapper.find('.modal-body').css({
        flex: '1',
        display: 'flex',
        flexDirection: 'column',
        padding: 0
    });

    // ================= HTML =================

    const html = `
    <div style="height:100%; display:flex; flex-direction:column; background:#1e1e1e; color:#fff;">

        <div style="padding:10px; text-align:center;">

            <button id="zoom-in">Zoom +</button>
            <button id="zoom-out">Zoom −</button>
            <button id="reset">Reset</button>

            <br><br>

            Rotate:
            <input id="angle" type="range" min="-180" max="180" value="0" style="width:300px;">
            <span id="angle-value">0°</span>

        </div>

        <div id="crop-workspace" style="flex:1; position:relative;">
            <img id="crop-image"
                 src="${image_url}"
                 style="max-width:100%; max-height:100%; display:block; margin:auto;">
        </div>

    </div>
    `;

    dialog.fields_dict.image_area.$wrapper.html(html);

    // ================= INIT CROPPER =================

    $wrapper.on('shown.bs.modal', function () {

        const image = $wrapper.find('#crop-image')[0];

        cropper = new Cropper(image, {

            viewMode: 1,
            autoCropArea: 1,

            movable: true,
            zoomable: true,
            cropBoxResizable: true,
            responsive: true,

            dragMode: "move",
            toggleDragModeOnDblclick: false,

            ready() {

                const containerData = cropper.getContainerData();
                const imageData = cropper.getImageData();

                const scale = Math.min(
                    containerData.width / imageData.naturalWidth,
                    containerData.height / imageData.naturalHeight
                );

                cropper.zoomTo(scale);
            }
        });

        // ===== ZOOM =====
        $wrapper.find('#zoom-in').click(() => cropper.zoom(0.1));
        $wrapper.find('#zoom-out').click(() => cropper.zoom(-0.1));
        $wrapper.find('#reset').click(() => cropper.reset());

        // ===== ROTATION + DEGREE DISPLAY =====
        const angleSlider = $wrapper.find('#angle');
        const angleValue = $wrapper.find('#angle-value');

        angleSlider.on('input', function () {
            const angle = parseInt(this.value);
            cropper.rotateTo(angle);
            angleValue.text(angle + "°");
        });

    });

    // ===== CLEANUP =====
    $wrapper.on('hidden.bs.modal', function () {
        if (cropper) cropper.destroy();
    });

}

function make_radio_behavior(frm, selected_field) {
    const checkboxes = [
        'north_right',
        'north_left',
        'north_up',
        'north_down',
    ];

    // If selected field is checked, uncheck all others
    if (frm.doc[selected_field]) {
        checkboxes.forEach(field => {
            if (field !== selected_field) {
                frm.set_value(field, 0);
            }
        });
    }
}

function open_calculator(frm) {

    let expression = "";

    let dialog = new frappe.ui.Dialog({
        title: 'Calculator',
        size: 'small',
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'calc_html'
            }
        ],
        primary_action_label: 'Use Value',
        primary_action() {
            const result = dialog.$wrapper.find('#calc-result').text();
            frm.set_value('calculated_area', parseFloat(result) || 0);
            dialog.hide();
        }
    });

    dialog.show();

    const html = `
        <style>
        .calc-container {
            font-family: system-ui;
        }

        .calc-display {
            background: #0f172a;
            color: #fff;
            padding: 18px;
            border-radius: 10px;
            text-align: right;
            margin-bottom: 12px;
        }

        .calc-expression {
            font-size: 14px;
            opacity: 0.7;
            min-height: 18px;
        }

        .calc-result {
            font-size: 28px;
            font-weight: bold;
        }

        .calc-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 8px;
        }

        .calc-btn {
            padding: 14px;
            font-size: 18px;
            border-radius: 10px;
            border: none;
            background: #f1f5f9;
            transition: 0.15s;
            cursor: pointer;
        }

        .calc-btn:hover {
            background: #e2e8f0;
            transform: translateY(-1px);
        }

        .calc-op {
            background: #2563eb;
            color: white;
        }

        .calc-op:hover {
            background: #1d4ed8;
        }

        .calc-eq {
            background: #16a34a;
            color: white;
            grid-column: span 2;
        }

        .calc-clear {
            background: #ef4444;
            color: white;
        }
        </style>

        <div class="calc-container">

            <div class="calc-display">
                <div id="calc-expression" class="calc-expression"></div>
                <div id="calc-result" class="calc-result">0</div>
            </div>

            <div class="calc-grid">

                <button class="calc-btn calc-clear" data-val="C">C</button>
                <button class="calc-btn calc-op" data-val="/">÷</button>
                <button class="calc-btn calc-op" data-val="*">×</button>
                <button class="calc-btn calc-op" data-val="-">−</button>

                <button class="calc-btn" data-val="7">7</button>
                <button class="calc-btn" data-val="8">8</button>
                <button class="calc-btn" data-val="9">9</button>
                <button class="calc-btn calc-op" data-val="+">+</button>

                <button class="calc-btn" data-val="4">4</button>
                <button class="calc-btn" data-val="5">5</button>
                <button class="calc-btn" data-val="6">6</button>

                <button class="calc-btn" data-val="1">1</button>
                <button class="calc-btn" data-val="2">2</button>
                <button class="calc-btn" data-val="3">3</button>

                <button class="calc-btn" data-val="0">0</button>
                <button class="calc-btn" data-val=".">.</button>
                <button class="calc-btn calc-eq" data-val="=">=</button>

            </div>

        </div>
    `;

    dialog.fields_dict.calc_html.$wrapper.html(html);

    const wrapper = dialog.$wrapper;

    wrapper.on('click', '.calc-btn', function () {

        const val = $(this).data('val');

        if (val === 'C') {
            expression = "";
        }
        else if (val === '=') {
            try {
                expression = eval(expression).toString();
            } catch {
                frappe.msgprint('Invalid Expression');
                expression = "";
            }
        }
        else {
            expression += val;
        }

        wrapper.find('#calc-expression').text(expression);

        try {
            const result = eval(expression);
            wrapper.find('#calc-result').text(result);
        } catch {
            wrapper.find('#calc-result').text("0");
        }
    });
}