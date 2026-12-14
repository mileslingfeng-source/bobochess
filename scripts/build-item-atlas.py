import glob
import math
import os
from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(REPO_ROOT, "public", "images", "tft-items")
OUT_WEBP = os.path.join(REPO_ROOT, "src", "assets", "tft-items-atlas.webp")
OUT_TS = os.path.join(REPO_ROOT, "src", "ui", "tftItemAtlasMap.ts")


def main() -> None:
    os.makedirs(os.path.dirname(OUT_WEBP), exist_ok=True)
    files = sorted(os.path.basename(p) for p in glob.glob(os.path.join(SRC_DIR, "*.png")))
    cols = 10
    rows = math.ceil(len(files) / cols)
    cell = 80
    atlas = Image.new("RGBA", (cols * cell, rows * cell), (10, 20, 40, 255))

    entries = []
    for idx, fname in enumerate(files):
        col = idx % cols
        row = idx // cols
        im = Image.open(os.path.join(SRC_DIR, fname)).convert("RGBA")
        if im.size != (cell, cell):
            im = im.resize((cell, cell), getattr(Image, "Resampling", Image).LANCZOS)
        atlas.paste(im, (col * cell, row * cell))
        entries.append((fname, col, row))

    atlas.save(OUT_WEBP, "WEBP", quality=88, method=6)
    size_kb = os.path.getsize(OUT_WEBP) / 1024

    ts_lines = [
        "// Auto-generated single-request WebP Sprite Atlas map for all 76 official TFT item & consumable icons.",
        "// Bundled by Vite into /assets/tft-items-atlas-[hash].webp with immutable 1-year HTTP & SW caching!",
        f"export const TFT_ITEM_ATLAS_COLS = {cols};",
        f"export const TFT_ITEM_ATLAS_ROWS = {rows};",
        "export const TFT_ITEM_ATLAS_POS: Record<string, readonly [number, number]> = {",
    ]
    for fname, col, row in entries:
        ts_lines.append(f"  '{fname}': [{col}, {row}],")
    ts_lines.append("};")
    ts_lines.append("")
    with open(OUT_TS, "w", encoding="utf-8") as f:
        f.write("\n".join(ts_lines))

    print(f"Built atlas: {len(files)} icons, {cols}x{rows} ({cols * cell}x{rows * cell}px), size={size_kb:.1f} KB")


if __name__ == "__main__":
    main()
