import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Combine,
  Cpu,
  ExternalLink,
  FileImage,
  FileText,
  FileUp,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Minimize2,
  PenTool,
  RotateCw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Stamp,
  Unlock,
} from 'lucide-react';
import type { LoadedPdf, ToolId } from '../../types/pdf';

interface LandingPageProps {
  activePdf: LoadedPdf | null;
  onEnterStudio: (toolId?: ToolId) => void;
  onUploadAndEnter: (files: File[], toolId?: ToolId) => void;
  onLoadSampleAndEnter: () => void;
}

interface ToolShowcaseItem {
  id: ToolId;
  category: string;
  title: string;
  description: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOL_SHOWCASE: ToolShowcaseItem[] = [
  {
    id: 'editor',
    category: 'Visual Studio',
    title: 'Visual PDF Editor',
    description:
      'Add inline text boxes, freehand pen, highlighter, shapes, whiteout redaction, stamps, images, and drawn/typed signatures.',
    badge: 'Flagship',
    icon: PenTool,
  },
  {
    id: 'unlock',
    category: 'Security & QPDF',
    title: 'Unlock / Lock PDF',
    description:
      'Losslessly strip owner permission locks (print/copy/edit blocks), decrypt password PDFs, or encrypt with AES-256 via QPDF 12.4 WASM.',
    badge: 'WASM',
    icon: Unlock,
  },
  {
    id: 'merge',
    category: 'Pages & Files',
    title: 'Merge PDFs',
    description:
      'Combine multiple PDFs in custom order, pick specific page ranges per file, and insert optional blank separator pages.',
    icon: Combine,
  },
  {
    id: 'split',
    category: 'Pages & Files',
    title: 'Split & Extract',
    description:
      'Click thumbnails or enter page ranges, chunk every N pages, or burst an entire PDF into individual files bundled as a ZIP.',
    icon: Scissors,
  },
  {
    id: 'organize',
    category: 'Pages & Files',
    title: 'Rotate & Reorder',
    description:
      'Drag-and-drop page cards, rotate individual or all pages 90°/180°, duplicate, reverse order, delete, or add blank pages.',
    icon: RotateCw,
  },
  {
    id: 'compress',
    category: 'Optimize',
    title: 'Compress & Optimize',
    description:
      'Shrink oversized PDFs with lossless object-stream optimization or tunable DPI scale, JPEG quality, and grayscale archival presets.',
    icon: Minimize2,
  },
  {
    id: 'pdf-to-img',
    category: 'Convert',
    title: 'PDF to Images',
    description:
      'Render pages to crisp PNG, JPEG, or WebP at up to 3x resolution (216 DPI) and download individually or as a ZIP archive.',
    icon: ImageIcon,
  },
  {
    id: 'img-to-pdf',
    category: 'Convert',
    title: 'Images to PDF',
    description:
      'Compile PNG, JPG, and WebP scans into a clean multi-page PDF with A4, US Letter, or fit-to-image sizing and custom margins.',
    icon: FileImage,
  },
  {
    id: 'watermark',
    category: 'Stamp & Print',
    title: 'Watermarks & Page #',
    description:
      'Apply centered, diagonal, or 3×4 tiled watermarks and dynamic page numbering (Page X of Y) in six header/footer positions.',
    icon: Stamp,
  },
  {
    id: 'protect-meta',
    category: 'Privacy & Layout',
    title: 'Metadata, Flatten & Crop',
    description:
      'Inspect or strip identifying Author/Producer metadata, flatten AcroForm fields, and trim page margins visually.',
    icon: ShieldCheck,
  },
  {
    id: 'extract-text',
    category: 'Inspect',
    title: 'Extract & Search Text',
    description:
      'Extract selectable text page-by-page, search across the entire document, copy snippets, or export as .TXT, .MD, or .JSON.',
    icon: FileText,
  },
];

const FAQS = [
  {
    q: 'Are my PDFs ever uploaded to a server?',
    a: 'Never. Every operation — rendering, merging, compression, OCR-free text extraction, and QPDF decryption — executes locally inside your browser using JavaScript and WebAssembly Workers.',
  },
  {
    q: 'How does Unlock PDF work without losing quality?',
    a: 'Pressmark runs upstream QPDF 12.4.3 compiled to WebAssembly. Removing owner permission restrictions or decrypting with a known open password preserves all vectors, fonts, and selectable text losslessly.',
  },
  {
    q: 'Are there file size limits, watermarks, or sign-up gates?',
    a: 'No accounts, no paywalls, no artificial page caps, and zero Pressmark watermarks added to your exported documents.',
  },
  {
    q: 'Does it work offline once loaded?',
    a: 'Yes. PDF.js and QPDF WASM assets are bundled directly with the app so all core tools operate without needing external API calls.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  activePdf,
  onEnterStudio,
  onUploadAndEnter,
  onLoadSampleAndEnter,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const list = Array.from(e.dataTransfer.files);
    if (list.length > 0) {
      onUploadAndEnter(list, 'editor');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          if (list.length > 0) onUploadAndEnter(list, 'editor');
          e.target.value = '';
        }}
      />

      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 ring-1 ring-zinc-800">
              <svg viewBox="0 0 64 64" fill="none" className="h-6 w-6">
                <path
                  d="M16 12C16 10.8954 16.8954 10 18 10H38L48 20V52C48 53.1046 47.1046 54 46 54H18C16.8954 54 16 53.1046 16 52V12Z"
                  fill="#FAFAFA"
                />
                <path
                  d="M38 10L48 20H40C38.8954 20 38 19.1046 38 18V10Z"
                  fill="#D4D4D8"
                />
                <rect x="22" y="27" width="15" height="4.5" rx="1.5" fill="#EA580C" />
                <rect x="22" y="35" width="20" height="3" rx="1.5" fill="#27272A" />
                <rect x="22" y="41" width="13" height="3" rx="1.5" fill="#71717A" />
              </svg>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-base font-bold tracking-tight text-zinc-100">Pressmark</span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400 ring-1 ring-emerald-500/20">
                <Lock className="h-3 w-3" /> Client-Side
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-400">
            <a href="#tools" className="transition hover:text-zinc-100">
              All Tools
            </a>
            <a href="#architecture" className="transition hover:text-zinc-100">
              Privacy &amp; Engine
            </a>
            <a href="#faq" className="transition hover:text-zinc-100">
              FAQ
            </a>
            <a
              href="https://github.com/i-viki/pressmark-pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition hover:text-zinc-100"
            >
              GitHub <ExternalLink className="h-3 w-3" />
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onLoadSampleAndEnter}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 ring-1 ring-zinc-800 transition hover:bg-zinc-800"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Try Sample PDF
            </button>
            <button
              onClick={() => onEnterStudio('editor')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-500"
            >
              <span>{activePdf ? 'Resume Studio' : 'Open Studio'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-zinc-800/80">
        {/* Subtle technical grid background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(113,113,122,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(113,113,122,0.22) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-1/4 h-80 w-80 rounded-full bg-orange-600/15 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-24">
          {/* Left Copy & Instant Dropzone */}
          <div className="space-y-7 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3.5 py-1.5 text-xs text-zinc-300">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
              <span>QPDF 12.4.3 WASM + PDF.js · Zero Uploads · Open Source</span>
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
                Edit, unlock, merge, and compress PDFs —{' '}
                <span className="text-orange-500">100% in your browser.</span>
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
                Pressmark is a private, desktop-grade PDF workbench. Annotate pages, place signatures, strip permission locks losslessly, convert to high-DPI images, and export cleanly with zero server round-trips.
              </p>
            </div>

            {/* Interactive Dropzone CTA */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed p-5 transition ${
                dragging
                  ? 'border-orange-500 bg-orange-500/10'
                  : 'border-zinc-800 bg-zinc-900/75 hover:border-zinc-700'
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-zinc-100">
                    Drop a PDF file here to start editing immediately
                  </p>
                  <p className="text-xs text-zinc-400">
                    Processed locally in memory &amp; WebAssembly Workers. Nothing leaves your device.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-500"
                  >
                    <FileUp className="h-4 w-4" />
                    Choose PDF
                  </button>
                  <button
                    type="button"
                    onClick={onLoadSampleAndEnter}
                    className="inline-flex items-center gap-2 rounded-xl bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-100 ring-1 ring-zinc-700 transition hover:bg-zinc-700"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    Try Sample
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" /> No sign-up or watermarks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" /> Lossless QPDF AES-256 unlock
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" /> 11 integrated PDF tools
              </span>
            </div>
          </div>

          {/* Right Swiss Studio Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4 shadow-2xl">
              {/* Mock window header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                  <span className="ml-2 font-mono text-[11px] text-zinc-400">
                    quarterly-brief.pdf · 3 pages
                  </span>
                </div>
                <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
                  LOCAL WORKER
                </span>
              </div>

              {/* Mock paper sheet + floating telemetry */}
              <div className="mt-4 grid gap-3">
                <div className="relative overflow-hidden rounded-xl border border-zinc-700/80 bg-zinc-100 p-5 text-zinc-900 shadow-inner">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-orange-600 px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider text-white">
                      PAGE 01 · PRESSMARK
                    </span>
                    <span className="rounded border-2 border-emerald-600 px-2 py-0.5 font-mono text-[9px] font-bold tracking-widest text-emerald-700">
                      APPROVED
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-bold tracking-tight text-zinc-900">
                    Architecture &amp; Sign-Off Sheet
                  </p>
                  <div className="mt-2.5 space-y-1.5">
                    <div className="h-2 w-11/12 rounded bg-zinc-300" />
                    <div className="h-2 w-4/5 rounded bg-amber-300/80" />
                    <div className="h-2 w-3/4 rounded bg-zinc-300" />
                  </div>
                  <div className="mt-4 flex items-end justify-between border-t border-zinc-300 pt-3">
                    <div>
                      <p className="text-[9px] font-mono uppercase text-zinc-500">Signature</p>
                      <p
                        className="text-xl font-semibold text-zinc-900"
                        style={{ fontFamily: '"Caveat", cursive' }}
                      >
                        Jayavignesh
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEnterStudio('editor')}
                      className="rounded-lg bg-zinc-900 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-orange-600 transition"
                    >
                      Open in Editor →
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onEnterStudio('unlock')}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3 text-left transition hover:border-orange-500/40"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-zinc-200">QPDF Unlock</span>
                      <Unlock className="h-3.5 w-3.5 text-orange-400" />
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-emerald-400">
                      AES-256 · Lossless
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEnterStudio('compress')}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3 text-left transition hover:border-orange-500/40"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-zinc-200">Compress</span>
                      <Minimize2 className="h-3.5 w-3.5 text-orange-400" />
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-zinc-400">
                      DPI + JPEG + Grayscale
                    </p>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics / Trust Strip */}
      <section className="border-b border-zinc-800/80 bg-zinc-900/40">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 md:grid-cols-4">
          {[
            { value: '11 Tools', label: 'Unified PDF workspace' },
            { value: '0 Bytes', label: 'Uploaded to any server' },
            { value: 'QPDF 12.4', label: 'Native WASM decryption' },
            { value: '100% Free', label: 'No watermarks or limits' },
          ].map((stat) => (
            <div key={stat.label} className="space-y-1">
              <p className="font-mono text-xl font-bold text-zinc-100 sm:text-2xl">{stat.value}</p>
              <p className="text-xs text-zinc-400">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* All Tools Bento Grid */}
      <section id="tools" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div className="space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-orange-400">
              Complete Toolkit
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
              Every PDF workflow in one keyboard-ready studio
            </h2>
          </div>
          <button
            onClick={() => onEnterStudio('editor')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-400 hover:text-orange-300"
          >
            Launch Workspace <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOL_SHOWCASE.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onEnterStudio(item.id)}
                className="group flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 text-left transition hover:-translate-y-0.5 hover:border-orange-500/50 hover:bg-zinc-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-orange-400 ring-1 ring-zinc-800 transition group-hover:bg-orange-600/15 group-hover:ring-orange-500/40">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex items-center gap-2">
                      {item.badge && (
                        <span className="rounded-full bg-orange-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-orange-300 ring-1 ring-orange-500/30">
                          {item.badge}
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-zinc-500">{item.category}</span>
                    </div>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-zinc-100 group-hover:text-orange-300 transition">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-zinc-400 group-hover:text-orange-400">
                  <span>Open tool</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Architecture / Privacy Pillars */}
      <section
        id="architecture"
        className="border-y border-zinc-800/80 bg-zinc-900/35 py-16 lg:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-2 mb-10">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-orange-400">
              Client-Side Architecture
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
              Built like a native desktop app, delivered as a static web bundle
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
                <HardDrive className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-zinc-100">Zero Server Exposure</h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Contracts, tax forms, and confidential reports stay strictly inside your browser tab memory. Inspect network requests anytime — zero document bytes leave your machine.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400 ring-1 ring-orange-500/20">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-zinc-100">
                WebAssembly Worker Engine
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Heavy cryptography runs in an isolated Web Worker using QPDF 12.4.3 WASM alongside PDF.js Workers, keeping canvas panning, zooming, and annotations responsive.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-400 ring-1 ring-sky-500/20">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-zinc-100">
                Non-Destructive Cross-Tool Flow
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Unlock a restricted PDF, merge it with another file, rotate pages, add a signature, and compress the output — all in one shared workspace without re-uploading.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl space-y-2 mb-10">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-orange-400">
            FAQ
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
            Common questions
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-2"
            >
              <h3 className="text-sm font-semibold text-zinc-100">{item.q}</h3>
              <p className="text-xs leading-relaxed text-zinc-400">{item.a}</p>
            </div>
          ))}
        </div>

        {/* Bottom CTA Banner */}
        <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-7 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-zinc-100">Ready to work on a PDF?</h3>
            <p className="text-xs text-zinc-400">
              Open the studio with your own document or test every tool with the built-in 3-page sample.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={onLoadSampleAndEnter}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-100 ring-1 ring-zinc-700 hover:bg-zinc-700"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Try Sample PDF
            </button>
            <button
              onClick={() => onEnterStudio('editor')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-orange-600/20 hover:bg-orange-500"
            >
              Launch Pressmark Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer with Developer Attribution */}
      <footer className="border-t border-zinc-800/80 bg-zinc-950 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <span className="font-semibold text-zinc-200">Pressmark</span>
            <span>·</span>
            <span>
              Built by <span className="font-semibold text-zinc-200">Jayavignesh</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <a
              href="https://jayavignesh.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-zinc-300 ring-1 ring-zinc-800 transition hover:text-orange-300 hover:ring-orange-500/40"
            >
              <Globe className="h-3.5 w-3.5 text-orange-400" />
              jayavignesh.dev
            </a>
            <a
              href="https://www.linkedin.com/in/jayavigneshj/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-zinc-300 ring-1 ring-zinc-800 transition hover:text-sky-300 hover:ring-sky-500/40"
            >
              LinkedIn
            </a>
            <a
              href="https://github.com/i-viki/pressmark-pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-zinc-300 ring-1 ring-zinc-800 transition hover:text-zinc-100 hover:ring-zinc-700"
            >
              GitHub <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
