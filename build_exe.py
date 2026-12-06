"""
Build Script for Asistente Picking Fruver .exe
Uses PyInstaller to generate a single-file portable Windows executable.
Reads and increments version from centralized version.py (SemVer).
"""
import os
import sys
import subprocess
import shutil

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def update_version_file(new_info):
    version_file = os.path.join(BASE_DIR, "version.py")
    major, minor, patch = new_info
    content = f'''"""
Single Source of Truth for Asistente de Picking Fruver versioning.
Follows Semantic Versioning (SemVer 2.0.0): MAJOR.MINOR.PATCH
"""

VERSION_INFO = ({major}, {minor}, {patch})
__version__ = ".".join(map(str, VERSION_INFO))
APP_NAME = "Asistente de Picking Fruver"
APP_TITLE = f"{{APP_NAME}} v{{__version__}} - Gestión de Despacho"

def bump_version(part="patch"):
    major, minor, patch = VERSION_INFO
    if part == "major":
        return (major + 1, 0, 0)
    elif part == "minor":
        return (major, minor + 1, 0)
    elif part == "patch":
        return (major, minor, patch + 1)
    else:
        raise ValueError(f"Tipo de incremento desconocido: {{part}}")

if __name__ == "__main__":
    print(f"{{APP_NAME}} v{{__version__}}")
'''
    with open(version_file, "w", encoding="utf-8") as f:
        f.write(content)

def prune_old_releases(release_dir, max_keep=5):
    """
    Conserva únicamente las últimas `max_keep` versiones compiladas
    con nombre AsistentePicking_v*.exe en la carpeta release.
    """
    if not os.path.exists(release_dir):
        return

    versioned_files = [
        os.path.join(release_dir, f)
        for f in os.listdir(release_dir)
        if f.lower().startswith("asistentepicking_v") and f.lower().endswith(".exe")
    ]

    # Ordenar por fecha de modificación descendente (el más reciente primero)
    versioned_files.sort(key=lambda p: os.path.getmtime(p), reverse=True)

    if len(versioned_files) > max_keep:
        to_delete = versioned_files[max_keep:]
        for old_file in to_delete:
            try:
                os.remove(old_file)
                print(f"[Rotación] Eliminada versión anterior: {os.path.basename(old_file)}")
            except OSError as err:
                print(f"[Aviso] No se pudo eliminar versión antigua {old_file}: {err}")

def get_current_git_branch():
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "--abbrev-ref", "HEAD"],
            cwd=BASE_DIR,
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        return out
    except Exception:
        return "main"


def build():
    # Handle optional --bump argument (patch, minor, major)
    bump_type = None
    if "--bump" in sys.argv:
        idx = sys.argv.index("--bump")
        if idx + 1 < len(sys.argv) and sys.argv[idx + 1] in ["patch", "minor", "major"]:
            bump_type = sys.argv[idx + 1]
        else:
            bump_type = "patch"

    from version import __version__, VERSION_INFO, bump_version, APP_NAME

    if bump_type:
        new_info = bump_version(bump_type)
        update_version_file(new_info)
        # re-import updated version
        import importlib
        import version
        importlib.reload(version)
        __version__ = version.__version__
        print(f"[Version Bump] Incrementada version ({bump_type}): v{__version__}")

    print("==================================================")
    print(f"  Iniciando compilacion de {APP_NAME} v{__version__}  ")
    print("==================================================")

    static_src = os.path.join(BASE_DIR, "app", "static")
    if not os.path.exists(static_src):
        print(f"Error: No se encontro el directorio estatico en {static_src}")
        sys.exit(1)

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "AsistentePicking.spec"
    ]

    print("\nEjecutando comando de PyInstaller:")
    print(" ".join(cmd))
    print("\nEsto puede tomar 1 o 2 minutos mientras analiza y empaqueta las dependencias...\n")

    res = subprocess.run(cmd, cwd=BASE_DIR)
    if res.returncode == 0:
        dist_exe = os.path.join(BASE_DIR, "dist", "AsistentePicking.exe")
        if not os.path.exists(dist_exe):
            print("\nAdvertencia: El proceso finalizo pero no se encontro el archivo en dist/.")
            return

        branch = get_current_git_branch()
        force_staging = "--staging" in sys.argv
        force_release = "--release" in sys.argv
        is_staging = force_staging or (not force_release and branch not in ("main", "master"))

        if is_staging:
            staging_dir = os.path.join(BASE_DIR, "staging")
            os.makedirs(staging_dir, exist_ok=True)
            safe_branch = branch.replace("/", "-").replace("\\", "-")
            staged_exe = os.path.join(staging_dir, f"AsistentePicking_{safe_branch}.exe")
            latest_staging_exe = os.path.join(staging_dir, "AsistentePicking_staging.exe")
            try:
                shutil.copy2(dist_exe, staged_exe)
                shutil.copy2(dist_exe, latest_staging_exe)
            except PermissionError as err:
                print(f"\n[AVISO] No se pudo sobrescribir en staging/ porque un ejecutable está en ejecución: {err}")
                print(f"El nuevo ejecutable está listo en: {dist_exe}\n")
                return

            size_mb = os.path.getsize(staged_exe) / (1024 * 1024)
            print("\n==================================================")
            print(f"  COMPILACION STAGING ({branch}) COMPLETADA! ")
            print("==================================================")
            print(f"Ejecutable de rama  : {staged_exe}")
            print(f"Ejecutable staging  : {latest_staging_exe}")
            print(f"Tamano final: {size_mb:.2f} MB\n")
            return

        release_dir = os.path.join(BASE_DIR, "release")
        os.makedirs(release_dir, exist_ok=True)
        versioned_exe = os.path.join(release_dir, f"AsistentePicking_v{__version__}.exe")
        latest_exe = os.path.join(release_dir, "AsistentePicking.exe")

        try:
            shutil.copy2(dist_exe, versioned_exe)
            shutil.copy2(dist_exe, latest_exe)
        except PermissionError as err:
            print(f"\n[AVISO] No se pudo sobrescribir en release/ porque un ejecutable está en ejecución: {err}")
            print(f"El nuevo ejecutable está listo en: {dist_exe}")
            print("Cierra AsistentePicking y vuelve a compilar o copia el archivo manualmente.\n")
            return

        prune_old_releases(release_dir, max_keep=5)

        size_mb = os.path.getsize(versioned_exe) / (1024 * 1024)
        print("\n==================================================")
        print(f"  COMPILACION v{__version__} COMPLETADA CON EXITO! ")
        print("==================================================")
        print(f"Ejecutable versionado: {versioned_exe}")
        print(f"Ejecutable directo   : {latest_exe}")
        print(f"Tamano final: {size_mb:.2f} MB\n")
    else:
        print(f"\nError: PyInstaller fallo con codigo {res.returncode}")
        sys.exit(res.returncode)

if __name__ == "__main__":
    build()
