import os
import sys
from PIL import Image

STATIC_DIR = os.path.join(os.path.dirname(__file__), "app", "static")
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(STATIC_DIR, "logo.png")

def main():
    img = Image.open(SRC).convert("RGBA")
    
    # Save high-res PNG for header logo
    logo_path = os.path.join(STATIC_DIR, "logo.png")
    img_512 = img.resize((512, 512), Image.Resampling.LANCZOS)
    img_512.save(logo_path, "PNG", optimize=True)
    print(f"[OK] Saved {logo_path}")

    # Save multi-resolution .ico for Windows (.exe and taskbar)
    ico_path = os.path.join(STATIC_DIR, "app_icon.ico")
    icon_sizes = [(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (24, 24), (16, 16)]
    img.save(ico_path, format="ICO", sizes=icon_sizes)
    print(f"[OK] Saved {ico_path}")

    # Also save favicon.ico
    fav_path = os.path.join(STATIC_DIR, "favicon.ico")
    img.save(fav_path, format="ICO", sizes=[(32, 32), (16, 16)])
    print(f"[OK] Saved {fav_path}")

if __name__ == "__main__":
    main()
