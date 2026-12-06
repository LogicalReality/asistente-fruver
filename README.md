# Asistente de Picking Fruver - Gestión de Despacho

> **Aplicación de escritorio y web para la captura, pesaje, validación y exportación masiva de entregas de Frutas, Verduras y Hortalizas (Fruver) integrada con sistemas ERP.**

---

## Inicio Rápido (Quick Path)

### Opción 1: Modo Escritorio (.exe) — Recomendado para operadores
1. Haz doble clic sobre **`release/AsistentePicking.exe`** (o en la versión compilada deseada dentro de la carpeta `release/`).
2. Se abrirá directamente la ventana nativa de escritorio con el logotipo oficial.
3. Arrastra una o varias plantillas Excel (`.xlsx`, `.xls`) o CSV (`.csv`) a la pantalla inicial.

### Opción 2: Modo Servidor Web Local
1. Ejecuta el archivo `iniciar_asistente.bat`.
2. Se iniciará el servidor local y se abrirá automáticamente tu navegador web predeterminado en `http://127.0.0.1:8000`.

---

## Flujo de Trabajo en Bodega

```mermaid
graph LR
    A["1. Arrastrar Plantilla Excel / CSV"] --> B["2. Seleccionar Estación de Pesaje"]
    B --> C["3. Digitar Pesos (Enter / Teclado)"]
    C --> D["4. Validar Casillas en Cero / Atención"]
    D --> E["5. Enviar a Carpeta ERP"]
    E --> F["6. Importar en ERP (Ctrl + V)"]
```

1. **Carga de Rutas:** Arrastra la plantilla de entrega emitida por el sistema. Si tienes múltiples rutas para el mismo día, suéltalas juntas o agrégalas progresivamente con el botón **`+ Rutas`**; cada una se organiza en su propia pestaña independiente.
2. **Estación de Pesaje:** Selecciona la estación según el puesto de trabajo en bodega:
   * **`🌿 Aliños / Hortalizas / Tubérculos`**: Filtra cebollas, ajos, papas, etc.
   * **`🍎 Frutas`**: Filtra frutas del menú escolar.
   * **`🥕 Verduras`**: Filtra hortalizas de hoja y verduras frescas.
   * **`📋 Todo`**: Muestra el catálogo completo de rubros de la ruta.
3. **Digitación Ágil:** Ingresa las cantidades en kilogramos o unidades. Usa la tecla <kbd>Enter</kbd> o <kbd>↓</kbd> para avanzar automáticamente al siguiente colegio sin usar el mouse.
4. **Verificación de Inconsistencias:** Si un colegio requiere atención (ej. rubros faltantes o casillas en cero), aparecerá una insignia ámbar (`⚠️`). Puedes activar el filtro **Solo Atención** para revisar únicamente las escuelas pendientes antes del despacho.
5. **Vista Matriz:** Presiona el botón **`📊 Matriz`** para alternar a la cuadrícula general de doble entrada (Escuelas vs. Rubros) y validar los totales consolidados de la carga.
6. **Despacho al ERP:**
   * Presiona **`Enviar a ERP`**: El sistema valida la ruta, genera el archivo CSV con la codificación y separadores exactos requeridos, lo deposita en la carpeta destino configurada (`ERP_EXPORT_DIR`, por defecto `erp_export/`) y copia su nombre al portapapeles.
   * En el ERP, simplemente presiona <kbd>Ctrl</kbd> + <kbd>V</kbd> en el campo de importación masiva.
   * Si prefieres descarga directa, puedes usar **`Exportar CSV`** para guardarlo localmente en la carpeta `output/`.

---

## Atajos de Teclado

Diseñados para permitir una operación 100% fluida desde el teclado numérico de pesaje:

| Tecla | Acción |
| :--- | :--- |
| <kbd>Enter</kbd> o <kbd>↓</kbd> | Guarda la celda actual y baja al siguiente producto. Al llegar al final de la estación, **avanza automáticamente a la siguiente escuela**. |
| <kbd>↑</kbd> | Sube al producto anterior dentro de la estación activa. |
| <kbd>←</kbd> / <kbd>→</kbd> | Se desplaza entre columnas de colegios en la vista **Matriz**. |
| <kbd>Ctrl</kbd> + <kbd>→</kbd> / <kbd>Ctrl</kbd> + <kbd>←</kbd> | Salta inmediatamente a la siguiente escuela / escuela anterior de la ruta. |
| <kbd>Ctrl</kbd> + <kbd>M</kbd> | Alterna rápidamente entre la vista **🏢 Por Escuela** y la vista **📊 Matriz**. |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | Guarda inmediatamente un **Borrador Local** del avance actual. |
| <kbd>Tab</kbd> / <kbd>Shift</kbd> + <kbd>Tab</kbd> | Navegación secuencial entre casillas y controles de interfaz. |
| <kbd>F1</kbd> | Despliega la ventana con la lista completa de atajos de teclado. |
| <kbd>?</kbd> | Abre el manual de ayuda y guía del sistema. |
| <kbd>Esc</kbd> | Cierra inmediatamente cualquier ventana emergente o modal activo. |

---

## Funcionalidades Clave

* **Soporte Multi-Rutas Simultáneo:** Mantiene múltiples rutas activas en pestañas independientes (`Ruta 101`, `102`, `103`) sin mezclar colegios ni sobrescribir pesos.
* **Algoritmo de Validación y Control de Calidad:**
  * **Detección de Excesos Anómalos:** Alerta automáticamente sobrepesos no compensados y errores de digitación (ej. registrar 7.4 kg en vez de 1.4 kg) mediante una regla combinada ($> 40\%$ y $\ge 1.8\text{ kg}$, con tope de seguridad de $10\text{ kg}$) solo cuando la categoría no absorbe el excedente ($> 12\%$).
  * **Compensación Inteligente por Categoría:** Distingue excesos legítimos (como una patilla entera compensada con menos cambur) evitando falsas alarmas.
  * **Validación en Dos Niveles:**
    * *Bloqueo Duro (Hard Stop):* Impide exportar si hay casillas en blanco o ceros absolutos sin token.
    * *Advertencia Suave (Soft Warning):* Resume faltantes (rubros en `0,01`) y excesos atípicos en un panel de revisión previo al envío al ERP, permitiendo confirmar y exportar sin trabar la operación de despacho.
* **Borradores Locales y Respaldo:** El avance se resguarda automáticamente de forma periódica en la carpeta `drafts/`. Desde el botón **`📁 Borradores`** puedes reanudar cualquier trabajo anterior o limpiar borradores obsoletos con confirmación segura en dos pasos.
* **Limpieza y Re-pesaje:** Herramientas de borrado selectivo para vaciar únicamente una categoría específica (ej. solo vaciar Frutas), toda la escuela activa o reiniciar la ruta completa con confirmación por alcance.
* **Motor Optimizado:** El ejecutable incorpora supresión de telemetría de Edge, reutilización de perfil persistente en `%LOCALAPPDATA%` y recorte dinámico de memoria para operar con fluidez en computadoras de bodega.

---

## Estructura del Proyecto

```text
asistente-picking/
├── .env.example             # Plantilla de variables de entorno (demo/portafolio)
├── ARCHITECTURE.md          # Arquitectura técnica, flujo de datos y lógica de negocio
├── release/                 # Ejecutables compilados para Windows (mantiene las últimas 5 versiones)
├── desktop.py               # Entrada nativa: levanta FastAPI en segundo plano y WebView2
├── build_exe.py             # Script de compilación automática con PyInstaller y SemVer
├── version.py               # Fuente única de la verdad del versionado (SemVer 2.0.0)
├── iniciar_asistente.bat    # Lanzador alternativo para modo navegador
├── verify_icon.py           # Utilidad de verificación del icono embebido en el binario
├── app/
│   ├── main.py              # API FastAPI: procesamiento de Excel/CSV, borradores y carpeta ERP
│   ├── open_excel.ps1       # Script PowerShell auxiliar para apertura nativa de Excel
│   └── static/
│       ├── index.html       # Interfaz visual de usuario
│       ├── styles.css       # Sistema de diseño, temas y componentes visuales
│       ├── app.js           # Lógica interactiva, atajos de teclado y sincronización
│       ├── logo.png         # Logotipo oficial Fruver en alta definición
│       ├── app_icon.ico     # Icono multi-resolución para Windows (.exe y barra de tareas)
│       └── favicon.ico      # Favicon web
├── drafts/                  # Respaldos y borradores locales en formato JSON
├── output/                  # Archivos CSV generados listos para ERP
└── workbooks/               # Copias de trabajo en formato Excel
```

---

## Gestión de Versiones y Compilación

El proyecto sigue el estándar **Semantic Versioning 2.0.0** (`MAJOR.MINOR.PATCH`) centralizado en [`version.py`](version.py):

* **Backend (`/api/version`)**, **Ventana Nativa (`desktop.py`)** e **Interfaz Web (`index.html`)** leen automáticamente este archivo central.

### Compilar una nueva versión del `.exe`:

Para volver a generar el ejecutable tras realizar modificaciones en el código:

```powershell
# 1. Compilar manteniendo la versión actual:
.\.venv\Scripts\python build_exe.py

# 2. Incrementar versión de parche (ej. 2.1.1 -> 2.1.2) y compilar:
.\.venv\Scripts\python build_exe.py --bump patch

# 3. Incrementar versión menor / nueva función (ej. 2.1.1 -> 2.2.0) y compilar:
.\.venv\Scripts\python build_exe.py --bump minor
```

El script actualizará `version.py`, compilará el binario con PyInstaller y colocará automáticamente el archivo final en **`release/AsistentePicking_v{version}.exe`** y **`release/AsistentePicking.exe`** (manteniendo rotadas un máximo de las últimas 5 versiones).

---

## Configuración de Entorno (`.env` y Modo Demo)

La aplicación lee automáticamente un archivo `.env` ubicado en la raíz del proyecto (o junto al ejecutable `.exe` en `release/`), sin requerir dependencias externas.

### 1. Modo Demo / Portafolio (Por defecto)
* **No necesitas configurar nada ni crear `.env`:** Si no existe `.env`, el sistema usa automáticamente la carpeta local `erp_export/` como destino de exportación (`ERP_EXPORT_DIR=erp_export`).
* Esto permite clonar el repositorio, ejecutar o compilar el programa en cualquier PC y probar todo el flujo completo (incluyendo **"Enviar a ERP"**) sin depender de una red corporativa ni unidades compartidas.
* Si deseas partir de la plantilla incluida, puedes copiar `.env.example` a `.env`:
  ```powershell
  Copy-Item .env.example .env
  ```

### 2. Modo Producción / Bodega
* Crea un archivo `.env` (ignorado por Git) en la raíz del proyecto —o colócalo junto a `AsistentePicking.exe`— apuntando a tu ERP y carpeta compartida real:
  ```env
  ERP_NAME=Mi ERP
  ERP_EXPORT_DIR=X:\CarpetaERP
  APP_HOST=127.0.0.1
  APP_PORT=8000
  ```

| Variable | Valor por defecto (Demo) | Descripción |
| :--- | :--- | :--- |
| `ERP_NAME` | `ERP Demo` | Nombre del sistema ERP mostrado dinámicamente en la interfaz. |
| `ERP_EXPORT_DIR` | `erp_export` | Carpeta local o unidad de red donde se deposita el CSV al confirmar el envío al ERP. |
| `APP_HOST` | `127.0.0.1` | Dirección IP local del servidor FastAPI. |
| `APP_PORT` | `8000` | Puerto preferido del servidor local. |
