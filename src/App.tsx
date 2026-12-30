import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  Combine,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  FileUp,
  Globe,
  Home,
  Image as ImageIcon,
  Lock,
  Menu,
  Minimize2,
  PenTool,
  RotateCw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Stamp,
  Unlock,
  X,
} from 'lucide-react';
import type { LoadedPdf, ToolId } from './types/pdf';
import {
  createSamplePdf,
  downloadPdfBytes,
  formatBytes,
  getPdfPageCount,
} from './lib/pdfEngine';
import { loadPdfJsDocument } from './lib/pdfjs';
import { PdfVisualEditor } from './components/editor/PdfVisualEditor';
import { MergeTool } from './components/tools/MergeTool';
import { SplitTool } from './components/tools/SplitTool';
import { OrganizeTool } from './components/tools/OrganizeTool';
import { CompressTool } from './components/tools/CompressTool';
import { PdfToImageTool } from './components/tools/PdfToImageTool';
import { ImagesToPdfTool } from './components/tools/ImagesToPdfTool';
import { WatermarkTool } from './components/tools/WatermarkTool';
import { ProtectMetaTool } from './components/tools/ProtectMetaTool';
import { UnlockPdfTool } from './components/tools/UnlockPdfTool';
import { ExtractTextTool } from './components/tools/ExtractTextTool';
import { LandingPage } from './components/landing/LandingPage';

interface NavSection {
  title: string;
  items: Array<{
    id: ToolId;
    label: string;
    shortDesc: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Visual Studio',
    items: [
      {
        id: 'editor',
        label: 'PDF Editor',
        shortDesc: 'Text, Draw, Sign, Whiteout',
        icon: PenTool,
      },
    ],
  },
  {
    title: 'Pages & Files',
    items: [
      {
        id: 'merge',
        label: 'Merge PDFs',
        shortDesc: 'Combine multiple PDFs',
        icon: Combine,
      },
      {
        id: 'split',
        label: 'Split & Extract',
        shortDesc: 'Ranges, burst & ZIP',
        icon: Scissors,
      },
      {
        id: 'organize',
        label: 'Rotate & Reorder',
        shortDesc: 'Rotate, duplicate, delete',
        icon: RotateCw,
      },
    ],
  },
  {
    title: 'Optimize & Convert',
    items: [
      {
        id: 'compress',
        label: 'Compress PDF',
        shortDesc: 'Shrink size & grayscale',
        icon: Minimize2,
      },
      {
        id: 'pdf-to-img',
        label: 'PDF to Images',
        shortDesc: 'PNG, JPG, WebP & ZIP',
        icon: ImageIcon,
      },
      {
        id: 'img-to-pdf',
        label: 'Images to PDF',
        shortDesc: 'Compile photos & scans',
        icon: FileImage,
      },
    ],
  },
  {
    title: 'Stamp & Inspect',
    items: [
      {
        id: 'watermark',
        label: 'Watermark & #',
        shortDesc: 'Diagonal text & page nos',
        icon: Stamp,
      },
      {
        id: 'protect-meta',
        label: 'Metadata & Crop',
        shortDesc: 'Strip info, flatten, crop',
        icon: ShieldCheck,
      },
      {
        id: 'unlock',
        label: 'Unlock / Lock PDF',
        shortDesc: 'Remove locks & AES-256',
        icon: Unlock,
      },
      {
        id: 'extract-text',
        label: 'Extract Text',
        shortDesc: 'Search & export TXT/JSON',
        icon: FileText,
      },
    ],
  },
];

export function App() {
  const [view, setView] = useState<'landing' | 'studio'>('landing');
  const [activeTool, setActiveTool] = useState<ToolId>('editor');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activePdf, setActivePdf] = useState<LoadedPdf | null>(null);
  const [pdfJsDoc, setPdfJsDoc] = useState<PDFDocumentProxy | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadBytesAsActivePdf = async (bytes: Uint8Array, name: string) => {
    setLoadingPdf(true);
    setLoadError(null);
    try {
      const pageCount = await getPdfPageCount(bytes);
      setActivePdf({
        id: crypto.randomUUID(),
        name,
        bytes,
        size: bytes.length,
        pageCount,
      });
    } catch (err) {
      setLoadError(
        `Failed to load "${name}": ${err instanceof Error ? err.message : 'Invalid PDF'}`
      );
    } finally {
      setLoadingPdf(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let currentProxy: PDFDocumentProxy | null = null;

    if (!activePdf) {
      setPdfJsDoc(null);
      return;
    }

    loadPdfJsDocument(activePdf.bytes)
      .then((doc) => {
        if (cancelled) {
          doc.cleanup().catch(() => {});
          return;
        }
        currentProxy = doc;
        setPdfJsDoc(doc);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Could not render PDF');
        }
      });

    return () => {
      cancelled = true;
      if (currentProxy) {
        currentProxy.cleanup().catch(() => {});
      }
    };
  }, [activePdf?.id]);

  const handleUploadFiles = async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    const bytes = new Uint8Array(await first.arrayBuffer());
    await loadBytesAsActivePdf(bytes, first.name);
  };

  const handleLoadSample = async () => {
    const sampleBytes = await createSamplePdf();
    await loadBytesAsActivePdf(sampleBytes, 'Pressmark-Sample-Document.pdf');
  };

  const handleOpenResultInEditor = async (bytes: Uint8Array, name: string) => {
    await loadBytesAsActivePdf(bytes, name);
    setActiveTool('editor');
  };

  const handleApplyToActive = async (bytes: Uint8Array, name: string) => {
    await loadBytesAsActivePdf(bytes, name);
  };

  if (view === 'landing') {
    return (
      <LandingPage
        activePdf={activePdf}
        onEnterStudio={(toolId) => {
          if (toolId) setActiveTool(toolId);
          setView('studio');
        }}
        onUploadAndEnter={async (files, toolId) => {
          await handleUploadFiles(files);
          if (toolId) setActiveTool(toolId);
          setView('studio');
        }}
        onLoadSampleAndEnter={async () => {
          await handleLoadSample();
          setActiveTool('editor');
          setView('studio');
        }}
      />
    );
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          if (list.length > 0) handleUploadFiles(list);
          e.target.value = '';
        }}
      />

      {/* Top Studio Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950 px-3 sm:px-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open tool menu"
            className="inline-flex md:hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-zinc-200 ring-1 ring-zinc-800 hover:bg-zinc-800"
          >
            <Menu className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setView('landing')}
            title="Back to Pressmark Home"
            className="flex items-center gap-2.5 sm:gap-3 rounded-xl pr-1 text-left transition hover:opacity-90 min-w-0"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 ring-1 ring-zinc-800">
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
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-bold tracking-tight text-zinc-100">Pressmark</h1>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 ring-1 ring-emerald-500/20">
                  <Lock className="h-2.5 w-2.5" /> 100% Client-Side
                </span>
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setView('landing')}
            title="Back to Landing Page"
            className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-400 ring-1 ring-zinc-800 transition hover:text-zinc-100"
          >
            <Home className="h-3 w-3" />
            Home
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {activePdf && (
            <div className="hidden md:flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs">
              <FileText className="h-3.5 w-3.5 text-orange-400" />
              <span className="max-w-48 truncate font-medium text-zinc-200">{activePdf.name}</span>
              <span className="font-mono text-[11px] text-zinc-400">
                {activePdf.pageCount}p · {formatBytes(activePdf.size)}
              </span>
            </div>
          )}

          {!activePdf && (
            <button
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-800"
              title="Load Sample PDF"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Sample PDF</span>
            </button>
          )}

          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-100 ring-1 ring-zinc-700 hover:bg-zinc-700"
          >
            <FileUp className="h-3.5 w-3.5 text-orange-400" />
            <span>{activePdf ? 'Open' : 'Upload'}</span>
          </button>

          {activePdf && (
            <button
              onClick={() => downloadPdfBytes(activePdf.bytes, activePdf.name)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
              title="Download active PDF"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Horizontal Tool Switcher Bar */}
      <nav
        aria-label="PDF Tools"
        className="flex md:hidden shrink-0 items-center gap-1.5 overflow-x-auto border-b border-zinc-800 bg-zinc-950 px-3 py-2"
      >
        {NAV_SECTIONS.flatMap((s) => s.items).map((item) => {
          const Icon = item.icon;
          const active = activeTool === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTool(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-orange-600 text-white shadow'
                  : 'bg-zinc-900 text-zinc-300 ring-1 ring-zinc-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between overflow-y-auto border-r border-zinc-800 bg-zinc-950 p-4 shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <span className="text-sm font-bold text-zinc-100">Pressmark Tools</span>
                <button
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close tool menu"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <button
                onClick={() => {
                  setMobileNavOpen(false);
                  setView('landing');
                }}
                className="flex w-full items-center gap-2.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 ring-1 ring-zinc-800"
              >
                <Home className="h-4 w-4 text-orange-400" />
                Back to Home Page
              </button>

              {NAV_SECTIONS.map((section) => (
                <div key={section.title} className="space-y-1">
                  <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {section.title}
                  </p>
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTool === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveTool(item.id);
                          setMobileNavOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                          active
                            ? 'bg-orange-600/15 text-orange-300 ring-1 ring-orange-500/40'
                            : 'text-zinc-300 hover:bg-zinc-900'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-orange-400' : 'text-zinc-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold leading-tight">{item.label}</p>
                          <p className="truncate text-[10px] text-zinc-500">{item.shortDesc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="mt-6 border-t border-zinc-800 pt-3 space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                Developer · Jayavignesh
              </p>
              <div className="flex gap-2">
                <a
                  href="https://jayavignesh.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-2 text-xs text-zinc-200 ring-1 ring-zinc-800"
                >
                  <Globe className="h-3.5 w-3.5 text-orange-400" />
                  Website
                </a>
                <a
                  href="https://www.linkedin.com/in/jayavigneshj/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-2 text-xs text-zinc-200 ring-1 ring-zinc-800"
                >
                  LinkedIn
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {loadError && (
        <div className="flex items-center justify-between border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          <span>{loadError}</span>
          <button onClick={() => setLoadError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Studio Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Desktop Left Navigation Sidebar */}
        <aside className="hidden md:flex w-56 shrink-0 flex-col justify-between overflow-y-auto border-r border-zinc-800 bg-zinc-950/95 p-3">
          <div className="space-y-5">
            {NAV_SECTIONS.map((section) => (
              <div key={section.title} className="space-y-1">
                <p className="hidden md:block px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {section.title}
                </p>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTool === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTool(item.id)}
                      title={item.label}
                      className={`flex w-full items-center justify-center md:justify-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                        active
                          ? 'bg-orange-600/15 text-orange-300 ring-1 ring-orange-500/40'
                          : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-orange-400' : 'text-zinc-400'
                        }`}
                      />
                      <div className="hidden md:block min-w-0">
                        <p className="text-xs font-semibold leading-tight">{item.label}</p>
                        <p className="truncate text-[10px] text-zinc-500">{item.shortDesc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Developer Attribution Card */}
          <div className="mt-6 border-t border-zinc-800/80 pt-3">
            <div className="hidden md:block rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3 space-y-2">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Developer
                </p>
                <p className="text-xs font-semibold text-zinc-100">Jayavignesh</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <a
                  href="https://jayavignesh.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-lg bg-zinc-950/80 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 ring-1 ring-zinc-800 transition hover:border-orange-500/40 hover:text-orange-300 hover:ring-orange-500/30"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Globe className="h-3 w-3 shrink-0 text-orange-400" />
                    jayavignesh.dev
                  </span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 text-zinc-500" />
                </a>
                <a
                  href="https://www.linkedin.com/in/jayavigneshj/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-lg bg-zinc-950/80 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 ring-1 ring-zinc-800 transition hover:border-orange-500/40 hover:text-orange-300 hover:ring-orange-500/30"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3 shrink-0 text-sky-400">
                      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                    </svg>
                    LinkedIn
                  </span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 text-zinc-500" />
                </a>
              </div>
            </div>

            {/* Compact mobile icon links */}
            <div className="flex md:hidden flex-col items-center gap-2">
              <a
                href="https://jayavignesh.dev"
                target="_blank"
                rel="noopener noreferrer"
                title="Jayavignesh (jayavignesh.dev)"
                className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-900 hover:text-orange-400"
              >
                <Globe className="h-4 w-4" />
              </a>
              <a
                href="https://www.linkedin.com/in/jayavigneshj/"
                target="_blank"
                rel="noopener noreferrer"
                title="Jayavignesh (LinkedIn)"
                className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-900 hover:text-sky-400"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
              </a>
            </div>
          </div>
        </aside>

        {/* Active Tool Stage */}
        <main className="relative flex-1 overflow-y-auto bg-zinc-950">
          {loadingPdf ? (
            <div className="flex h-full items-center justify-center text-sm text-zinc-400">
              Loading PDF document...
            </div>
          ) : (
            <>
              {activeTool === 'editor' && (
                <PdfVisualEditor
                  activePdf={activePdf}
                  pdfJsDoc={pdfJsDoc}
                  onUploadPdf={handleUploadFiles}
                  onLoadSample={handleLoadSample}
                  onApplyToActive={handleApplyToActive}
                />
              )}
              {activeTool === 'merge' && (
                <MergeTool
                  activePdf={activePdf}
                  onOpenResultInEditor={handleOpenResultInEditor}
                  onLoadSample={handleLoadSample}
                />
              )}
              {activeTool === 'split' && (
                <SplitTool
                  activePdf={activePdf}
                  pdfJsDoc={pdfJsDoc}
                  onUploadPdf={handleUploadFiles}
                  onLoadSample={handleLoadSample}
                  onOpenResultInEditor={handleOpenResultInEditor}
                />
              )}
              {activeTool === 'organize' && (
                <OrganizeTool
                  activePdf={activePdf}
                  pdfJsDoc={pdfJsDoc}
                  onUploadPdf={handleUploadFiles}
                  onLoadSample={handleLoadSample}
                  onApplyToActive={handleApplyToActive}
                />
              )}
              {activeTool === 'compress' && (
                <CompressTool
                  activePdf={activePdf}
                  onUploadPdf={handleUploadFiles}
                  onLoadSample={handleLoadSample}
                  onOpenResultInEditor={handleOpenResultInEditor}
                />
              )}
              {activeTool === 'pdf-to-img' && (
                <PdfToImageTool
                  activePdf={activePdf}
                  onUploadPdf={handleUploadFiles}
                  onLoadSample={handleLoadSample}
                />
              )}
              {activeTool === 'img-to-pdf' && (
                <ImagesToPdfTool onOpenResultInEditor={handleOpenResultInEditor} />
              )}
              {activeTool === 'watermark' && (
                <WatermarkTool
                  activePdf={activePdf}
                  onUploadPdf={handleUploadFiles}
                  onLoadSample={handleLoadSample}
                  onApplyToActive={handleApplyToActive}
                />
              )}
              {activeTool === 'protect-meta' && (
                <ProtectMetaTool
                  activePdf={activePdf}
                  onUploadPdf={handleUploadFiles}
                  onLoadSample={handleLoadSample}
                  onApplyToActive={handleApplyToActive}
                />
              )}
              {activeTool === 'unlock' && (
                <UnlockPdfTool
                  activePdf={activePdf}
                  onLoadSample={handleLoadSample}
                  onOpenResultInEditor={handleOpenResultInEditor}
                />
              )}
              {activeTool === 'extract-text' && (
                <ExtractTextTool
                  activePdf={activePdf}
                  pdfJsDoc={pdfJsDoc}
                  onUploadPdf={handleUploadFiles}
                  onLoadSample={handleLoadSample}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
