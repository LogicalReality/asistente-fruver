# Arquitectura y Lógica de Negocio — Asistente de Picking Fruver

Aplicación de escritorio y web local construida con **Python (FastAPI + pywebview/WebView2)** y **JavaScript vanilla** para capturar, validar y exportar masivamente pesos de entregas Fruver hacia sistemas ERP, sin dependencias de Electron ni bundlers pesados.

```mermaid
flowchart LR
    U["Operador (WebView2 / Navegador)"] -->|"HTML / CSS / JS vanilla"| FE["Frontend SPA (app.js)"]
    FE -->|"REST JSON (/api/*)"| API["Backend FastAPI (app/main.py)"]
    API -->|"openpyxl / xlrd / csv"| IO["Excel (.xlsx/.xls) y CSV (latin-1 ;)"]
    API -->|"JSON + .xlsx"| FS["drafts/ y workbooks/"]
    API -->|"CSV final"| ERP["ERP_EXPORT_DIR (erp_export/ o red)"]
```

---

## 1. Stack y Capas del Sistema

| Capa | Archivo Principal | Responsabilidad |
| :--- | :--- | :--- |
| **Shell Nativo** | [`desktop.py`](desktop.py) | Abre la ventana WebView2 con fondo `#0a0e17` y [`splash.html`](app/static/splash.html), inicia Uvicorn en un hilo secundario y transiciona a `http://127.0.0.1:<puerto>`. |
| **Backend HTTP** | [`app/main.py`](app/main.py) | Carga `.env`, parsea Excel/CSV, gestiona borradores (`drafts/`), genera libros Excel (`workbooks/`), exporta CSV (`output/`) y copia al destino ERP. |
| **Frontend SPA** | [`app/static/app.js`](app/static/app.js) | Estado multi-ruta en memoria (`routes` `Map`), vistas *Por Escuela* y *Matriz*, filtrado por estación, cálculo de tolerancias/compensación y atajos de teclado. |
| **Estilos y UI** | [`app/static/index.html`](app/static/index.html), [`styles.css`](app/static/styles.css) | Interfaz oscura sin frameworks ni paso de compilación; CSS variables centralizadas. |
| **Empaquetado** | [`build_exe.py`](build_exe.py), [`AsistentePicking.spec`](AsistentePicking.spec) | Empaqueta en `.exe` único con PyInstaller, excluye librerías no usadas en runtime y separa salidas entre `release/` y `staging/`. |
| **Versionado** | [`version.py`](version.py) | Única fuente de verdad SemVer (`VERSION_INFO`, `__version__`), expuesta vía `/api/version` para sincronizar título, ventana y UI. |

---

## 2. Arranque, Carga Diferida y Modo Dual

1. **Modo Escritorio (`AsistentePicking.exe` / `python desktop.py`):**
   * `desktop.py` evita importar `FastAPI` y `Uvicorn` en el nivel superior.
   * Crea la ventana `pywebview` inmediatamente con `background_color="#0a0e17"` y carga [`app/static/splash.html`](app/static/splash.html) para evitar destellos blancos.
   * `boot_backend()` arranca Uvicorn en un hilo *daemon*; al recibir HTTP `200` en `http://127.0.0.1:<puerto>`, llama `window.load_url(server_url)`.
   * En [`app/main.py`](app/main.py), `openpyxl` y `xlrd` se importan de forma diferida (*lazy import*) únicamente dentro de las funciones que leen o escriben Excel.
2. **Modo Navegador (`iniciar_asistente.bat`):**
   * Levanta `uvicorn app.main:app` directamente con `AUTO_OPEN_BROWSER=1` y abre el navegador predeterminado.

---

## 3. Modelo de Datos y Parseo de Plantillas

### Estructura de la Plantilla de Entrada
En `/api/parse-template`, el backend convierte `.xlsx` (`openpyxl`), `.xls` (`xlrd`) o `.csv` (`;`, encoding `utf-8-sig` / `latin-1`) en una matriz 2D (`raw_matrix`).

* **Detección de Escuelas (pares de columnas):** A partir de la columna índice `4`, busca encabezados de escuelas en `col_idx`:
  * `order_col = col_idx - 1` (cantidad solicitada).
  * `pick_col = col_idx` (cantidad pesada/despachada).
* **Preservación exacta (`raw_matrix`):** El frontend conserva `raw_matrix` intacto por cada ruta en `routes` (`Map` indexado por `export_filename`). Al exportar, solo se sobreescriben las celdas `pick_col` y la columna total `46`, garantizando compatibilidad total con el formato esperado por el ERP.
* **Orden visual de pestañas:** `getSortedRoutes()` ordena las pestañas de rutas con `localeCompare(..., { numeric: true })` solo al renderizar el DOM, sin mutar el estado interno `routes`.

---

## 4. Lógica de Negocio (Estaciones, Tolerancias y Token `0,01`)

### Clasificación por Estación de Pesaje
Definida en `STATIONS` dentro de [`app/static/app.js`](app/static/app.js):

| Estación | Categorías (`item.subgroup`) |
| :--- | :--- |
| `1` | `ALIÑOS`, `HORTALIZAS`, `TUBERCULOS` |
| `2` | `FRUTAS` |
| `3` | `VERDURAS` |
| `all` | Todos los rubros Fruver (`item.is_fruver`) |

### Reglas de Validación, Compensación y Anomalías
1. **Token de Cero Nominal (`0,01`):** El ERP destino no admite `0` absoluto en una casilla despachada. Si un rubro falta, el usuario o el backend (`/api/export-csv`) convierte `0` $\rightarrow$ `0.01` (`0,01` en formato decimal con coma).
2. **Tolerancia de Balanza (`-0.05 kg`):** Diferencias `pickVal - orderVal >= -0.05` se consideran cumplidas.
3. **Compensación por Categoría:** Si un rubro tiene déficit (`diff < -0.05`) o exceso leve, pero el balance neto de toda su categoría en esa escuela cubre el pedido, se marca como **`Compensado`** o **`Sustituido`** en lugar de alerta roja.
4. **Detección de Exceso Anómalo (`ANOMALY_THRESHOLDS`):** Para detectar errores de digitación (ej. digitar `7.4` en lugar de `1.4`) sin frenar pesos naturales de piezas grandes (ej. patilla):
   * `ITEM_REL_EXCESS_PCT = 40.0%` y `ITEM_MIN_ABS_EXCESS_KG = 1.8 kg`, **o** `ITEM_MAX_ABS_CEILING_KG = 10.0 kg`.
   * Solo dispara alerta roja de exceso si además la categoría completa supera `CAT_NET_EXCESS_PCT = 12.0%` de sobrepeso neto.
5. **Control en Dos Niveles antes de Enviar:**
   * **Bloqueo Duro:** Impide enviar si existen casillas en blanco (`null`) o en `0` sin convertir a `0,01`.
   * **Advertencia Suave:** Resume faltantes (`0,01`) y excesos atípicos en un modal de revisión permitiendo confirmar el despacho.

---

## 5. Persistencia, Exportación y Configuración `.env`

* **Carga de `.env`:** `_load_dotenv()` en [`app/main.py`](app/main.py) lee `.env` desde `BASE_DIR` (raíz del repo en dev, o carpeta del `.exe` en compilado) sin dependencias externas.
  * **Modo Demo (por defecto):** Sin `.env`, `ERP_NAME="ERP Demo"` y `ERP_EXPORT_DIR="erp_export"`.
  * **Modo Bodega:** `.env` define `ERP_NAME` y `ERP_EXPORT_DIR` (ej. unidad de red).
* **Carpetas de Runtime (ignoradas por Git):**
  * `drafts/`: Respaldos automáticos en `.json` (`<export_filename>.json`). `/api/list-drafts` escanea esta carpeta en tiempo real.
  * `workbooks/`: Copias `.xlsx` sincronizadas al guardar borrador o abrir en Excel (`open_excel.ps1`).
  * `output/`: Archivos `.csv` finales codificados en `latin-1` con delimitador `;` y decimales con coma.

---

## 6. Empaquetado y Flujo de Ramas

* **Exclusiones en [`AsistentePicking.spec`](AsistentePicking.spec):** Excluye `PIL`/`Pillow`, `setuptools`, `pkg_resources`, `pypdf`, `tkinter`, `unittest`, `pydoc` y `websockets` (~30% menos tamaño en el `.exe` único).
* **Enrutamiento de salida en [`build_exe.py`](build_exe.py):**
  * Rama `main` / `master` (o `--release`): Compila en `release/` manteniendo las últimas **5 versiones** (`prune_old_releases`).
  * Cualquier otra rama (o `--staging`): Compila en `staging/` para pruebas aisladas sin tocar `release/`.

---

## 7. Mapa Rápido de Endpoints (`app/main.py`)

| Método y Ruta | Función |
| :--- | :--- |
| `GET /api/version` | Retorna `version`, `app_name`, `erp_name` y `app_title`. |
| `POST /api/parse-template` | Parsea `.xlsx`/`.xls`/`.csv` y devuelve `schools`, `items` y `raw_matrix`. |
| `POST /api/save-draft` | Guarda `.json` en `drafts/` y actualiza `.xlsx` en `workbooks/`. |
| `GET /api/list-drafts` | Lista los borradores `.json` disponibles ordenados por fecha. |
| `GET /api/load-draft/{draft_id}` | Carga un borrador `.json` guardado. |
| `DELETE /api/delete-draft/{draft_id}` | Elimina un borrador específico. |
| `POST /api/open-excel` | Genera `.xlsx` y lo abre en Excel con `open_excel.ps1`. |
| `POST /api/export-csv` | Reconstruye `raw_matrix` (convirtiendo `0` $\rightarrow$ `0,01`) y guarda `.csv` en `output/`. |
| `GET /api/cntb-status` | Verifica accesibilidad de `ERP_EXPORT_DIR`. |
| `POST /api/send-to-cntb` | Copia el `.csv` de `output/` hacia `ERP_EXPORT_DIR`. |
