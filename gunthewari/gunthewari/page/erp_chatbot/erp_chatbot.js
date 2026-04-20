frappe.pages['erp-chatbot'].on_page_load = function(wrapper) {
    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Gunthewari Assistant',
        single_column: true
    });

    // ================== UI LAYOUT ==================
    $(page.body).html(`
        <!-- HERO / TV MODE -->
        <div id="hero-mode" style="
            height:75vh;
            display:flex;
            align-items:center;
            justify-content:center;
        ">
            <div style="text-align:center; max-width:700px;">
                <h1 style="font-size:42px; font-weight:700;">
                    Gunthewari Assistant
                </h1>
                <p style="font-size:12px; color:#666; margin-bottom:30px;">
					<b>We are continuously improving this chatbot to address all your queries related to Gunthewari. 
					Please bear with us as we enhance its capabilities.</b>
                </p>

                <input
                    id="hero-input"
                    class="form-control"
                    style="font-size:18px; padding:14px; border-radius:8px;"
                    placeholder="e.g. How many plots are there?"
                />

                <div id="hero-suggestions" style="margin-top:25px;">
                    <span class="hero-suggestion">How many plots are there?</span>
                    <span class="hero-suggestion">Layout wise plot count</span>
                    <span class="hero-suggestion">Layout application status pie chart</span>
                    <span class="hero-suggestion">Plots in layout L-5</span>
                </div>
            </div>
        </div>

        <!-- CHAT MODE -->
        <div id="chat-mode" style="display:none;">
            <div id="chat-box"
                 style="height:420px;overflow:auto;border:1px solid #ddd;padding:10px;margin-bottom:10px">
            </div>
            <input
                id="chat-input"
                class="form-control"
                placeholder="Ask something else…"
            />
        </div>
    `);

    // ================== STYLES ==================
    $("<style>")
        .prop("type", "text/css")
        .html(`
            .hero-suggestion {
                display:inline-block;
                margin:6px;
                padding:8px 14px;
                background:#f5f5f5;
                border-radius:20px;
                cursor:pointer;
                font-size:14px;
            }
            .hero-suggestion:hover {
                background:#e0e0e0;
            }
        `)
        .appendTo("head");

    // ================== HELPERS ==================
    function startChat(query) {
        $("#hero-mode").hide();
        $("#chat-mode").show();

        $("#chat-box").append(`<div><b>You:</b> ${query}</div>`);
        callBot(query);
    }

    function callBot(msg) {
        frappe.call({
            method: "gunthewari.chatbot.api.ask",
            args: { question: msg },
            callback(r) {
                console.log("Chatbot response:", r);

                let res = r.message;

                // Handle server messages
                if (!res && r._server_messages) {
                    try {
                        const msgs = JSON.parse(r._server_messages);
                        res = msgs[0];
                    } catch (e) {}
                }

                // Parse JSON string
                if (typeof res === "string") {
                    try {
                        res = JSON.parse(res);
                    } catch (e) {
                        $("#chat-box").append(`<div><b>Bot:</b> ${res}</div>`);
                        return;
                    }
                }

                if (!res) {
                    $("#chat-box").append(`<div><b>Bot:</b> (No response)</div>`);
                    return;
                }

                renderBotResponse(res);
            }
        });
    }

    // ================== EVENTS ==================
    $("#hero-input").on("keypress", function(e) {
        if (e.which === 13 && this.value) {
            startChat(this.value);
        }
    });

    $(document).on("click", ".hero-suggestion", function() {
        startChat($(this).text());
    });

    $("#chat-input").on("keypress", function(e) {
        if (e.which === 13 && this.value) {
            const msg = this.value;
            this.value = "";
            $("#chat-box").append(`<div><b>You:</b> ${msg}</div>`);
            callBot(msg);
        }
    });
};


// ================== RENDER BOT RESPONSE ==================
function renderBotResponse(res) {
    const box = $("#chat-box");

    // TEXT
    if (res.type === "text") {
        box.append(`<div><b>Bot:</b> ${res.message}</div>`);
    }

    // TABLE
    else if (res.type === "table") {
        let html = `<div style="margin-top:10px">
            <b>${res.title}</b>
            <table class="table table-bordered table-sm">
            <thead><tr>`;

        res.columns.forEach(c => html += `<th>${c}</th>`);
        html += `</tr></thead><tbody>`;

        res.rows.forEach(row => {
            html += "<tr>";
            row.forEach(cell => html += `<td>${cell}</td>`);
            html += "</tr>";
        });

        html += `</tbody></table></div>`;
        box.append(html);
    }

    // CHART
    else if (res.type === "chart") {
        const chartId = "chart_" + Date.now();

        box.append(`
            <div style="margin-top:10px">
                <b>${res.title}</b>
                <div id="${chartId}"></div>
            </div>
        `);

        new frappe.Chart(`#${chartId}`, {
            data: {
                labels: res.labels,
                datasets: [{ values: res.values }]
            },
            type: res.chart_type
        });
    }

    box.scrollTop(box[0].scrollHeight);
}
