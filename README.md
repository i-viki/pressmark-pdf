# Pressmark — Client-Side PDF Editor & Toolkit

**Live Demo:** [pressmark-pdf.vercel.app](https://pressmark-pdf.vercel.app/)

**Pressmark** is a full-fledged, privacy-first React + TypeScript PDF editor and document toolkit that runs **100% in the browser** — no server uploads, no file size tracking, and offline-capable WebAssembly + Worker processing.

Built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **pdf-lib**, **PDF.js (`pdfjs-dist`)**, **QPDF 12.4 WebAssembly (`@wasm-zoo/qpdf`)**, and **JSZip**.

---

## Key Capabilities

### Visual PDF Editor & Annotator
- **Text Boxes** — Add & edit inline text boxes (`Helvetica`, `Times Roman`, `Courier`) with customizable size, color, bold/italic styles, and optional opaque backdrop fill.
- **Drawing & Highlighting** — Smooth vector freehand Pen and translucent Highlighter strokes.
- **Shapes & Redaction** — Draw Rectangles, Ellipses, Lines, Arrows, and opaque **Whiteout** blocks.
- **Signatures** — Draw on a smooth canvas pad, type in cursive style, or upload PNG/JPG signatures and resize/place them anywhere.
- **Images & Stamps** — Insert PNG/JPG/WebP images and stamps (`APPROVED`, `CONFIDENTIAL`, `DRAFT`, `REVIEWED`, `PAID`).
- **Page Controls & History** — Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), zoom (`50%`–`220%`), rotate, duplicate, delete, or insert blank pages directly in the editor, and bake all edits cleanly into an exported PDF.

### Document & Page Tools
- **Merge PDFs** — Combine multiple PDFs in custom order, filter per-file page ranges (`1-3, 5`), and optionally insert blank separator pages.
- **Split & Extract** — Visual page grid selector + range parser (`1-3, 5, 8-`), chunk every *N* pages, or burst into individual PDFs exported as a `.zip`.
- **Rotate & Reorder** — Drag-and-drop thumbnail grid to reorder pages, rotate individual or all pages (`90°` CW/CCW), duplicate, reverse order, delete, or insert blank pages.
- **Compress & Optimize** — Lossless structural optimization (object streams) plus configurable DPI scale, JPEG quality, and grayscale archive presets with before/after size comparison.
- **PDF to Images** — Export selected or all pages to **PNG**, **JPEG**, or **WebP** (`1x`–`3x` scale) individually or bundled as a `.zip`.
- **Images to PDF** — Compile PNG, JPG, and WebP images into a multi-page PDF with selectable paper size (`A4`, `US Letter`, `Fit Image`), orientation, and margins.
- **Watermarks & Page Numbers** — Apply centered, diagonal, or `3×4` tiled text watermarks and dynamic page numbering (`Page X of Y`, etc.) in 6 positions.
- **Metadata, Form Flattening & Crop** — Inspect/edit PDF metadata, strip identifying info, flatten interactive AcroForm fields, and crop page margins visually.
- **Unlock / Lock PDF (Lock Remover)** — Powered by **QPDF 12.4.3 WebAssembly** in an isolated Web Worker:
  - Inspects encryption status (`Unlocked`, `Permission Lock`, or `Open Password Required`) and lists restricted permissions.
  - Losslessly strips owner permission locks (`--decrypt`) without re-rendering vectors/text, or decrypts password-protected PDFs with your password.
  - Includes a raster-rebuild fallback for malformed non-user-password PDFs and an **AES-256 Lock / Encrypt** mode.
- **Extract & Search Text** — Extract selectable text page-by-page, search across pages, copy, and export as `.txt`, `.md`, or `.json`.

---

## Tech Stack

| Layer | Libraries |
| --- | --- |
| UI & Styling | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| PDF Manipulation | `pdf-lib` |
| PDF Rendering & Text | `pdfjs-dist` (local Web Worker) |
| Lossless Decrypt / Encrypt | `@wasm-zoo/qpdf` (QPDF 12.4.3 WASM in Web Worker) |
| Packaging & Bundling | `jszip`, Vite 8, Vitest |

---

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run unit tests
npx vitest run

# Typecheck & build for production
npm run build
```

---

## Project Structure

```text
src/
├── App.tsx                         # Studio shell, navigation & active PDF state
├── types/pdf.ts                    # Shared TypeScript interfaces & tool IDs
├── lib/
│   ├── pdfEngine.ts                # pdf-lib manipulation, annotation baking & zip export
│   ├── pdfjs.ts                    # PDF.js worker setup, serialized canvas render & text extraction
│   ├── qpdfService.ts              # QPDF 12.4 WASM encryption inspection, decrypt & AES-256 lock
│   └── __tests__/pdfEngine.test.ts # Vitest unit test suite
└── components/
    ├── editor/PdfVisualEditor.tsx  # Interactive multi-page canvas editor
    ├── shared/                     # Dropzone, PdfPageCanvas, SignatureModal
    └── tools/                      # Merge, Split, Organize, Compress, Convert, Watermark, Metadata/Crop, Unlock, Extract Text
```

---

## Developer

**Jayavignesh**
- Website: [jayavignesh.dev](https://jayavignesh.dev)
- LinkedIn: [linkedin.com/in/jayavigneshj](https://www.linkedin.com/in/jayavigneshj/)
