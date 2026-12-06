"""
Desktop Entrypoint for Asistente de Picking Fruver
Embeds FastAPI / Uvicorn server and launches a native desktop window via pywebview (WebView2).
"""
import os
import sys
import time
import socket
import threading
import urllib.request
import webbrowser
from pathlib import Path
import webview
try:
    from version import __version__, APP_NAME, APP_TITLE
except ImportError:
    __version__ = "2.1.1"
    APP_NAME = "Asistente de Picking Fruver"
    APP_TITLE = f"{APP_NAME} v{__version__} - Gestión de Despacho"
# Optimize WebView2 engine: strip out telemetry and background bloat,
# while preserving natural hardware GPU acceleration and automatic idle throttling.
WEBVIEW2_FLAGS = (
    "--disable-features=msSmartScreenProtection,Translate,OptimizationHints,MediaRouter,DialMediaRouteProvider "
    "--disable-background-networking "
    "--disable-component-update "
    "--disable-sync "
    "--disable-domain-reliability "
    "--disable-client-side-phishing-detection "
    "--no-first-run "
    "--no-default-browser-check "
    "--disable-breakpad"
)
os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = WEBVIEW2_FLAGS

def find_free_port(preferred_port=8000):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("127.0.0.1", preferred_port)) != 0:
            return preferred_port
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]

def wait_for_server(url, timeout=12):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=0.5) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            pass
        time.sleep(0.15)
    return False

def start_server(port):
    import uvicorn
    from app.main import app

    config = uvicorn.Config(
        app,
        host="127.0.0.1",
        port=port,
        log_level="warning",
        access_log=False
    )
    server = uvicorn.Server(config)
    server.run()


def boot_backend(window, port):
    """Starts FastAPI/Uvicorn in background and transitions splash to the main app."""
    server_url = f"http://127.0.0.1:{port}"
    server_thread = threading.Thread(target=start_server, args=(port,), daemon=True)
    server_thread.start()

    if wait_for_server(server_url, timeout=20):
        window.load_url(server_url)
    else:
        try:
            window.evaluate_js("showError('Error: No se pudo iniciar el servidor local.');")
        except Exception:
            pass
        print("Error: No se pudo iniciar el servidor local en", server_url)

def main():
    # Set explicit AppUserModelID on Windows for taskbar icon isolation
    if sys.platform == "win32":
        try:
            import ctypes
            app_id = f"fruver.asistentepicking.v{__version__.replace('.', '')}"
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(app_id)
        except Exception:
            pass

    port = find_free_port(8000)
    server_url = f"http://127.0.0.1:{port}"

    # Resolve static assets (icon + splash screen)
    if getattr(sys, "frozen", False):
        bundle_dir = getattr(sys, "_MEIPASS", os.path.dirname(sys.executable))
    else:
        bundle_dir = os.path.dirname(os.path.abspath(__file__))

    static_dir = os.path.join(bundle_dir, "app", "static")
    if not os.path.exists(static_dir):
        static_dir = os.path.join(bundle_dir, "static")

    icon_path = os.path.join(static_dir, "app_icon.ico")
    icon_arg = icon_path if os.path.exists(icon_path) else None

    splash_path = os.path.join(static_dir, "splash.html")
    initial_url = Path(splash_path).as_uri() if os.path.exists(splash_path) else server_url

    # Setup persistent cache directory so WebView2 doesn't recreate profiles on each launch
    local_app_data = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
    storage_dir = os.path.join(local_app_data, "AsistentePicking", "webview_cache")
    try:
        os.makedirs(storage_dir, exist_ok=True)
    except Exception:
        storage_dir = None

    try:
        # Create native desktop window immediately showing dark background + splash screen
        window = webview.create_window(
            title=APP_TITLE,
            url=initial_url,
            width=1440,
            height=860,
            min_size=(1024, 700),
            background_color="#0a0e17",
            text_select=True,
            zoomable=True
        )
        # Start native window loop; boot_backend starts FastAPI/Uvicorn in parallel
        webview.start(
            func=boot_backend,
            args=(window, port),
            icon=icon_arg,
            private_mode=False,
            storage_path=storage_dir
        )
    except Exception as e:
        print(f"[Aviso] No se pudo abrir la ventana WebView ({e}). Abriendo en navegador predeterminado...")
        server_thread = threading.Thread(target=start_server, args=(port,), daemon=True)
        server_thread.start()
        if wait_for_server(server_url, timeout=20):
            webbrowser.open(server_url)
        # Keep process alive
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            pass

if __name__ == "__main__":
    main()
