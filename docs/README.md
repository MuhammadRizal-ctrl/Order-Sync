# Order Sync documentation

The official handover document is:

`docs/ORDER_SYNC_PRODUCT_HANDBOOK.pdf`

It is a 16:9 presentation generated from `docs/source/generate_handbook.py`. Do not treat this README as a substitute for that PDF.

## Source files

- `docs/source/generate_handbook.py` — slide layout and verified content
- `docs/source/capture_screenshots.mjs` — Playwright capture at 1440 × 900
- `docs/source/annotate_screenshots.py` — numbered markers on selected screenshots
- `docs/assets/screenshots/` — genuine application screenshots
- `docs/assets/brand/` — Naturanest wordmark observed on https://naturanest.id/
- `docs/assets/fonts/` — Manrope, Source Sans 3, and IBM Plex Mono, embedded by the generator

## Regenerate the PDF

Requirements:

- Python 3 with `reportlab`, `Pillow`, and `PyMuPDF`
- Font files in `docs/assets/fonts/`; the generator embeds them and does not load fonts at runtime
- The Order Sync UI running at http://localhost:8080 if screenshots need to be recaptured
- Node.js, only when recapturing screenshots

```bash
# Optional: recapture screenshots from the running app
cd docs/source
npm install
npx playwright install chromium
node capture_screenshots.mjs
python3 annotate_screenshots.py

# Rebuild the handbook
python3 docs/source/generate_handbook.py
```

Run the Python generator from the repository root, or use the path above from any working directory. The script writes `docs/ORDER_SYNC_PRODUCT_HANDBOOK.pdf`.

## Preview rendered pages

```bash
python3 - <<'PY'
from pathlib import Path
import fitz

pdf = Path("docs/ORDER_SYNC_PRODUCT_HANDBOOK.pdf")
out = Path("docs/preview")
out.mkdir(exist_ok=True)
doc = fitz.open(pdf)
for index, page in enumerate(doc, start=1):
    pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
    pix.save(out / f"slide-{index:02d}.png")
print(f"{len(doc)} pages written to {out}")
PY
```

`docs/preview/` is a local inspection folder and is not part of the official deliverable.

## Notes

- Handbook figures come from the seeded test dataset after sync and webhook replay. Re-seeding can change the numbers.
- Demo passwords stay in the root `README.md` and are omitted from the PDF.
- Company colors and the wordmark were taken from the public Naturanest site. No official brand guideline was found.
