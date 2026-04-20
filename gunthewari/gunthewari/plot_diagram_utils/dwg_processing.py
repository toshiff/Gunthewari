import subprocess
import os

def convert_dwg_to_dxf(dwg_path, output_dir):

    os.makedirs(output_dir, exist_ok=True)

    input_dir = os.path.dirname(dwg_path)
    file_name = os.path.basename(dwg_path)

    cmd = [
        "/usr/bin/ODAFileConverter",
        input_dir,
        output_dir,
        "ACAD2018",
        "DXF",
        "1",
        "1",
        file_name
    ]

    subprocess.run(
        cmd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=True
    )

    return os.path.join(
        output_dir,
        file_name.replace(".dwg", ".dxf")
    )
