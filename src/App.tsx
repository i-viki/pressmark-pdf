import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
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
  Moon,
  PenTool,
  RotateCw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Stamp,
  Sun,
  Unlock,
  X,
} from 'lucide-react';
import type { LoadedPdf, ToolId } from './types/pdf';
import { downloadPdfBytes, formatBytes } from './lib/format';
import { LandingPage } from './components/landing/LandingPage';

const PdfVisualEditor = lazy(() =>
  import('./components/editor/PdfVisualEditor').then((m) => ({ default: m.PdfVisualEditor }))
);
const MergeTool = lazy(() =>
  import('./components/tools/MergeTool').then((m) => ({ default: m.MergeTool }))
);
const SplitTool = lazy(() =>
  import('./components/tools/SplitTool').then((m) => ({ default: m.SplitTool }))
);
const OrganizeTool = lazy(() =>
  import('./components/tools/OrganizeTool').then((m) => ({ default: m.OrganizeTool }))
);
const CompressTool = lazy(() =>
  import('./components/tools/CompressTool').then((m) => ({ default: m.CompressTool }))
);
const PdfToImageTool = lazy(() =>
  import('./components/tools/PdfToImageTool').then((m) => ({ default: m.PdfToImageTool }))
);
const ImagesToPdfTool = lazy(() =>
  import('./components/tools/ImagesToPdfTool').then((m) => ({ default: m.ImagesToPdfTool }))
);
const WatermarkTool = lazy(() =>
  import('./components/tools/WatermarkTool').then((m) => ({ default: m.WatermarkTool }))
);
const ProtectMetaTool = lazy(() =>
  import('./components/tools/ProtectMetaTool').then((m) => ({ default: m.ProtectMetaTool }))
);
const UnlockPdfTool = lazy(() =>
  import('./components/tools/UnlockPdfTool').then((m) => ({ default: m.UnlockPdfTool }))
);
const ExtractTextTool = lazy(() =>
  import('./components/tools/ExtractTextTool').then((m) => ({ default: m.ExtractTextTool }))
);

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
        label: 'PDF Properties',
        shortDesc: 'Inspect, edit meta, resize',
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
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light'
  );
  const [view, setView] = useState<'landing' | 'studio'>('landing');
  const [activeTool, setActiveTool] = useState<ToolId>('editor');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activePdf, setActivePdf] = useState<LoadedPdf | null>(null);
  const [pdfJsDoc, setPdfJsDoc] = useState<PDFDocumentProxy | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('pressmark-theme', theme);
    } catch {
      // ignore storage quota/privacy errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const loadBytesAsActivePdf = async (bytes: Uint8Array, name: string) => {
    setLoadingPdf(true);
    setLoadError(null);
    try {
      const { getPdfPageCount } = await import('./lib/pdfEngine');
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

    import('./lib/pdfjs')
      .then(({ loadPdfJsDocument }) => loadPdfJsDocument(activePdf.bytes))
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
    const { createSamplePdf } = await import('./lib/pdfEngine');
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
        theme={theme}
        onToggleTheme={toggleTheme}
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
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[var(--pm-canvas)] text-[var(--pm-ink-body)]">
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
      <header className="flex h-[56px] shrink-0 items-center justify-between gap-2 border-b border-[var(--pm-hairline-soft)] bg-[var(--pm-canvas)] px-3 sm:px-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open tool menu"
            className="inline-flex md:hidden h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)]"
          >
            <Menu className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setView('landing')}
            title="Back to Pressmark Home"
            className="flex items-center gap-2.5 rounded-[6px] pr-1 text-left transition hover:opacity-85 min-w-0"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)]">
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
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[15px] font-medium tracking-tight text-[var(--pm-ink)]">
                  Pressmark
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--pm-hairline-soft)] bg-[var(--pm-accent-wash)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--pm-accent-deep-text)]">
                  <Lock className="h-2.5 w-2.5" /> LOCAL
                </span>
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setView('landing')}
            title="Back to Landing Page"
            className="hidden sm:inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-2.5 text-[12px] font-medium text-[var(--pm-ink)] transition hover:bg-[var(--pm-control-hover)]"
          >
            <Home className="h-3.5 w-3.5 text-[var(--pm-ink-muted)]" />
            Home
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {activePdf && (
            <div className="hidden md:flex items-center gap-2 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-pill)] px-3 py-1 text-xs">
              <FileText className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
              <span className="max-w-48 truncate font-medium text-[var(--pm-ink)]">
                {activePdf.name}
              </span>
              <span className="font-mono text-[11px] text-[var(--pm-ink-muted)]">
                {activePdf.pageCount}p · {formatBytes(activePdf.size)}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)]"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-[#5fed83]" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#1f2328]" />
            )}
          </button>

          {!activePdf && (
            <button
              onClick={handleLoadSample}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-2.5 sm:px-3 text-[13px] font-medium text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)]"
              title="Load Sample PDF"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
              <span className="hidden sm:inline">Sample PDF</span>
            </button>
          )}

          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-2.5 sm:px-3 text-[13px] font-medium text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)]"
          >
            <FileUp className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
            <span>{activePdf ? 'Open' : 'Upload'}</span>
          </button>

          {activePdf && (
            <button
              onClick={() => downloadPdfBytes(activePdf.bytes, activePdf.name)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[#08872b] px-2.5 sm:px-3 text-[13px] font-medium text-white hover:bg-[#0d6731]"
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
        className="flex md:hidden shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--pm-hairline-soft)] bg-[var(--pm-surface-soft)] px-3 py-2"
      >
        {NAV_SECTIONS.flatMap((s) => s.items).map((item) => {
          const Icon = item.icon;
          const active = activeTool === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTool(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-[#08872b] text-white'
                  : 'border border-[var(--pm-hairline)] bg-[var(--pm-canvas)] text-[var(--pm-ink-body)]'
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
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between overflow-y-auto border-r border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-4">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--pm-hairline)] pb-3">
                <span className="text-sm font-medium text-[var(--pm-ink)]">Pressmark Tools</span>
                <button
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close tool menu"
                  className="rounded-[6px] p-1.5 text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-hover)] hover:text-[var(--pm-ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <button
                onClick={() => {
                  setMobileNavOpen(false);
                  setView('landing');
                }}
                className="flex w-full items-center gap-2.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)] px-3 py-2 text-xs font-medium text-[var(--pm-ink)]"
              >
                <Home className="h-4 w-4 text-[var(--pm-accent-text)]" />
                Back to Home Page
              </button>

              {NAV_SECTIONS.map((section) => (
                <div key={section.title} className="space-y-1">
                  <p className="px-2 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--pm-ink-muted)]">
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
                        className={`flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left transition ${
                          active
                            ? 'border border-[#08872b]/40 bg-[var(--pm-accent-wash)] text-[var(--pm-accent-deep-text)]'
                            : 'text-[var(--pm-ink-body)] hover:bg-[var(--pm-canvas)]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-[var(--pm-accent-text)]' : 'text-[var(--pm-ink-muted)]'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium leading-tight">{item.label}</p>
                          <p className="truncate text-[10px] text-[var(--pm-ink-muted)]">
                            {item.shortDesc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="mt-6 border-t border-[var(--pm-hairline)] pt-3 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--pm-ink-muted)]">
                Developer · Jayavignesh
              </p>
              <div className="flex gap-2">
                <a
                  href="https://jayavignesh.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)] px-2.5 py-2 text-xs font-medium text-[var(--pm-link)]"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Website
                </a>
                <a
                  href="https://www.linkedin.com/in/jayavigneshj/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)] px-2.5 py-2 text-xs font-medium text-[var(--pm-link)]"
                >
                  LinkedIn
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {loadError && (
        <div className="flex items-center justify-between border-b border-[var(--pm-danger-border)] bg-[var(--pm-danger-bg)] px-4 py-2 text-xs text-[var(--pm-danger-text)]">
          <span>{loadError}</span>
          <button onClick={() => setLoadError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Studio Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Desktop Left Navigation Sidebar */}
        <aside className="hidden md:flex w-56 shrink-0 flex-col justify-between overflow-y-auto border-r border-[var(--pm-hairline-soft)] bg-[var(--pm-surface-soft)] p-3">
          <div className="space-y-5">
            {NAV_SECTIONS.map((section) => (
              <div key={section.title} className="space-y-1">
                <p className="px-2.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--pm-ink-muted)]">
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
                      className={`flex w-full items-center justify-start gap-2.5 rounded-[6px] px-2.5 py-2 text-left transition ${
                        active
                          ? 'border border-[#08872b]/40 bg-[var(--pm-accent-wash)] text-[var(--pm-accent-deep-text)]'
                          : 'text-[var(--pm-ink-body)] hover:bg-[var(--pm-canvas)]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[var(--pm-accent-text)]' : 'text-[var(--pm-ink-muted)]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium leading-tight">{item.label}</p>
                        <p className="truncate text-[10px] text-[var(--pm-ink-muted)]">
                          {item.shortDesc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Developer Attribution Card */}
          <div className="mt-6 border-t border-[var(--pm-hairline)] pt-3">
            <div className="rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)] p-3 space-y-2">
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--pm-ink-muted)]">
                  Developer
                </p>
                <p className="text-xs font-medium text-[var(--pm-ink)]">Jayavignesh</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <a
                  href="https://jayavignesh.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-pill)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--pm-link)] transition hover:border-[var(--pm-link)]"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Globe className="h-3 w-3 shrink-0" />
                    jayavignesh.dev
                  </span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[var(--pm-ink-muted)]" />
                </a>
                <a
                  href="https://www.linkedin.com/in/jayavigneshj/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-pill)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--pm-link)] transition hover:border-[var(--pm-link)]"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3 shrink-0">
                      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                    </svg>
                    LinkedIn
                  </span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[var(--pm-ink-muted)]" />
                </a>
              </div>
            </div>
          </div>
        </aside>

        {/* Active Tool Stage */}
        <main className="relative flex-1 overflow-y-auto bg-[var(--pm-canvas)]">
          {loadingPdf ? (
            <div className="flex h-full items-center justify-center font-mono text-xs text-[var(--pm-ink-muted)]">
              Loading PDF document...
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center font-mono text-xs text-[var(--pm-ink-muted)]">
                  Loading tool module...
                </div>
              }
            >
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
            </Suspense>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
