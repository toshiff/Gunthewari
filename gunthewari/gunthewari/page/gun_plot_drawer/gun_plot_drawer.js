frappe.pages['gun-plot-drawer'].on_page_load = function(wrapper) {
    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Plot Drawer',
        single_column: true
    });

    $(page.body).html(`
        <div style="display:flex;">
            <div id="toolbox" style="width:220px;padding:10px;">
                <button id="drawPlot" class="btn btn-primary btn-sm">Draw Plot</button>
                <button id="undoBtn" class="btn btn-secondary btn-sm">Undo</button>
                <hr>
                <div id="plotLink"></div>
                <br>
                <button id="saveDiagram" class="btn btn-success btn-sm">Save Diagram</button>
            </div>
            <div id="container" style="border:1px solid #ccc;"></div>
        </div>
    `);

    const plotControl = frappe.ui.form.make_control({
        parent: document.getElementById("plotLink"),
        df: {
            fieldtype: "Link",
            options: "Plot",
            fieldname: "plot_id",
            placeholder: "Select Plot"
        },
        render_input: true
    });
    plotControl.refresh();

    frappe.require("https://unpkg.com/konva@9/konva.min.js", () => {
        init_plot_drawer(plotControl);
    });
};

function init_plot_drawer(plotControl) {

    const stage = new Konva.Stage({
        container: 'container',
        width: 800,
        height: 600,
    });

    const layer = new Konva.Layer();
    stage.add(layer);

    let history = [];
    let pointCircles = [];
    let sideLabels = [];
    let cornerLabels = [];
    let centerLabel = null;
    let polygonLine = null;
    let isDrawing = false;

    function saveHistory() {
        history.push(pointCircles.map(c => ({ x: c.x(), y: c.y() })));
    }

    function clearAll() {
        pointCircles.forEach(c => c.destroy());
        sideLabels.forEach(l => l.destroy());
        cornerLabels.forEach(l => l.destroy());
        if (centerLabel) centerLabel.destroy();
        if (polygonLine) polygonLine.destroy();

        pointCircles = [];
        sideLabels = [];
        cornerLabels = [];
        centerLabel = null;
        polygonLine = null;
    }

    document.getElementById("drawPlot").onclick = () => {
        clearAll();
        history = [];
        isDrawing = true;
        layer.draw();
    };

    document.getElementById("undoBtn").onclick = () => {
        if (history.length < 2) return;
        history.pop();
        const prev = history[history.length - 1];
        clearAll();

        prev.forEach(p => createPoint(p.x, p.y, false));
        drawPolygon();
        updateShape();
    };

    function createPoint(x, y, save=true) {
        const circle = new Konva.Circle({
            x, y,
            radius: 5,
            fill: 'red',
            draggable: true
        });

        circle.on('dragmove', updateShape);
        circle.on('dragend', saveHistory);

        pointCircles.push(circle);
        layer.add(circle);
        if (save) saveHistory();
    }

    let clickTimeout = null;

    stage.on('click', () => {
        if (!isDrawing) return;

        clickTimeout = setTimeout(() => {
            const pos = stage.getPointerPosition();

            if (pointCircles.length >= 3) {
                const first = pointCircles[0];
                const distance = Math.hypot(first.x() - pos.x, first.y() - pos.y);

                if (distance < 12) {
                    polygonLine.closed(true);
                    isDrawing = false;

                    pointCircles.forEach(c => {
                        c.draggable(true);
                    });

                    updateShape();
                    saveHistory();
                    layer.draw();
                    return;
                }
            }

            createPoint(pos.x, pos.y);
            drawPolygon();
            layer.draw();

        }, 200);
    });


    stage.on('dblclick', () => {
        if (clickTimeout) clearTimeout(clickTimeout);
        if (pointCircles.length < 3) return;
        polygonLine.closed(true);
        isDrawing = false;
        updateShape();
    });

    function drawPolygon() {
        if (polygonLine) polygonLine.destroy();
        if (pointCircles.length < 2) return;

        polygonLine = new Konva.Line({
            points: pointCircles.flatMap(c => [c.x(), c.y()]),
            stroke: 'blue',
            strokeWidth: 2,
            fill: 'rgba(0,128,255,0.15)',
            closed: false
        });

        layer.add(polygonLine);
        polygonLine.moveToBottom();
    }

    function updateShape() {
        if (!polygonLine) return;

        sideLabels.forEach(l => l.destroy());
        cornerLabels.forEach(l => l.destroy());
        if (centerLabel) centerLabel.destroy();

        sideLabels = [];
        cornerLabels = [];

        const points = pointCircles.flatMap(c => [c.x(), c.y()]);
        polygonLine.points(points);

        addSideLabels(points);
        addCornerLabels(points);
        addCenterLabel(points);

        layer.draw();
    }

    function addSideLabels(points) {
        const offset = 35;
        const centerX = points.filter((_,i)=>i%2===0).reduce((a,b)=>a+b,0)/(points.length/2);
        const centerY = points.filter((_,i)=>i%2===1).reduce((a,b)=>a+b,0)/(points.length/2);

        for (let i=0;i<points.length;i+=2){
            let x1=points[i], y1=points[i+1];
            let x2=points[(i+2)%points.length], y2=points[(i+3)%points.length];

            const midX=(x1+x2)/2, midY=(y1+y2)/2;
            const dx=x2-x1, dy=y2-y1;
            const angle=Math.atan2(dy,dx)*180/Math.PI;

            let perpX=-dy, perpY=dx;
            const len=Math.sqrt(perpX**2+perpY**2);
            perpX/=len; perpY/=len;

            const toCenterX=centerX-midX, toCenterY=centerY-midY;
            if(perpX*toCenterX+perpY*toCenterY>0){ perpX*=-1; perpY*=-1; }

            const label=new Konva.Text({
                x: midX+perpX*offset,
                y: midY+perpY*offset,
                text:"Label",
                fontSize:14,
                fill:"green",
                rotation:angle
            });

            label.offsetX(label.width()/2);
            label.offsetY(label.height()/2);

            label.on("click", e=>{
                e.cancelBubble=true;
                const t=prompt("Enter label:",label.text());
                if(t){ label.text(t); label.offsetX(label.width()/2); label.offsetY(label.height()/2); layer.draw(); }
            });

            sideLabels.push(label);
            layer.add(label);
        }
    }

    function addCornerLabels(points) {
        cornerLabels.forEach(l => l.destroy());
        cornerLabels = [];

        const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

        let vertices = [];
        for (let i = 0; i < points.length; i += 2) {
            vertices.push({ x: points[i], y: points[i + 1] });
        }

        if (vertices.length > 2) {
            const first = vertices[0];
            const last = vertices[vertices.length - 1];

            const distance = Math.hypot(first.x - last.x, first.y - last.y);

            if (distance < 5) {
                vertices.pop();
            }
        }

        vertices.forEach((pt, index) => {
            const label = new Konva.Text({
                x: pt.x + 8,
                y: pt.y + 8,
                text: letters[index],
                fontSize: 14,
                fontStyle: "bold",
                fill: "black"
            });

            cornerLabels.push(label);
            layer.add(label);
        });
    }


    function addCenterLabel(points){
        const xs=points.filter((_,i)=>i%2===0);
        const ys=points.filter((_,i)=>i%2===1);
        const centerX=(Math.min(...xs)+Math.max(...xs))/2;
        const centerY=(Math.min(...ys)+Math.max(...ys))/2;

        centerLabel=new Konva.Text({
            x:centerX,
            y:centerY,
            text:"Plot Label",
            fontSize:16,
            fill:"blue"
        });

        centerLabel.offsetX(centerLabel.width()/2);
        centerLabel.offsetY(centerLabel.height()/2);

        centerLabel.on("click", e=>{
            e.cancelBubble=true;
            const t=prompt("Enter plot label:",centerLabel.text());
            if(t){ centerLabel.text(t); centerLabel.offsetX(centerLabel.width()/2); centerLabel.offsetY(centerLabel.height()/2); layer.draw(); }
        });

        layer.add(centerLabel);
    }

    document.getElementById("saveDiagram").onclick=()=>{
        const plotId=plotControl.get_value();
        if(!plotId){ frappe.msgprint("Please select Plot first"); return; }

        const dataURL=stage.toDataURL({pixelRatio:2});
        frappe.call({
            method:"gunthewari.gunthewari.page.gun_plot_drawer.gun_plot_drawer.save_rl_layout",
            args:{ plot_id:plotId, image:dataURL },
            callback:r=>{
                if(r.message){
                    frappe.msgprint("Plot Diagram Saved Successfully");
                }
            }
        });
    };
}
