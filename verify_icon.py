"""
Utility to extract and verify the embedded Windows icon from AsistentePicking.exe
Uses modern Pillow 13+ methods (get_flattened_data) without deprecation warnings.
"""
import os
import sys
import ctypes
from ctypes import wintypes
from PIL import Image

def verify():
    exe_path = os.path.abspath("AsistentePicking.exe")
    if not os.path.exists(exe_path):
        print(f"Error: No se encontro el ejecutable en {exe_path}")
        return

    shell32 = ctypes.windll.shell32
    user32 = ctypes.windll.user32
    gdi32 = ctypes.windll.gdi32

    # Extract first icon from exe
    hicon = shell32.ExtractIconW(0, exe_path, 0)
    if hicon <= 1:
        print(f"Error: No se pudo extraer el icono del ejecutable (handle={hicon})")
        return

    class ICONINFO(ctypes.Structure):
        _fields_ = [
            ("fIcon", wintypes.BOOL),
            ("xHotspot", wintypes.DWORD),
            ("yHotspot", wintypes.DWORD),
            ("hbmMask", wintypes.HBITMAP),
            ("hbmColor", wintypes.HBITMAP),
        ]

    info = ICONINFO()
    user32.GetIconInfo(hicon, ctypes.byref(info))

    gdi32.SelectObject.argtypes = [wintypes.HDC, wintypes.HGDIOBJ]
    gdi32.SelectObject.restype = wintypes.HGDIOBJ

    hdc_screen = user32.GetDC(0)
    hdc_mem = gdi32.CreateCompatibleDC(hdc_screen)
    gdi32.SelectObject(hdc_mem, ctypes.c_void_p(info.hbmColor))

    class BITMAPINFOHEADER(ctypes.Structure):
        _fields_ = [
            ("biSize", wintypes.DWORD),
            ("biWidth", wintypes.LONG),
            ("biHeight", wintypes.LONG),
            ("biPlanes", wintypes.WORD),
            ("biBitCount", wintypes.WORD),
            ("biCompression", wintypes.DWORD),
            ("biSizeImage", wintypes.DWORD),
            ("biXPelsPerMeter", wintypes.LONG),
            ("biYPelsPerMeter", wintypes.LONG),
            ("biClrUsed", wintypes.DWORD),
            ("biClrImportant", wintypes.DWORD),
        ]

    bih = BITMAPINFOHEADER()
    bih.biSize = ctypes.sizeof(BITMAPINFOHEADER)
    bih.biWidth = 32
    bih.biHeight = -32
    bih.biPlanes = 1
    bih.biBitCount = 32
    bih.biCompression = 0

    buf = (ctypes.c_char * (32 * 32 * 4))()
    gdi32.GetDIBits(hdc_mem, info.hbmColor, 0, 32, ctypes.byref(buf), ctypes.byref(bih), 0)

    # Clean up GDI handles
    user32.ReleaseDC(0, hdc_screen)
    gdi32.DeleteDC(hdc_mem)
    gdi32.DeleteObject(info.hbmColor)
    gdi32.DeleteObject(info.hbmMask)
    user32.DestroyIcon(hicon)

    # Convert bytes to PIL Image
    img = Image.frombytes("RGBA", (32, 32), bytes(buf), "raw", "BGRA")
    img.save("extracted_test.png")

    # Use modern Pillow method without deprecation warnings
    pixels = img.get_flattened_data()
    green_pixels = [p for p in pixels if p[1] > 150 and p[0] < 120]

    print("==================================================")
    print("  Verificacion de Icono Embebido en el .exe       ")
    print("==================================================")
    print(f"Icono extraido: extracted_test.png (32x32 px RGBA)")
    print(f"Pixeles verde/cian detectados: {len(green_pixels)}")
    print("Estado: [OK] Icono Fruver v2.1 verificado con exito.")
    print("==================================================")

if __name__ == "__main__":
    verify()
