import os
import sys
import shutil
import json
import csv
import io
import threading
import time
import urllib.request
import webbrowser
from contextlib import asynccontextmanager
from typing import List, Dict, Any, Optional
from datetime import datetime
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

def _open_browser_when_ready(url: str = "http://127.0.0.1:8000"):
    for _ in range(50):
        time.sleep(0.25)
        try:
            with urllib.request.urlopen(url, timeout=1) as resp:
                if resp.status == 200:
                    print(f"\n[OK] Servidor activo. Abriendo navegador en {url}...\n")
                    webbrowser.open(url)
                    return
        except Exception:
            pass

# Ensure project root is in sys.path to import centralized version.py
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

try:
    from version import __version__, APP_NAME, APP_TITLE
except ImportError:
    __version__ = "2.3.0"
    APP_NAME = "Asistente de Picking Fruver"
    APP_TITLE = f"{APP_NAME} v{__version__} - Gestión de Despacho"

@asynccontextmanager
async def lifespan(app: FastAPI):
    if os.environ.get("AUTO_OPEN_BROWSER") == "1":
        threading.Thread(target=_open_browser_when_ready, daemon=True).start()
    yield

app = FastAPI(title=APP_NAME, version=__version__, lifespan=lifespan)

if getattr(sys, "frozen", False):
    BUNDLE_DIR = getattr(sys, "_MEIPASS", os.path.abspath("."))
    BASE_DIR = os.path.dirname(sys.executable)
    STATIC_DIR = os.path.join(BUNDLE_DIR, "app", "static")
    if not os.path.exists(STATIC_DIR):
        STATIC_DIR = os.path.join(BUNDLE_DIR, "static")
else:
    BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")

def _load_dotenv(env_path: str) -> None:
    """Load key=value pairs from a .env file without overwriting existing OS env vars."""
    if not os.path.exists(env_path):
        return
    try:
        with open(env_path, "r", encoding="utf-8") as f:
            for raw_line in f:
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, val = line.split("=", 1)
                key = key.strip()
                val = val.strip().strip('"').strip("'")
                if key:
                    os.environ.setdefault(key, val)
    except OSError:
        pass


_load_dotenv(os.path.join(BASE_DIR, ".env"))

DRAFTS_DIR = os.path.join(BASE_DIR, "drafts")
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
WORKBOOKS_DIR = os.path.join(BASE_DIR, "workbooks")
ERP_NAME = os.environ.get("ERP_NAME", "ERP Demo")
CNTB_DIR = os.environ.get("ERP_EXPORT_DIR", os.path.join(BASE_DIR, "erp_export"))
try:
    os.makedirs(CNTB_DIR, exist_ok=True)
except OSError:
    pass

os.makedirs(DRAFTS_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)
os.makedirs(WORKBOOKS_DIR, exist_ok=True)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def get_index():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


@app.get("/api/version")
def api_get_version():
    return {
        "version": __version__,
        "app_name": APP_NAME,
        "erp_name": ERP_NAME,
        "app_title": f"{APP_NAME} v{__version__} - {ERP_NAME}"
    }


def parse_csv_matrix(content: bytes) -> List[List[str]]:
    # Try encodings common in Windows / Excel
    text = None
    for enc in ["latin-1", "cp1252", "utf-8", "utf-8-sig"]:
        try:
            text = content.decode(enc)
            break
        except Exception:
            continue
    if text is None:
        text = content.decode("latin-1", errors="replace")

    # Detect delimiter
    first_line = text.split("\n")[0] if text else ""
    delimiter = ";" if ";" in first_line else ","

    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    return [list(row) for row in reader]


def parse_excel_matrix(content: bytes) -> List[List[str]]:
    # 1. Try modern .xlsx via openpyxl
    try:
        import openpyxl
        wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
        ws = wb.active
        matrix = []
        for row in ws.iter_rows(values_only=True):
            matrix.append([str(cell) if cell is not None else "" for cell in row])
        if matrix and len(matrix) > 1:
            return matrix
    except Exception:
        pass

    # 2. Try legacy .xls (Excel 97-2003 BIFF8) via xlrd
    try:
        import xlrd
        wb = xlrd.open_workbook(file_contents=content)
        ws = wb.sheet_by_index(0)
        matrix = []
        for r in range(ws.nrows):
            row = []
            for c in range(ws.ncols):
                val = ws.cell_value(r, c)
                if isinstance(val, float) and val.is_integer():
                    row.append(str(int(val)))
                elif val is not None:
                    row.append(str(val))
                else:
                    row.append("")
            matrix.append(row)
        if matrix and len(matrix) > 1:
            return matrix
    except Exception:
        pass

    # 3. Fallback: parse as text/csv (some ERPs export CSV with .xls extension)
    return parse_csv_matrix(content)


def clean_num_str(val: str) -> str:
    if not val:
        return ""
    return val.strip().replace(" ", "")


def parse_float_safe(val: str) -> Optional[float]:
    if not val:
        return None
    val = clean_num_str(val).replace(",", ".")
    try:
        return float(val)
    except ValueError:
        return None


def format_spanish_float(num: Optional[float]) -> str:
    if num is None:
        return ""
    # If integer, still format nicely or with decimals if needed
    if num == int(num):
        return f"{int(num)}"
    # Round to 2 or 3 decimals max
    s = f"{num:.3f}".rstrip("0").rstrip(".")
    return s.replace(".", ",")


@app.post("/api/parse-template")
async def parse_template(file: UploadFile = File(...)):
    filename = file.filename or "plantilla.csv"
    content = await file.read()

    # Determine type
    lower_name = filename.lower()
    if lower_name.endswith(".xlsx") or lower_name.endswith(".xls"):
        raw_matrix = parse_excel_matrix(content)
    else:
        raw_matrix = parse_csv_matrix(content)

    if not raw_matrix or len(raw_matrix) < 2:
        raise HTTPException(status_code=400, detail="El archivo no contiene suficientes filas o está vacío.")

    # Target export filename must be exact same name with .csv extension
    base_name = os.path.splitext(filename)[0]
    export_filename = f"{base_name}.csv"

    header_row = raw_matrix[0]

    # Find schools in header row
    # Schools have titles starting from col 4 or 5
    # Let's detect all columns with school names
    schools = []
    school_id = 0

    # Let's inspect pairs of columns
    # Typically: Col k-1 is Pedido, Col k has School Name and is Picking slot
    col_idx = 4
    while col_idx < len(header_row):
        h_text = header_row[col_idx].strip()
        if h_text and h_text not in ["#", "Escuelas", "Total", ""]:
            # Found school at col_idx
            # Previous col (col_idx - 1) is the ordered column
            order_col = col_idx - 1
            pick_col = col_idx
            schools.append({
                "id": school_id,
                "name": h_text,
                "order_col": order_col,
                "pick_col": pick_col
            })
            school_id += 1
            col_idx += 2
        else:
            col_idx += 1

    # If no schools detected via pairs, fallback to any non-empty header after col 3
    if not schools:
        col_idx = 4
        for c in range(col_idx, len(header_row)):
            txt = header_row[c].strip()
            if txt:
                schools.append({
                    "id": school_id,
                    "name": txt,
                    "order_col": c,
                    "pick_col": c + 1
                })
                school_id += 1

    # Extract items/rows
    items = []
    for r_idx in range(1, len(raw_matrix)):
        row = raw_matrix[r_idx]
        if not row or not any(cell.strip() for cell in row):
            continue

        item_num = row[0].strip() if len(row) > 0 else f"{r_idx}"
        group = row[1].strip() if len(row) > 1 else ""
        subgroup = row[2].strip() if len(row) > 2 else ""
        name = row[3].strip() if len(row) > 3 else (row[1].strip() if len(row) > 1 else f"Item {r_idx}")

        orders = {}
        picks = {}

        for sch in schools:
            s_id = str(sch["id"])
            o_col = sch["order_col"]
            p_col = sch["pick_col"]

            raw_order = row[o_col].strip() if o_col < len(row) else ""
            raw_pick = row[p_col].strip() if p_col < len(row) else ""

            o_val = parse_float_safe(raw_order)
            p_val = parse_float_safe(raw_pick)

            orders[s_id] = o_val
            picks[s_id] = p_val

        # Is this an item that requires picking (FRUVER)?
        is_fruver = (group.upper() == "FRUVER") or ("FRUVER" in group.upper()) or ("ALIÑOS" in subgroup.upper()) or ("FRUTAS" in subgroup.upper()) or ("HORTALIZAS" in subgroup.upper()) or ("TUBERCULOS" in subgroup.upper()) or ("VERDURAS" in subgroup.upper())

        items.append({
            "row_idx": r_idx,
            "index": item_num,
            "group": group,
            "subgroup": subgroup,
            "name": name,
            "is_fruver": is_fruver,
            "orders": orders,
            "picks": picks
        })

    return {
        "original_filename": filename,
        "export_filename": export_filename,
        "schools": schools,
        "items": items,
        "raw_matrix": raw_matrix
    }


class DraftPayload(BaseModel):
    draft_id: str
    export_filename: str
    schools: List[Dict[str, Any]]
    items: List[Dict[str, Any]]
    raw_matrix: List[List[str]]
    photo_data_url: Optional[str] = None


def generate_excel_workbook(export_filename: str, schools: List[Dict[str, Any]], items: List[Dict[str, Any]], raw_matrix: List[List[str]]) -> str:
    base_name = os.path.splitext(export_filename)[0]
    safe_name = "".join(c for c in base_name if c.isalnum() or c in "._- ")
    target_excel = os.path.join(WORKBOOKS_DIR, f"{safe_name}.xlsx")

    # Clone matrix
    matrix = [list(r) for r in raw_matrix]

    # Map items back into matrix
    for item in items:
        r_idx = item["row_idx"]
        if r_idx >= len(matrix):
            continue

        row = matrix[r_idx]
        row_total_picks = 0.0
        has_any_pick = False

        for sch in schools:
            s_id = str(sch["id"])
            p_col = sch["pick_col"]

            while len(row) <= p_col:
                row.append("")

            pick_val = item["picks"].get(s_id)
            if pick_val is not None:
                if float(pick_val) == 0.0:
                    pick_val = 0.01
                row[p_col] = pick_val
                row_total_picks += float(pick_val)
                has_any_pick = True
            else:
                row[p_col] = ""

        if len(row) > 46 and has_any_pick:
            row[46] = round(row_total_picks, 2)

    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Picking Fruver"

    for r_data in matrix:
        formatted_row = []
        for cell in r_data:
            if isinstance(cell, (int, float)):
                formatted_row.append(cell)
            elif isinstance(cell, str) and cell:
                num = parse_float_safe(cell)
                formatted_row.append(num if num is not None else cell)
            else:
                formatted_row.append(cell)
        ws.append(formatted_row)

    try:
        wb.save(target_excel)
    except PermissionError:
        # If Excel currently has the file open and locked, save to an alternate copy
        alt_excel = os.path.join(WORKBOOKS_DIR, f"{safe_name}_edicion.xlsx")
        try:
            wb.save(alt_excel)
            return alt_excel
        except Exception:
            pass

    return target_excel


@app.post("/api/save-draft")
async def save_draft(payload: DraftPayload):
    safe_name = "".join(c for c in payload.export_filename if c.isalnum() or c in "._- ")
    if not safe_name:
        safe_name = "borrador"
    draft_file = os.path.join(DRAFTS_DIR, f"{safe_name}.json")

    data = payload.dict()
    data["updated_at"] = datetime.now().isoformat()

    with open(draft_file, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    # ALSO update the actual Excel workbook!
    excel_path = generate_excel_workbook(
        payload.export_filename, payload.schools, payload.items, payload.raw_matrix
    )

    return {
        "status": "ok",
        "message": f"Progreso guardado y Excel actualizado exitosamente en {excel_path}",
        "excel_path": excel_path,
        "updated_at": data["updated_at"]
    }


class OpenExcelPayload(BaseModel):
    export_filename: str
    schools: List[Dict[str, Any]]
    items: List[Dict[str, Any]]
    raw_matrix: List[List[str]]


def launch_excel_file(excel_path: str) -> bool:
    """Visibly launch or activate Excel on the local desktop."""
    abs_path = os.path.abspath(excel_path)
    ps1_script = os.path.join(os.path.dirname(__file__), "open_excel.ps1")
    
    if os.path.exists(ps1_script):
        try:
            res = subprocess.run([
                "powershell",
                "-NoProfile",
                "-ExecutionPolicy", "Bypass",
                "-File", ps1_script,
                "-Path", abs_path
            ], capture_output=True, text=True, timeout=12)
            if "SUCCESS" in res.stdout:
                return True
        except Exception:
            pass

    # Fallback to os.startfile
    try:
        os.startfile(abs_path)
        return True
    except Exception:
        pass

    return False


@app.post("/api/open-excel")
async def open_excel(payload: OpenExcelPayload):
    excel_path = generate_excel_workbook(
        payload.export_filename, payload.schools, payload.items, payload.raw_matrix
    )
    if not os.path.exists(excel_path):
        raise HTTPException(status_code=404, detail="No se pudo generar el archivo Excel.")

    filename = os.path.basename(excel_path)
    download_url = f"/api/download-workbook/{filename}"

    launched = launch_excel_file(excel_path)

    return {
        "status": "ok",
        "excel_path": excel_path,
        "filename": filename,
        "download_url": download_url,
        "launched": launched,
        "message": f"Archivo {filename} sincronizado correctamente."
    }


@app.get("/api/download-workbook/{filename}")
async def download_workbook(filename: str):
    safe_name = os.path.basename(filename)
    excel_path = os.path.join(WORKBOOKS_DIR, safe_name)
    if not os.path.exists(excel_path):
        raise HTTPException(status_code=404, detail=f"Archivo no encontrado: {safe_name}")

    return FileResponse(
        excel_path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=safe_name
    )


@app.get("/api/list-drafts")
async def list_drafts():
    files = []
    if os.path.exists(DRAFTS_DIR):
        for f in os.listdir(DRAFTS_DIR):
            if f.endswith(".json"):
                p = os.path.join(DRAFTS_DIR, f)
                try:
                    with open(p, "r", encoding="utf-8") as jf:
                        d = json.load(jf)
                        files.append({
                            "draft_id": f,
                            "filename": d.get("export_filename", f),
                            "updated_at": d.get("updated_at", ""),
                            "schools_count": len(d.get("schools", [])),
                            "items_count": len(d.get("items", []))
                        })
                except Exception:
                    continue
    files.sort(key=lambda x: x["updated_at"], reverse=True)
    return files


@app.get("/api/load-draft/{draft_id}")
async def load_draft(draft_id: str):
    p = os.path.join(DRAFTS_DIR, draft_id)
    if not os.path.exists(p):
        raise HTTPException(status_code=404, detail="Borrador no encontrado.")
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)


@app.delete("/api/delete-draft/{draft_id}")
async def delete_draft(draft_id: str):
    safe_id = os.path.basename(draft_id)
    p = os.path.join(DRAFTS_DIR, safe_id)
    if os.path.exists(p):
        try:
            os.remove(p)
            return {"status": "ok", "message": f"Borrador {safe_id} eliminado."}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error al eliminar: {str(e)}")
    raise HTTPException(status_code=404, detail="Borrador no encontrado.")


class ExportPayload(BaseModel):
    export_filename: str
    schools: List[Dict[str, Any]]
    items: List[Dict[str, Any]]
    raw_matrix: List[List[str]]


@app.post("/api/export-csv")
async def export_csv(payload: ExportPayload):
    # Reconstruct exact matrix
    matrix = [list(r) for r in payload.raw_matrix]

    # Map items back into matrix
    for item in payload.items:
        r_idx = item["row_idx"]
        if r_idx >= len(matrix):
            continue

        row = matrix[r_idx]
        row_total_picks = 0.0
        has_any_pick = False

        for sch in payload.schools:
            s_id = str(sch["id"])
            p_col = sch["pick_col"]

            # Ensure row has enough columns
            while len(row) <= p_col:
                row.append("")

            pick_val = item["picks"].get(s_id)
            if pick_val is not None:
                # El sistema ERP destino no admite 0 absoluto. Convertir 0 a 0.01
                if float(pick_val) == 0.0:
                    pick_val = 0.01
                row[p_col] = format_spanish_float(pick_val)
                row_total_picks += float(pick_val)
                has_any_pick = True
            else:
                row[p_col] = ""

        # Update row total at col 46 if present
        if len(row) > 46:
            if has_any_pick:
                row[46] = format_spanish_float(round(row_total_picks, 2))

    # Save to local output directory
    target_file = os.path.join(OUTPUT_DIR, payload.export_filename)
    with open(target_file, "w", newline="", encoding="latin-1", errors="replace") as f:
        writer = csv.writer(f, delimiter=";")
        for row in matrix:
            writer.writerow(row)

    file_size = os.path.getsize(target_file)
    return {
        "status": "ok",
        "filename": payload.export_filename,
        "local_path": target_file,
        "size_bytes": file_size,
        "message": f"Archivo exportado localmente en {target_file}"
    }


class SendCntbPayload(BaseModel):
    export_filename: str


@app.post("/api/send-to-cntb")
async def send_to_cntb(payload: SendCntbPayload):
    src_file = os.path.join(OUTPUT_DIR, payload.export_filename)
    if not os.path.exists(src_file):
        raise HTTPException(status_code=400, detail="Primero debes generar el archivo CSV local antes de enviarlo a la carpeta ERP.")

    if not os.path.exists(CNTB_DIR):
        raise HTTPException(
            status_code=500,
            detail=f"No se pudo acceder a la ruta {CNTB_DIR}. Verifica que la carpeta compartida o variable ERP_EXPORT_DIR sea accesible."
        )

    dst_file = os.path.join(CNTB_DIR, payload.export_filename)

    # Perform safe copy
    shutil.copy2(src_file, dst_file)

    return {
        "status": "ok",
        "filename": payload.export_filename,
        "destination_path": dst_file,
        "message": f"¡Archivo copiado con éxito a {dst_file}!"
    }


@app.get("/api/cntb-status")
async def cntb_status():
    is_connected = os.path.exists(CNTB_DIR)
    return {
        "cntb_path": CNTB_DIR,
        "is_connected": is_connected
    }
