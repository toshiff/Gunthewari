frappe.pages['erp-chatbot'].on_page_load = function(wrapper) {
    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'ERP Assistant',
        single_column: true
    });

    $(page.body).html(`
        <div id="chat-box" style="height:420px;overflow:auto;border:1px solid #ddd;padding:10px;margin-bottom:10px"></div>
        <input id="chat-input" class="form-control" placeholder="Ask anything about plots, layouts, applications..." />
    `);

    $('#chat-input').on('keypress', function(e) {
        if (e.which === 13 && this.value) {
            const msg = this.value;
            this.value = '';

            $('#chat-box').append(`<div><b>You:</b> ${msg}</div>`);

            frappe.call({
                method: "gunthewari.chatbot.api.ask",
                args: { question: msg },
                callback(r) {
                    // 🔑 r.message is ALREADY a JS object
                    renderBotResponse(r.message);
                }
            });
        }
    });
};


/* ================= RENDER BOT RESPONSE ================= */
function renderBotResponse(res) {
    const box = $('#chat-box');

    // 🔑 If backend sent JSON as STRING, parse it
    if (typeof res === "string") {
        try {
            res = JSON.parse(res);
        } catch (e) {
            box.append(`<div><b>Bot:</b> ${res}</div>`);
            return;
        }
    }

    if (!res || !res.type) {
        box.append(`<div><b>Bot:</b> ${JSON.stringify(res)}</div>`);
        return;
    }

    if (res.type === "text") {
        box.append(`<div><b>Bot:</b> ${res.message}</div>`);
    }
}
