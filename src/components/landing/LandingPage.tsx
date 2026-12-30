import React, { useRef, useState } from 'react';
import {
  ChevronRight,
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
      'Add inline text boxes, freehand pen, highlighter, shapes, whiteout redaction, stamps, images, and drawn or typed signatures.',
    badge: 'Studio',
    icon: PenTool,
  },
  {
    id: 'unlock',
    category: 'QPDF WASM',
    title: 'Unlock / Lock PDF',
    description:
      'Losslessly strip owner permission locks (print/copy/edit blocks), decrypt password PDFs, or encrypt with AES-256 via QPDF 12.4.',
    badge: 'AES-256',
    icon: Unlock,
  },
  {
    id: 'merge',
    category: 'Pages',
    title: 'Merge PDFs',
    description:
      'Combine multiple PDFs in custom order, pick specific page ranges per file, and insert optional blank separator pages.',
    icon: Combine,
  },
  {
    id: 'split',
    category: 'Pages',
    title: 'Split & Extract',
    description:
      'Click thumbnails or enter page ranges, chunk every N pages, or burst an entire PDF into individual files bundled as a ZIP.',
    icon: Scissors,
  },
  {
    id: 'organize',
    category: 'Pages',
    title: 'Rotate & Reorder',
    description:
      'Reorder page cards, rotate individual or all pages 90°/180°, duplicate, reverse order, delete, or insert blank pages.',
    icon: RotateCw,
  },
  {
    id: 'compress',
    category: 'Optimize',
    title: 'Compress & Optimize',
    description:
      'Shrink oversized PDFs with lossless object-stream optimization or tunable DPI scale, JPEG quality, and grayscale presets.',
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
      'Compile PNG, JPG, and WebP scans into a clean multi-page PDF with A4, US Letter, or fit-to-image sizing and margins.',
    icon: FileImage,
  },
  {
    id: 'watermark',
    category: 'Stamp',
    title: 'Watermarks & Page #',
    description:
      'Apply centered, diagonal, or 3x4 tiled text watermarks and dynamic page numbering (Page X of Y) in six positions.',
    icon: Stamp,
  },
  {
    id: 'protect-meta',
    category: 'Metadata',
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
      'Extract selectable text page-by-page, search across the document, copy snippets, or export as .TXT, .MD, or .JSON.',
    icon: FileText,
  },
];

const FAQS = [
  {
    q: 'Are my PDFs ever uploaded to a server?',
    a: 'Never. Rendering, merging, compression, text extraction, and QPDF decryption all execute locally inside your browser using JavaScript and WebAssembly Workers.',
  },
  {
    q: 'How does Unlock PDF work without losing quality?',
    a: 'Pressmark runs upstream QPDF 12.4.3 compiled to WebAssembly. Removing owner permission restrictions or decrypting with a known open password preserves vectors, fonts, and text losslessly.',
  },
  {
    q: 'Are there file size limits, watermarks, or sign-up gates?',
    a: 'No accounts, no paywalls, no artificial page caps, and zero Pressmark watermarks added to your exported documents.',
  },
  {
    q: 'Does it work on mobile and offline once loaded?',
    a: 'Yes. PDF.js and QPDF WASM assets are bundled directly with the app, and the studio adapts with mobile page controls, fit-to-width zoom, and touch drawing support.',
  },
];

const EyebrowLabel: React.FC<{ text: string; dark?: boolean }> = ({ text, dark }) => (
  <div className="inline-flex items-center gap-1.5 font-mono text-[13px] font-medium uppercase tracking-[0.04em]">
    <span className={dark ? 'text-[#f0f6fc]' : 'text-[#1f2328]'}>{text}</span>
    <span
      aria-hidden="true"
      className={`inline-block h-[14px] w-[9px] ${dark ? 'bg-[#5fed83]' : 'bg-[#08872b]'}`}
    />
  </div>
);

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
    <div className="min-h-screen bg-white text-[#1f2328]">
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

      {/* Light Header (68px, hairline-soft bottom rule) */}
      <header className="sticky top-0 z-40 h-[68px] border-b border-[#e4ebe6] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#d2d9d4] bg-[#f2f5f3]">
                <svg viewBox="0 0 64 64" fill="none" className="h-5 w-5">
                  <path
                    d="M16 12C16 10.8954 16.8954 10 18 10H38L48 20V52C48 53.1046 47.1046 54 46 54H18C16.8954 54 16 53.1046 16 52V12Z"
                    fill="#FFFFFF"
                    stroke="#1F2328"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M38 10L48 20H40C38.8954 20 38 19.1046 38 18V10Z"
                    fill="#D2D9D4"
                  />
                  <rect x="22" y="27" width="15" height="4.5" rx="1" fill="#08872B" />
                  <rect x="22" y="35" width="20" height="3" rx="1" fill="#1F2328" />
                  <rect x="22" y="41" width="13" height="3" rx="1" fill="#58635B" />
                </svg>
              </div>
              <span className="text-[16px] font-medium tracking-tight text-black">Pressmark</span>
            </div>

            <nav className="hidden md:flex items-center gap-5 text-[14px] text-[#1f2328]">
              <a href="#tools" className="hover:text-[#08872b] transition-colors">
                All Tools
              </a>
              <a href="#architecture" className="hover:text-[#08872b] transition-colors">
                Engine
              </a>
              <a href="#faq" className="hover:text-[#08872b] transition-colors">
                FAQ
              </a>
              <a
                href="https://github.com/i-viki/pressmark-pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#0055d5] transition-colors"
              >
                GitHub <ExternalLink className="h-3 w-3 text-[#58635b]" />
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onLoadSampleAndEnter}
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#d2d9d4] bg-[#f0f0f0] px-3 text-[14px] font-medium text-black transition hover:bg-[#e4e7e5]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#08872b]" />
              Try Sample
            </button>
            <button
              onClick={() => onEnterStudio('editor')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[#08872b] px-3.5 text-[14px] font-medium text-white transition hover:bg-[#0d6731]"
            >
              <span>{activePdf ? 'Resume Studio' : 'Open Studio'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hairline-Framed Light Column (1280px) */}
      <div className="mx-auto max-w-[1280px] border-x border-[#e4ebe6]">
        {/* Hero Section */}
        <section className="border-b border-[#e4ebe6] bg-white px-5 py-12 sm:px-10 sm:py-16 lg:px-16 lg:py-20">
          <div className="mx-auto max-w-4xl space-y-6">
            {/* Eyebrow Pill */}
            <button
              type="button"
              onClick={() => onEnterStudio('unlock')}
              className="inline-flex h-[44px] items-center gap-2.5 rounded-full border border-[#e4ebe6] bg-[#f9fbf9] px-2 pr-2.5 text-left transition hover:border-[#b6bfb8]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ebf9f4] text-[#08872b]">
                <Lock className="h-3.5 w-3.5" />
              </span>
              <span className="text-[13px] sm:text-[14px] text-black">
                100% client-side PDF studio powered by QPDF 12.4 WASM
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#e4ebe6] bg-white text-[#0055d5]">
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>

            {/* Display Hero Headline */}
            <h1 className="text-[36px] font-[450] leading-[1.1] tracking-normal text-black sm:text-[48px] lg:text-[56px]">
              Edit, unlock, merge, and compress PDFs right in your browser
            </h1>

            <p className="max-w-2xl text-[17px] leading-[1.5] text-[#58635b] sm:text-[18px]">
              Annotate pages, place signatures, strip permission locks losslessly, convert to crisp images, and export clean PDFs with zero server uploads.
            </p>

            {/* Hero Form-Style Dropzone & Primary/Secondary CTAs */}
            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-stretch">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-1 flex-col gap-2 rounded-[8px] border p-1 sm:flex-row sm:items-center sm:justify-between transition ${
                  dragging
                    ? 'border-[#08872b] bg-[#ebf9f4]'
                    : 'border-[#d2d9d4] bg-[#f0f0f0]'
                }`}
              >
                <span className="px-3 py-2 text-[14px] text-[#58635b]">
                  Drop a PDF anywhere here, or select a file locally
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-[43px] shrink-0 items-center justify-center gap-2 rounded-[6px] bg-[#08872b] px-5 text-[16px] font-medium text-white transition hover:bg-[#0d6731]"
                >
                  <FileUp className="h-4 w-4" />
                  Choose PDF
                </button>
              </div>

              <button
                type="button"
                onClick={onLoadSampleAndEnter}
                className="inline-flex h-[53px] shrink-0 items-center justify-center gap-2 rounded-[6px] border border-[#d2d9d4] bg-[#f0f0f0] px-5 text-[16px] font-medium text-black transition hover:bg-[#e4e7e5]"
              >
                <Sparkles className="h-4 w-4 text-[#08872b]" />
                Try 3-page sample
              </button>
            </div>
          </div>
        </section>

        {/* Segmented Multi-Color Divider Rule */}
        <div className="grid h-1 grid-cols-4">
          <div className="bg-[#0055d5]" />
          <div className="bg-[#08872b]" />
          <div className="bg-[#5fed83]" />
          <div className="bg-[#deebf4]" />
        </div>

        {/* Graph-Paper Product Tray Band */}
        <section className="bg-graph-paper border-b border-[#e4ebe6] px-4 py-10 sm:px-10 sm:py-14 lg:px-16">
          <div className="border border-[#d2d9d4] bg-white">
            {/* Tray Window Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4ebe6] bg-[#f9fbf9] px-4 py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-1 bg-[#08872b]" />
                <span className="font-mono text-[12px] font-medium text-[#1f2328]">
                  pressmark-workspace / quarterly-brief.pdf
                </span>
              </div>
              <span className="font-mono text-[11px] uppercase text-[#08872b]">
                LOCAL WORKER · 0 BYTES UPLOADED
              </span>
            </div>

            {/* Interactive Tray Grid */}
            <div className="grid md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-[#e4ebe6]">
              {/* Left Tool Rail Preview */}
              <div className="md:col-span-3 bg-[#f2f5f3] p-4 space-y-1.5">
                <p className="px-2 pb-1 font-mono text-[11px] font-medium uppercase text-[#58635b]">
                  Tools
                </p>
                {[
                  { id: 'editor' as ToolId, label: 'Visual PDF Editor', active: true },
                  { id: 'unlock' as ToolId, label: 'Unlock / Lock PDF', active: false },
                  { id: 'merge' as ToolId, label: 'Merge PDFs', active: false },
                  { id: 'compress' as ToolId, label: 'Compress PDF', active: false },
                  { id: 'pdf-to-img' as ToolId, label: 'PDF to Images', active: false },
                ].map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => onEnterStudio(row.id)}
                    className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-left text-[13px] transition ${
                      row.active
                        ? 'border border-[#08872b]/30 bg-[#ebf9f4] font-medium text-[#0d6731]'
                        : 'text-[#1f2328] hover:bg-white'
                    }`}
                  >
                    <span>{row.label}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-[#58635b]" />
                  </button>
                ))}
              </div>

              {/* Center Document Canvas Preview */}
              <div className="md:col-span-6 bg-graph-paper p-6 flex items-center justify-center">
                <div className="w-full max-w-sm border border-[#d2d9d4] border-l-4 border-l-[#08872b] bg-white p-5">
                  <div className="flex items-center justify-between">
                    <span className="rounded-[4px] bg-[#ebf9f4] px-2 py-0.5 font-mono text-[10px] font-medium text-[#0d6731]">
                      PAGE 01 / 03
                    </span>
                    <span className="rounded-[4px] border border-[#08872b] px-2 py-0.5 font-mono text-[10px] font-medium text-[#08872b]">
                      APPROVED
                    </span>
                  </div>
                  <p className="mt-3 text-[16px] font-medium text-black">
                    Architecture &amp; Sign-Off Sheet
                  </p>
                  <div className="mt-3 space-y-2">
                    <div className="h-2 w-11/12 bg-[#e4ebe6]" />
                    <div className="h-2 w-4/5 bg-[#deebf4]" />
                    <div className="h-2 w-3/4 bg-[#e4ebe6]" />
                  </div>
                  <div className="mt-5 flex items-end justify-between border-t border-[#e4ebe6] pt-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase text-[#58635b]">Signature</p>
                      <p
                        className="text-2xl text-black"
                        style={{ fontFamily: '"Caveat", cursive' }}
                      >
                        Jayavignesh
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEnterStudio('editor')}
                      className="inline-flex h-8 items-center rounded-[6px] bg-[#08872b] px-3 text-[13px] font-medium text-white hover:bg-[#0d6731]"
                    >
                      Edit in Studio
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Telemetry Panel */}
              <div className="md:col-span-3 bg-white p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="border-b border-[#e4ebe6] pb-3">
                    <p className="font-mono text-[11px] uppercase text-[#58635b]">
                      QPDF WASM Status
                    </p>
                    <p className="mt-1 font-mono text-[14px] font-medium text-[#08872b]">
                      AES-256 Decrypt Ready
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] uppercase text-[#58635b]">
                      Sample Export Size
                    </p>
                    <p className="mt-1 font-mono text-[22px] text-[#08872b]">4.77 KB</p>
                    <p className="text-[12px] text-[#58635b]">
                      Lossless object streams enabled
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onLoadSampleAndEnter}
                  className="inline-flex h-8 w-full items-center justify-center rounded-[6px] border border-[#d2d9d4] bg-[#f0f0f0] px-3 text-[13px] font-medium text-black hover:bg-[#e4e7e5]"
                >
                  Open Sample PDF
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Stat Strip (stat-cell style) */}
        <section className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-[#e4ebe6] border-b border-[#e4ebe6] bg-white">
          {[
            { value: '11 Tools', label: 'Integrated PDF workflows' },
            { value: '0 Bytes', label: 'Sent to external servers' },
            { value: 'QPDF 12.4', label: 'WebAssembly crypto core' },
            { value: '100% Free', label: 'No watermarks or accounts' },
          ].map((stat) => (
            <div key={stat.label} className="p-6">
              <p className="font-mono text-[24px] sm:text-[28px] font-normal leading-tight text-[#08872b]">
                {stat.value}
              </p>
              <p className="mt-1 font-mono text-[12px] uppercase tracking-[0.02em] text-[#58635b]">
                {stat.label}
              </p>
            </div>
          ))}
        </section>

        {/* All Tools Hairline Cell Grid */}
        <section id="tools" className="bg-white">
          <div className="border-b border-[#e4ebe6] px-5 py-12 sm:px-10 lg:px-16">
            <EyebrowLabel text="TOOLS & WORKFLOWS" />
            <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-[28px] font-[440] leading-[1.2] text-black sm:text-[40px]">
                Every PDF tool in one hairline workspace
              </h2>
              <button
                type="button"
                onClick={() => onEnterStudio('editor')}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#d2d9d4] bg-[#f0f0f0] px-3 text-[14px] font-medium text-black hover:bg-[#e4e7e5]"
              >
                Launch Studio
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-b border-[#e4ebe6]">
            {TOOL_SHOWCASE.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onEnterStudio(item.id)}
                  className="group flex flex-col justify-between border-b border-r border-[#e4ebe6] bg-white p-7 sm:p-8 text-left transition hover:bg-[#f9fbf9]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#ebf9f4] text-[#08872b]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-2">
                        {item.badge && (
                          <span className="rounded-[4px] bg-[#ebf9f4] px-2 py-0.5 font-mono text-[11px] font-medium text-[#0d6731]">
                            {item.badge}
                          </span>
                        )}
                        <span className="font-mono text-[12px] uppercase text-[#58635b]">
                          {item.category}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-5 text-[22px] font-[480] leading-[1.35] text-black">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[15px] leading-[1.55] text-[#58635b]">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#b6bfb8] bg-white text-[#0055d5] transition group-hover:border-[#0055d5]">
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Dark Architecture / Engine Band (matches DESIGN-github.md dark product theme) */}
        <section id="architecture" className="bg-black text-white">
          <div className="border-b border-[#191f1b] px-5 py-14 sm:px-10 lg:px-16">
            <EyebrowLabel text="CLIENT-SIDE ARCHITECTURE" dark />
            <h2 className="mt-3 max-w-3xl text-[28px] font-[450] leading-[1.2] text-white sm:text-[40px]">
              Engineering-grade PDF processing that never leaves your machine
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#191f1b] border-b border-[#191f1b]">
            <div className="p-8 sm:p-10 space-y-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#0d3024] text-[#5fed83]">
                <HardDrive className="h-5 w-5" />
              </div>
              <h3 className="text-[22px] font-[480] text-white">Zero Server Exposure</h3>
              <p className="text-[15px] leading-[1.55] text-[#a4aea6]">
                Contracts, tax forms, and confidential reports stay strictly inside browser memory. Inspect network traffic anytime: zero document bytes leave your device.
              </p>
            </div>

            <div className="p-8 sm:p-10 space-y-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#0d3024] text-[#5fed83]">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="text-[22px] font-[480] text-white">WebAssembly Worker Core</h3>
              <p className="text-[15px] leading-[1.55] text-[#a4aea6]">
                Encryption and decryption run inside an isolated Web Worker via QPDF 12.4.3 WASM alongside PDF.js Workers so the editor stays responsive.
              </p>
            </div>

            <div className="p-8 sm:p-10 space-y-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#0d3024] text-[#5fed83]">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="text-[22px] font-[480] text-white">Unified Document State</h3>
              <p className="text-[15px] leading-[1.55] text-[#a4aea6]">
                Unlock a locked PDF, merge it with another file, rotate pages, add a signature, and compress the output inside one continuous session.
              </p>
            </div>
          </div>

          {/* Dark Raised CTA Banner */}
          <div className="bg-[#0f1511] px-5 py-16 text-center sm:px-10 lg:py-20">
            <p className="mx-auto max-w-2xl font-mono text-[22px] leading-[1.45] tracking-[-0.02em] text-white sm:text-[28px]">
              <span className="text-[#23ea57]">100% private</span> by architecture. Zero uploads, zero queues, instant PDF exports.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onEnterStudio('editor')}
                className="inline-flex h-[43px] items-center rounded-[6px] bg-[#08872b] px-5 text-[16px] font-medium text-white transition hover:bg-[#0d6731]"
              >
                Open Pressmark Studio
              </button>
              <button
                type="button"
                onClick={onLoadSampleAndEnter}
                className="inline-flex h-[43px] items-center rounded-[6px] border border-[#353d37] bg-[#1f1f1f] px-5 text-[16px] font-medium text-white transition hover:bg-[#2a312c]"
              >
                Launch with Sample PDF
              </button>
            </div>
          </div>
        </section>

        {/* FAQ Hairline Grid */}
        <section id="faq" className="bg-white">
          <div className="border-b border-[#e4ebe6] px-5 py-12 sm:px-10 lg:px-16">
            <EyebrowLabel text="FAQ" />
            <h2 className="mt-3 text-[28px] font-[440] text-black sm:text-[34px]">
              Frequently asked questions
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2">
            {FAQS.map((item) => (
              <div
                key={item.q}
                className="border-b border-r border-[#e4ebe6] p-7 sm:p-8 space-y-2"
              >
                <h3 className="text-[20px] font-[450] leading-[1.3] text-black">{item.q}</h3>
                <p className="text-[15px] leading-[1.55] text-[#58635b]">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Light Footer with 2px Deep Green Top Rule */}
      <footer className="border-t-2 border-[#0d6731] bg-[#f2f5f3] text-[#1f2328]">
        <div className="mx-auto max-w-[1280px] border-x border-[#e4ebe6] px-5 py-10 sm:px-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-mono text-[13px] font-medium uppercase text-[#58635b]">
                DEVELOPER
              </p>
              <p className="text-[16px] font-medium text-black">
                Built by Jayavignesh
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[14px]">
              <a
                href="https://jayavignesh.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#d2d9d4] bg-white px-3 font-medium text-[#0055d5] hover:border-[#0055d5]"
              >
                <Globe className="h-3.5 w-3.5" />
                jayavignesh.dev
              </a>
              <a
                href="https://www.linkedin.com/in/jayavigneshj/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#d2d9d4] bg-white px-3 font-medium text-[#0055d5] hover:border-[#0055d5]"
              >
                LinkedIn
              </a>
              <a
                href="https://github.com/i-viki/pressmark-pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#d2d9d4] bg-[#f0f0f0] px-3 font-medium text-black hover:bg-[#e4e7e5]"
              >
                GitHub <ExternalLink className="h-3 w-3 text-[#58635b]" />
              </a>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#d2d9d4] pt-6 font-mono text-[12px] text-[#58635b]">
            <span>Pressmark · Client-Side PDF Studio</span>
            <span>All processing runs locally in your browser</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
