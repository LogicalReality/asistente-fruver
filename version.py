"""
Single Source of Truth for Asistente de Picking Fruver versioning.
Follows Semantic Versioning (SemVer 2.0.0): MAJOR.MINOR.PATCH
"""

VERSION_INFO = (2, 4, 0)
__version__ = ".".join(map(str, VERSION_INFO))
APP_NAME = "Asistente de Picking Fruver"
APP_TITLE = f"{APP_NAME} v{__version__} - Gestión de Despacho"

def bump_version(part="patch"):
    major, minor, patch = VERSION_INFO
    if part == "major":
        return (major + 1, 0, 0)
    elif part == "minor":
        return (major, minor + 1, 0)
    elif part == "patch":
        return (major, minor, patch + 1)
    else:
        raise ValueError(f"Tipo de incremento desconocido: {part}")

if __name__ == "__main__":
    print(f"{APP_NAME} v{__version__}")
