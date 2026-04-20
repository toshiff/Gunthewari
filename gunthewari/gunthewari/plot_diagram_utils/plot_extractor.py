import os
import ezdxf
from shapely.geometry import Polygon, Point
import svgwrite
import matplotlib.pyplot as plt
import re

# --------------------------------------------------
# 1. READ DXF AND EXTRACT GEOMETRY + TEXT
# --------------------------------------------------

def read_dxf_entities(dxf_path):

    doc = ezdxf.readfile(dxf_path)
    msp = doc.modelspace()

    polygons = []
    labels = []

    # ---- Closed polylines (plots) ----
    for e in msp.query("LWPOLYLINE"):
        if e.closed:
            pts = [(p[0], p[1]) for p in e.get_points()]
            if len(pts) >= 3:
                polygons.append(Polygon(pts))

    # ---- TEXT entities ----
    for t in msp.query("TEXT"):
        insert = t.dxf.insert
        text = t.dxf.text.strip()
        labels.append((text, Point(insert.x, insert.y)))

    # ---- MTEXT entities ----
    for t in msp.query("MTEXT"):
        insert = t.dxf.insert
        text = t.plain_text().strip()
        labels.append((text, Point(insert.x, insert.y)))

    return polygons, labels


# --------------------------------------------------
# 2. MAP PLOT NUMBER → POLYGON
# --------------------------------------------------

def map_plots(polygons, labels):

    plot_map = {}

    for poly in polygons:
        for label, point in labels:
            if poly.contains(point):
                plot_map[label] = poly
                break

    return plot_map


# --------------------------------------------------
# 3. SAVE SVG DIAGRAM
# --------------------------------------------------
def save_svg(plot_no, poly, output_dir, roads):

    import os
    import svgwrite
    from shapely.geometry import LineString

    os.makedirs(output_dir, exist_ok=True)

    safe_name = safe_filename(plot_no)
    path = os.path.join(output_dir, f"plot_{safe_name}.svg")

    minx, miny, maxx, maxy = poly.bounds
    width = maxx - minx
    height = maxy - miny

    TARGET = 500
    MARGIN = 20

    scale = min(
        (TARGET - 2 * MARGIN) / width,
        (TARGET - 2 * MARGIN) / height
    )

    def transform(x, y):
        return (
            (x - minx) * scale + MARGIN,
            (height - (y - miny)) * scale + MARGIN
        )

    canvas = TARGET

    dwg = svgwrite.Drawing(
        path,
        size=(f"{canvas}px", f"{canvas}px"),
        viewBox=f"0 0 {canvas} {canvas}"
    )

    # -------------------------
    # Plot polygon
    # -------------------------

    plot_points = [transform(x, y) for x, y in poly.exterior.coords]

    dwg.add(
        dwg.polygon(
            plot_points,
            fill="#cfe8ff",
            stroke="black",
            stroke_width=2
        )
    )

    # -------------------------
    # Corner labels (A, B, C, D...)
    # -------------------------

    coords = list(poly.exterior.coords)

    for i, (x, y) in enumerate(coords[:-1]):  # last point repeats first

        px, py = transform(x, y)

        label = chr(65 + i)  # 65 = 'A'

        dwg.add(
            dwg.circle(
                center=(px, py),
                r=6,
                fill="white",
                stroke="black",
                stroke_width=1
            )
        )

        dwg.add(
            dwg.text(
                label,
                insert=(px, py - 10),
                font_size=14,
                fill="black",
                text_anchor="middle",
                alignment_baseline="middle",
                font_weight="bold"
            )
        )

    # -------------------------
    # Detect road edges
    # -------------------------

    road_edges = find_road_edges(poly, roads)

    for edge in road_edges:

        coords = list(edge.coords)
        p1 = transform(*coords[0])
        p2 = transform(*coords[1])

        # Red border
        dwg.add(
            dwg.line(p1, p2, stroke="red", stroke_width=4)
        )

        # Cross hatch
        for t in range(0, 10):
            x = p1[0] + (p2[0] - p1[0]) * t / 10
            y = p1[1] + (p2[1] - p1[1]) * t / 10

            dwg.add(
                dwg.line(
                    (x - 5, y - 5),
                    (x + 5, y + 5),
                    stroke="red",
                    stroke_width=1
                )
            )

        # Label
        mid = (
            (p1[0] + p2[0]) / 2,
            (p1[1] + p2[1]) / 2
        )

        dwg.add(
            dwg.text(
                "7.50 Mtr Road",
                insert=mid,
                font_size=14,
                fill="red",
                text_anchor="middle"
            )
        )

    # -------------------------
    # Plot number label
    # -------------------------

    dwg.add(
        dwg.text(
            str(plot_no),
            insert=(canvas / 2, canvas / 2),
            text_anchor="middle",
            alignment_baseline="middle",
            font_size=16
        )
    )

    dwg.save()

    return path

# --------------------------------------------------
# 4. SAVE PNG DIAGRAM (OPTIONAL)
# --------------------------------------------------

def save_png(plot_no, poly, output_dir):

    os.makedirs(output_dir, exist_ok=True)

    path = os.path.join(output_dir, f"plot_{plot_no}.png")

    x, y = poly.exterior.xy

    plt.figure()
    plt.fill(x, y, alpha=0.3)
    plt.plot(x, y)
    plt.axis("equal")
    plt.title(f"Plot {plot_no}")

    plt.savefig(path)
    plt.close() 

    return path


# --------------------------------------------------
# 5. MAIN EXTRACTION FUNCTION
# --------------------------------------------------

def extract_plots_from_dxf(dxf_path, output_dir):

    # ---- Step 1: Extract plot geometry ----
    polygons, labels = read_dxf_entities(dxf_path)

    plot_map = map_plots(polygons, labels)

    # ---- Step 2: Extract roads ONCE ----
    roads = extract_roads(dxf_path)

    results = []

    # ---- Step 3: Process each plot ----
    for plot_no, poly in plot_map.items():

        svg_path = save_svg(
            plot_no,
            poly,
            output_dir,
            roads      # 🔥 PASS ROADS HERE
        )

        results.append({
            "plot_number": plot_no,
            "svg_path": svg_path,
            "geometry_wkt": poly.wkt
        })

    return results


def safe_filename(text):
    """
    Convert plot number to filesystem-safe name
    """

    text = str(text)

    # Replace invalid characters with underscore
    text = re.sub(r'[<>:"/\\|?*]', "_", text)

    # Replace spaces
    text = text.replace(" ", "_")

    return text

def extract_roads(dxf_path):

    import ezdxf
    from shapely.geometry import Polygon

    doc = ezdxf.readfile(dxf_path)
    msp = doc.modelspace()

    roads = []

    for e in msp.query("LWPOLYLINE"):
        if e.closed:

            # OPTIONAL: filter by layer name
            layer = e.dxf.layer.lower()

            if "road" in layer:
                pts = [(p[0], p[1]) for p in e.get_points()]
                if len(pts) >= 3:
                    roads.append(Polygon(pts))

    return roads

from shapely.geometry import LineString

def find_road_edges(plot_poly, roads):

    road_edges = []

    coords = list(plot_poly.exterior.coords)

    for i in range(len(coords) - 1):

        edge = LineString([coords[i], coords[i + 1]])

        for road in roads:
            if edge.intersects(road):
                road_edges.append(edge)

    return road_edges
