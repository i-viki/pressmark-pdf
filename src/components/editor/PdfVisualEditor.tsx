import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ArrowUpRight,
  Bold,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Eraser,
  FilePlus,
  Highlighter,
  ImagePlus,
  Italic,
  Maximize2,
  Minus,
  MousePointer2,
  Pen,
  PenTool,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Square,
  Stamp,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AnnotationFont,
  EditorToolMode,
  ImageAnnotation,
  LoadedPdf,
  PagePlanItem,
  PathAnnotation,
  PathPoint,
  PdfAnnotation,
  ShapeAnnotation,
  StampAnnotation,
  TextAnnotation,
} from '../../types/pdf';
import { bakeAnnotationsToPdf, downloadPdfBytes } from '../../lib/pdfEngine';
import { PdfPageCanvas } from '../shared/PdfPageCanvas';
import { Dropzone } from '../shared/Dropzone';
import { SignatureModal } from '../shared/SignatureModal';

interface PdfVisualEditorProps {
  activePdf: LoadedPdf | null;
  pdfJsDoc: PDFDocumentProxy | null;
  onUploadPdf: (files: File[]) => void;
  onLoadSample: () => void;
  onApplyToActive: (bytes: Uint8Array, name: string) => void;
}

const COLORS = ['#111827', '#ef4444', '#2563eb', '#059669', '#d97706', '#facc15', '#ffffff'];
const STAMPS = [
  { label: 'APPROVED', color: '#059669' },
  { label: 'CONFIDENTIAL', color: '#dc2626' },
  { label: 'DRAFT', color: '#d97706' },
  { label: 'REVIEWED', color: '#2563eb' },
  { label: 'PAID', color: '#0d9488' },
];

function createPagePlan(count: number): PagePlanItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `pg-${i}-${crypto.randomUUID().slice(0, 6)}`,
    sourcePageIndex: i,
    rotation: 0,
  }));
}

export const PdfVisualEditor: React.FC<PdfVisualEditorProps> = ({
  activePdf,
  pdfJsDoc,
  onUploadPdf,
  onLoadSample,
  onApplyToActive,
}) => {
  const [pagePlan, setPagePlan] = useState<PagePlanItem[]>(() =>
    activePdf ? createPagePlan(activePdf.pageCount) : []
  );
  const [selectedPageIdx, setSelectedPageIdx] = useState(0);
  const [zoom, setZoom] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768
      ? Math.max(0.45, Math.min(1.05, +((window.innerWidth - 28) / 595).toFixed(2)))
      : 1.15
  );

  const [tool, setTool] = useState<EditorToolMode>('select');
  const [strokeColor, setStrokeColor] = useState('#ef4444');
  const [fillColor, setFillColor] = useState<string>('transparent');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [opacity, setOpacity] = useState(1);
  const [fontFamily, setFontFamily] = useState<AnnotationFont>('Helvetica');
  const [fontSize, setFontSize] = useState(14);
  const [fontBold, setFontBold] = useState(false);
  const [fontItalic, setFontItalic] = useState(false);
  const [activeStamp, setActiveStamp] = useState(STAMPS[0]);

  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [history, setHistory] = useState<PdfAnnotation[][]>([]);
  const [future, setFuture] = useState<PdfAnnotation[][]>([]);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  const [sigModalOpen, setSigModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const fitToWidth = useCallback(() => {
    const containerW = viewportRef.current?.clientWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 700);
    const pad = typeof window !== 'undefined' && window.innerWidth < 640 ? 24 : 64;
    const fitted = Math.max(0.45, Math.min(1.4, +((containerW - pad) / 595).toFixed(2)));
    setZoom(fitted);
  }, []);

  useEffect(() => {
    if (activePdf) {
      setPagePlan(createPagePlan(activePdf.pageCount));
      setSelectedPageIdx(0);
      setAnnotations([]);
      setHistory([]);
      setFuture([]);
      setSelectedAnnId(null);
      setEditingTextId(null);
    } else {
      setPagePlan([]);
      setAnnotations([]);
    }
  }, [activePdf?.id]);

  const commitAnnotations = useCallback(
    (updater: (prev: PdfAnnotation[]) => PdfAnnotation[]) => {
      setAnnotations((prev) => {
        const next = updater(prev);
        setHistory((h) => [...h.slice(-39), prev]);
        setFuture([]);
        return next;
      });
    },
    []
  );

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setFuture((f) => [annotations, ...f]);
      setAnnotations(previous);
      setSelectedAnnId(null);
      return h.slice(0, -1);
    });
  }, [annotations]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setHistory((h) => [...h, annotations]);
      setAnnotations(next);
      setSelectedAnnId(null);
      return f.slice(1);
    });
  }, [annotations]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingTextId) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedAnnId) {
        e.preventDefault();
        const id = selectedAnnId;
        commitAnnotations((prev) => prev.filter((a) => a.id !== id));
        setSelectedAnnId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingTextId, selectedAnnId, undo, redo, commitAnnotations]);

  const currentPage = pagePlan[selectedPageIdx] ?? null;
  const selectedAnn = useMemo(
    () => annotations.find((a) => a.id === selectedAnnId) ?? null,
    [annotations, selectedAnnId]
  );

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <Dropzone
          title="Open a PDF in Visual Studio Editor"
          subtitle="Add text, draw freehand, highlight, redact with whiteout, place signatures, stamps, images & rotate pages"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const rotateCurrentPage = (delta: 90 | -90) => {
    if (!currentPage) return;
    setPagePlan((prev) =>
      prev.map((p, idx) =>
        idx === selectedPageIdx
          ? {
              ...p,
              rotation: (((p.rotation + delta) % 360 + 360) % 360) as 0 | 90 | 180 | 270,
            }
          : p
      )
    );
  };

  const duplicateCurrentPage = () => {
    if (!currentPage) return;
    const copy: PagePlanItem = {
      ...currentPage,
      id: `pg-dup-${crypto.randomUUID().slice(0, 6)}`,
    };
    setPagePlan((prev) => [
      ...prev.slice(0, selectedPageIdx + 1),
      copy,
      ...prev.slice(selectedPageIdx + 1),
    ]);
    setSelectedPageIdx(selectedPageIdx + 1);
  };

  const insertBlankPage = () => {
    const blank: PagePlanItem = {
      id: `pg-blank-${crypto.randomUUID().slice(0, 6)}`,
      sourcePageIndex: -1,
      rotation: 0,
    };
    setPagePlan((prev) => [
      ...prev.slice(0, selectedPageIdx + 1),
      blank,
      ...prev.slice(selectedPageIdx + 1),
    ]);
    setSelectedPageIdx(selectedPageIdx + 1);
  };

  const deleteCurrentPage = () => {
    if (pagePlan.length <= 1) {
      showToast('Document must retain at least 1 page');
      return;
    }
    const removedId = currentPage?.id;
    setPagePlan((prev) => prev.filter((_, idx) => idx !== selectedPageIdx));
    if (removedId) {
      setAnnotations((prev) => prev.filter((a) => a.pageId !== removedId));
    }
    setSelectedPageIdx((idx) => Math.max(0, Math.min(idx, pagePlan.length - 2)));
  };

  const insertImageOnCurrentPage = (
    dataUrl: string,
    mimeType: 'image/png' | 'image/jpeg',
    isSignature = false
  ) => {
    if (!currentPage) return;
    const img = new Image();
    img.onload = () => {
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const normW = isSignature ? 0.28 : 0.32;
      const normH = Math.min(0.45, Math.max(0.06, normW / aspect));
      const newAnn: ImageAnnotation = {
        id: crypto.randomUUID(),
        pageId: currentPage.id,
        type: 'image',
        x: 0.35,
        y: 0.4,
        width: normW,
        height: normH,
        opacity: 1,
        dataUrl,
        mimeType,
        isSignature,
      };
      commitAnnotations((prev) => [...prev, newAnn]);
      setSelectedAnnId(newAnn.id);
      setTool('select');
    };
    img.src = dataUrl;
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        c.getContext('2d')?.drawImage(img, 0, 0);
        const isJpg = file.type === 'image/jpeg';
        const dataUrl = c.toDataURL(isJpg ? 'image/jpeg' : 'image/png', 0.92);
        insertImageOnCurrentPage(dataUrl, isJpg ? 'image/jpeg' : 'image/png', false);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportOrApply = async (applyToWorkspace: boolean) => {
    setSaving(true);
    try {
      const bytes = await bakeAnnotationsToPdf(activePdf.bytes, pagePlan, annotations);
      if (applyToWorkspace) {
        onApplyToActive(bytes, activePdf.name);
        showToast('Edits baked into workspace PDF');
      } else {
        const outName = activePdf.name.replace(/\.pdf$/i, '') + '_edited.pdf';
        downloadPdfBytes(bytes, outName);
        showToast(`Downloaded ${outName}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save PDF');
    } finally {
      setSaving(false);
    }
  };

  const toolButtons: Array<{
    id: EditorToolMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    action?: () => void;
  }> = [
    { id: 'select', label: 'Select', icon: MousePointer2 },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'pen', label: 'Draw', icon: Pen },
    { id: 'highlighter', label: 'Highlight', icon: Highlighter },
    { id: 'rect', label: 'Rect', icon: Square },
    { id: 'ellipse', label: 'Circle', icon: Circle },
    { id: 'line', label: 'Line', icon: Minus },
    { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
    { id: 'whiteout', label: 'Whiteout', icon: Eraser },
    {
      id: 'signature',
      label: 'Sign',
      icon: PenTool,
      action: () => setSigModalOpen(true),
    },
    {
      id: 'image',
      label: 'Image',
      icon: ImagePlus,
      action: () => imageInputRef.current?.click(),
    },
    { id: 'stamp', label: 'Stamp', icon: Stamp },
  ];

  const currentPageAnnotations = currentPage
    ? annotations.filter((a) => a.pageId === currentPage.id)
    : [];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleImageFileChange}
      />

      {/* Top Editor Tool Strip */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 border-b border-[var(--pm-hairline-soft)] bg-[var(--pm-canvas)] px-3 sm:px-4 py-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
          {toolButtons.map((btn) => {
            const Icon = btn.icon;
            const active = tool === btn.id;
            return (
              <button
                key={btn.id}
                onClick={() => {
                  if (btn.action) btn.action();
                  else setTool(btn.id);
                  setEditingTextId(null);
                }}
                title={btn.label}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 py-2 sm:py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[#08872b] text-white'
                    : 'text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-fill)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="sm:hidden xl:inline">{btn.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2">
          <div className="flex items-center rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-pill)] p-0.5">
            <button
              onClick={undo}
              disabled={history.length === 0}
              className="rounded-[4px] p-1.5 text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-fill)] disabled:opacity-30"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={future.length === 0}
              className="rounded-[4px] p-1.5 text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-fill)] disabled:opacity-30"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-pill)] px-1 py-0.5">
            <button
              onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
              className="rounded-[4px] p-1 text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-fill)]"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-11 text-center font-mono text-[11px] text-[var(--pm-ink-body)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
              className="rounded-[4px] p-1 text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-fill)]"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={fitToWidth}
              className="ml-0.5 rounded-[4px] px-1.5 py-0.5 text-[10px] font-medium text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-fill)] hover:text-[var(--pm-ink)]"
              title="Fit page width"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleExportOrApply(true)}
              disabled={saving}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-2.5 sm:px-3 text-xs font-medium text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
              Apply
            </button>
            <button
              onClick={() => handleExportOrApply(false)}
              disabled={saving}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[#08872b] px-3 sm:px-3.5 text-xs font-medium text-white hover:bg-[#0d6731] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Export'}
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Style & Page Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pm-hairline-soft)] bg-[var(--pm-surface-pill)] px-4 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Colors */}
          <div className="flex items-center gap-1.5">
            <span className="text-[var(--pm-ink-muted)]">Color:</span>
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => {
                  setStrokeColor(c);
                  if (selectedAnn) {
                    commitAnnotations((prev) =>
                      prev.map((a) =>
                        a.id === selectedAnn.id
                          ? a.type === 'text' || a.type === 'stamp'
                            ? { ...a, color: c }
                            : a.type === 'path' || a.type === 'shape'
                              ? { ...a, strokeColor: c }
                              : a
                          : a
                      )
                    );
                  }
                }}
                className={`h-4 w-4 rounded-full border ${
                  strokeColor === c ? 'border-[var(--pm-ink)] scale-125 ring-1 ring-[var(--pm-ink)]/25' : 'border-[var(--pm-hairline-strong)]'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <input
              type="color"
              value={strokeColor}
              onChange={(e) => setStrokeColor(e.target.value)}
              className="h-5 w-5 cursor-pointer bg-transparent"
              title="Custom color"
            />
          </div>

          {(tool === 'text' || selectedAnn?.type === 'text') && (
            <div className="flex items-center gap-1.5 border-l border-[var(--pm-hairline)] pl-3">
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value as AnnotationFont)}
                className="rounded-[4px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-2 py-0.5 text-xs text-[var(--pm-ink)]"
              >
                <option value="Helvetica">Helvetica</option>
                <option value="TimesRoman">Times Roman</option>
                <option value="Courier">Courier Mono</option>
              </select>
              <input
                type="number"
                min={8}
                max={64}
                value={fontSize}
                onChange={(e) => setFontSize(Math.max(8, parseInt(e.target.value, 10) || 14))}
                className="w-12 rounded-[4px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-1.5 py-0.5 font-mono text-xs text-[var(--pm-ink)]"
              />
              <button
                onClick={() => setFontBold((b) => !b)}
                className={`rounded-[4px] p-1 ${fontBold ? 'bg-[#08872b] text-white' : 'text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-hover)]'}`}
                title="Bold"
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setFontItalic((i) => !i)}
                className={`rounded-[4px] p-1 ${fontItalic ? 'bg-[#08872b] text-white' : 'text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-hover)]'}`}
                title="Italic"
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setFillColor((f) => (f === 'transparent' ? '#ffffff' : 'transparent'))}
                className={`rounded-[4px] px-2 py-0.5 text-[11px] ${
                  fillColor !== 'transparent'
                    ? 'bg-[#08872b] text-white font-medium'
                    : 'text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-hover)]'
                }`}
                title="Toggle white text box backdrop"
              >
                Box Fill
              </button>
            </div>
          )}

          {tool === 'stamp' && (
            <div className="flex items-center gap-1.5 border-l border-[var(--pm-hairline)] pl-3">
              {STAMPS.map((s) => (
                <button
                  key={s.label}
                  onClick={() => setActiveStamp(s)}
                  className={`rounded-[4px] px-2 py-0.5 text-[10px] font-bold tracking-wider border transition ${
                    activeStamp.label === s.label
                      ? 'border-black bg-[var(--pm-canvas)]'
                      : 'border-[var(--pm-hairline)] bg-[var(--pm-canvas)] opacity-75 hover:opacity-100'
                  }`}
                  style={{ color: s.color }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {(tool === 'pen' ||
            tool === 'highlighter' ||
            tool === 'rect' ||
            tool === 'ellipse' ||
            tool === 'line' ||
            tool === 'arrow') && (
            <div className="flex items-center gap-2 border-l border-[var(--pm-hairline)] pl-3">
              <span className="text-[var(--pm-ink-muted)]">Stroke:</span>
              <input
                type="range"
                min={1}
                max={14}
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(parseInt(e.target.value, 10))}
                className="w-20 accent-[#08872b]"
              />
              <span className="font-mono text-[var(--pm-ink-body)]">{strokeWidth}pt</span>
              <span className="text-[var(--pm-ink-muted)] ml-1">Opacity:</span>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.1}
                value={opacity}
                onChange={(e) => setOpacity(parseFloat(e.target.value))}
                className="w-16 accent-[#08872b]"
              />
            </div>
          )}
        </div>

        {/* Active Page Quick Actions & Mobile Page Switcher */}
        <div className="flex flex-wrap items-center gap-1">
          <div className="flex items-center rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)] p-0.5 mr-1">
            <button
              onClick={() => {
                setSelectedPageIdx((i) => Math.max(0, i - 1));
                setSelectedAnnId(null);
                setEditingTextId(null);
              }}
              disabled={selectedPageIdx <= 0}
              className="rounded-[4px] p-1 text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-fill)] disabled:opacity-30"
              title="Previous page"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[var(--pm-ink-body)] font-mono text-[11px]">
              Pg {selectedPageIdx + 1}/{pagePlan.length}
            </span>
            <button
              onClick={() => {
                setSelectedPageIdx((i) => Math.min(pagePlan.length - 1, i + 1));
                setSelectedAnnId(null);
                setEditingTextId(null);
              }}
              disabled={selectedPageIdx >= pagePlan.length - 1}
              className="rounded-[4px] p-1 text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-fill)] disabled:opacity-30"
              title="Next page"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            onClick={() => rotateCurrentPage(-90)}
            className="rounded-[4px] p-1 text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-hover)] hover:text-[var(--pm-ink)]"
            title="Rotate page left"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => rotateCurrentPage(90)}
            className="rounded-[4px] p-1 text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-hover)] hover:text-[var(--pm-ink)]"
            title="Rotate page right"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={duplicateCurrentPage}
            className="rounded-[4px] p-1 text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-hover)] hover:text-[var(--pm-ink)]"
            title="Duplicate page"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={insertBlankPage}
            className="rounded-[4px] p-1 text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-hover)] hover:text-[var(--pm-ink)]"
            title="Insert blank page after"
          >
            <FilePlus className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={deleteCurrentPage}
            className="rounded-[4px] p-1 text-[var(--pm-ink-muted)] hover:bg-rose-100 hover:text-[var(--pm-danger-text)]"
            title="Delete current page"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          {selectedAnnId && (
            <button
              onClick={() => {
                commitAnnotations((prev) => prev.filter((a) => a.id !== selectedAnnId));
                setSelectedAnnId(null);
              }}
              className="ml-2 inline-flex items-center gap-1 rounded-[4px] border border-[var(--pm-danger-border)] bg-[var(--pm-danger-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--pm-danger-text)] hover:bg-rose-100"
            >
              <Trash2 className="h-3 w-3" /> Delete Selected
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace: Page Thumbnails + Interactive Stage */}
      <div className="flex flex-1 overflow-hidden">
        {/* Thumbnail Strip */}
        <aside className="hidden sm:flex w-44 shrink-0 flex-col gap-3 overflow-y-auto border-r border-[var(--pm-hairline-soft)] bg-[var(--pm-surface-soft)] p-3">
          {pagePlan.map((p, idx) => {
            const active = idx === selectedPageIdx;
            const annCount = annotations.filter((a) => a.pageId === p.id).length;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedPageIdx(idx);
                  setSelectedAnnId(null);
                  setEditingTextId(null);
                }}
                className={`group flex flex-col items-center rounded-[6px] border p-2 transition ${
                  active
                    ? 'border-[#08872b] bg-[var(--pm-accent-wash)]'
                    : 'border-[var(--pm-hairline)] bg-[var(--pm-canvas)] hover:border-[var(--pm-hairline-strong)]'
                }`}
              >
                <div className="overflow-hidden border border-[var(--pm-hairline-soft)]">
                  <PdfPageCanvas
                    pdfDoc={pdfJsDoc}
                    pageNumber={p.sourcePageIndex >= 0 ? p.sourcePageIndex + 1 : 0}
                    scale={0.18}
                    extraRotation={p.rotation}
                  />
                </div>
                <div className="mt-1.5 flex w-full items-center justify-between px-1 text-[10px] font-mono text-[var(--pm-ink-muted)]">
                  <span>Pg {idx + 1}</span>
                  {annCount > 0 && (
                    <span className="rounded-full bg-[var(--pm-accent-wash)] px-1.5 text-[var(--pm-accent-text)] font-medium">
                      {annCount}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Central Canvas Viewport (Graph-Paper Engineering Tray) */}
        <div ref={viewportRef} className="relative flex-1 overflow-auto bg-graph-paper p-3 sm:p-6 md:p-10">
          <div className="flex min-h-full items-start justify-center">
            {currentPage && (
              <EditorPageStage
                pdfJsDoc={pdfJsDoc}
                pagePlanItem={currentPage}
                zoom={zoom}
                tool={tool}
                annotations={currentPageAnnotations}
                selectedAnnId={selectedAnnId}
                editingTextId={editingTextId}
                strokeColor={strokeColor}
                fillColor={fillColor}
                strokeWidth={strokeWidth}
                opacity={opacity}
                fontFamily={fontFamily}
                fontSize={fontSize}
                fontBold={fontBold}
                fontItalic={fontItalic}
                activeStamp={activeStamp}
                onSelectAnn={setSelectedAnnId}
                onSetEditingText={setEditingTextId}
                onAddAnn={(ann) => {
                  commitAnnotations((prev) => [...prev, ann]);
                  setSelectedAnnId(ann.id);
                  if (ann.type === 'text') {
                    setEditingTextId(ann.id);
                    setTool('select');
                  } else if (ann.type === 'stamp') {
                    setTool('select');
                  }
                }}
                onUpdateAnn={(id, patch, recordHistory) => {
                  if (recordHistory) {
                    commitAnnotations((prev) =>
                      prev.map((a) => (a.id === id ? ({ ...a, ...patch } as PdfAnnotation) : a))
                    );
                  } else {
                    setAnnotations((prev) =>
                      prev.map((a) => (a.id === id ? ({ ...a, ...patch } as PdfAnnotation) : a))
                    );
                  }
                }}
              />
            )}
          </div>

          {toast && (
            <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 z-40 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)] px-4 py-2.5 text-center sm:text-left text-xs font-medium text-[var(--pm-ink)] shadow-lg">
              {toast}
            </div>
          )}
        </div>
      </div>

      <SignatureModal
        open={sigModalOpen}
        onClose={() => setSigModalOpen(false)}
        onInsert={(dataUrl) => insertImageOnCurrentPage(dataUrl, 'image/png', true)}
      />
    </div>
  );
};

interface EditorPageStageProps {
  pdfJsDoc: PDFDocumentProxy | null;
  pagePlanItem: PagePlanItem;
  zoom: number;
  tool: EditorToolMode;
  annotations: PdfAnnotation[];
  selectedAnnId: string | null;
  editingTextId: string | null;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
  fontFamily: AnnotationFont;
  fontSize: number;
  fontBold: boolean;
  fontItalic: boolean;
  activeStamp: { label: string; color: string };
  onSelectAnn: (id: string | null) => void;
  onSetEditingText: (id: string | null) => void;
  onAddAnn: (ann: PdfAnnotation) => void;
  onUpdateAnn: (id: string, patch: Partial<PdfAnnotation>, recordHistory: boolean) => void;
}

const EditorPageStage: React.FC<EditorPageStageProps> = ({
  pdfJsDoc,
  pagePlanItem,
  zoom,
  tool,
  annotations,
  selectedAnnId,
  editingTextId,
  strokeColor,
  fillColor,
  strokeWidth,
  opacity,
  fontFamily,
  fontSize,
  fontBold,
  fontItalic,
  activeStamp,
  onSelectAnn,
  onSetEditingText,
  onAddAnn,
  onUpdateAnn,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [dims, setDims] = useState({ width: 595 * zoom, height: 842 * zoom });

  const [draftPath, setDraftPath] = useState<PathPoint[] | null>(null);
  const [draftShape, setDraftShape] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const dragStateRef = useRef<{
    kind: 'move' | 'resize';
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origX2?: number;
    origY2?: number;
  } | null>(null);

  const getNormPoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    // Ignore if clicking inside an annotation handle/textarea
    if (target.closest('[data-ann-interactive="true"]')) return;

    onSetEditingText(null);
    const pt = getNormPoint(e.clientX, e.clientY);

    if (tool === 'select') {
      onSelectAnn(null);
      return;
    }

    if (tool === 'text') {
      const ann: TextAnnotation = {
        id: crypto.randomUUID(),
        pageId: pagePlanItem.id,
        type: 'text',
        x: Math.min(0.75, pt.x),
        y: Math.min(0.9, pt.y),
        width: 0.24,
        height: 0.06,
        opacity,
        text: 'Type text...',
        fontSize,
        fontFamily,
        color: strokeColor === '#ffffff' ? '#111827' : strokeColor,
        backgroundColor: fillColor,
        bold: fontBold,
        italic: fontItalic,
      };
      onAddAnn(ann);
      return;
    }

    if (tool === 'stamp') {
      const ann: StampAnnotation = {
        id: crypto.randomUUID(),
        pageId: pagePlanItem.id,
        type: 'stamp',
        x: Math.max(0, Math.min(0.76, pt.x - 0.12)),
        y: Math.max(0, Math.min(0.92, pt.y - 0.035)),
        width: 0.24,
        height: 0.07,
        opacity: 0.9,
        label: activeStamp.label,
        color: activeStamp.color,
      };
      onAddAnn(ann);
      return;
    }

    if (tool === 'pen' || tool === 'highlighter') {
      stageRef.current?.setPointerCapture(e.pointerId);
      setDraftPath([pt]);
      return;
    }

    if (
      tool === 'rect' ||
      tool === 'ellipse' ||
      tool === 'line' ||
      tool === 'arrow' ||
      tool === 'whiteout'
    ) {
      stageRef.current?.setPointerCapture(e.pointerId);
      setDraftShape({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getNormPoint(e.clientX, e.clientY);

    if (dragStateRef.current) {
      const d = dragStateRef.current;
      const dx = pt.x - d.startX;
      const dy = pt.y - d.startY;
      if (d.kind === 'move') {
        const nextX = Math.max(0, Math.min(1 - d.origW, d.origX + dx));
        const nextY = Math.max(0, Math.min(1 - d.origH, d.origY + dy));
        if (d.origX2 !== undefined && d.origY2 !== undefined) {
          onUpdateAnn(
            d.id,
            {
              x: d.origX + dx,
              y: d.origY + dy,
              x2: d.origX2 + dx,
              y2: d.origY2 + dy,
            } as Partial<ShapeAnnotation>,
            false
          );
        } else {
          onUpdateAnn(d.id, { x: nextX, y: nextY }, false);
        }
      } else {
        const nextW = Math.max(0.03, Math.min(1 - d.origX, d.origW + dx));
        const nextH = Math.max(0.025, Math.min(1 - d.origY, d.origH + dy));
        onUpdateAnn(d.id, { width: nextW, height: nextH }, false);
      }
      return;
    }

    if (draftPath) {
      setDraftPath((prev) => {
        if (!prev) return prev;
        const last = prev[prev.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) < 0.003) return prev;
        return [...prev, pt];
      });
      return;
    }

    if (draftShape) {
      setDraftShape((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
    }
  };

  const handleStagePointerUp = () => {
    if (dragStateRef.current) {
      const d = dragStateRef.current;
      dragStateRef.current = null;
      // Record final position in undo history cleanly
      const ann = annotations.find((a) => a.id === d.id);
      if (ann) {
        onUpdateAnn(d.id, ann, true);
      }
      return;
    }

    if (draftPath) {
      if (draftPath.length >= 2) {
        const xs = draftPath.map((p) => p.x);
        const ys = draftPath.map((p) => p.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);

        const ann: PathAnnotation = {
          id: crypto.randomUUID(),
          pageId: pagePlanItem.id,
          type: 'path',
          x: minX,
          y: minY,
          width: Math.max(0.01, maxX - minX),
          height: Math.max(0.01, maxY - minY),
          opacity: tool === 'highlighter' ? 0.36 : opacity,
          points: draftPath,
          strokeColor: tool === 'highlighter' ? '#facc15' : strokeColor,
          strokeWidth,
          isHighlighter: tool === 'highlighter',
        };
        onAddAnn(ann);
      }
      setDraftPath(null);
      return;
    }

    if (draftShape) {
      const { x1, y1, x2, y2 } = draftShape;
      const w = Math.abs(x2 - x1);
      const h = Math.abs(y2 - y1);
      if (w > 0.01 || h > 0.01) {
        const isLine = tool === 'line' || tool === 'arrow';
        const ann: ShapeAnnotation = {
          id: crypto.randomUUID(),
          pageId: pagePlanItem.id,
          type: 'shape',
          shapeKind: tool as ShapeAnnotation['shapeKind'],
          x: isLine ? x1 : Math.min(x1, x2),
          y: isLine ? y1 : Math.min(y1, y2),
          width: Math.max(0.01, w),
          height: Math.max(0.01, h),
          x2: isLine ? x2 : undefined,
          y2: isLine ? y2 : undefined,
          opacity: tool === 'whiteout' ? 1 : opacity,
          strokeColor: tool === 'whiteout' ? '#ffffff' : strokeColor,
          fillColor: tool === 'whiteout' ? '#ffffff' : fillColor === 'transparent' ? undefined : fillColor,
          strokeWidth,
        };
        onAddAnn(ann);
      }
      setDraftShape(null);
    }
  };

  const cursorClass =
    tool === 'select'
      ? 'cursor-default'
      : tool === 'text'
        ? 'cursor-text'
        : 'cursor-crosshair';

  return (
    <div
      ref={stageRef}
      role="application"
      aria-label="Interactive PDF Page Canvas"
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      className={`relative select-none border border-[var(--pm-hairline-strong)] shadow-sm ${
        tool !== 'select' ? 'touch-none' : ''
      } ${cursorClass}`}
      style={{ width: dims.width, height: dims.height }}
    >
      <PdfPageCanvas
        pdfDoc={pdfJsDoc}
        pageNumber={pagePlanItem.sourcePageIndex >= 0 ? pagePlanItem.sourcePageIndex + 1 : 0}
        scale={zoom}
        extraRotation={pagePlanItem.rotation}
        onRendered={setDims}
      />

      {/* Vector SVG Layer for Paths & Shapes */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox={`0 0 ${dims.width} ${dims.height}`}
      >
        {annotations.map((ann) => {
          if (ann.type === 'path') {
            const pts = ann.points
              .map((p) => `${p.x * dims.width},${p.y * dims.height}`)
              .join(' ');
            const sw = (ann.isHighlighter ? ann.strokeWidth * 3.5 : ann.strokeWidth) * zoom;
            return (
              <polyline
                key={ann.id}
                points={pts}
                fill="none"
                stroke={ann.strokeColor}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={ann.opacity}
              />
            );
          }

          if (ann.type === 'shape') {
            const x = ann.x * dims.width;
            const y = ann.y * dims.height;
            const w = ann.width * dims.width;
            const h = ann.height * dims.height;
            const sw = ann.strokeWidth * zoom;

            if (ann.shapeKind === 'line' || ann.shapeKind === 'arrow') {
              const x2 = (ann.x2 ?? ann.x + ann.width) * dims.width;
              const y2 = (ann.y2 ?? ann.y + ann.height) * dims.height;
              const angle = Math.atan2(y2 - y, x2 - x);
              const head = Math.max(10, ann.strokeWidth * 4) * zoom;
              const spread = Math.PI / 6;
              return (
                <g key={ann.id} opacity={ann.opacity}>
                  <line
                    x1={x}
                    y1={y}
                    x2={x2}
                    y2={y2}
                    stroke={ann.strokeColor}
                    strokeWidth={sw}
                    strokeLinecap="round"
                  />
                  {ann.shapeKind === 'arrow' && (
                    <>
                      <line
                        x1={x2}
                        y1={y2}
                        x2={x2 - head * Math.cos(angle - spread)}
                        y2={y2 - head * Math.sin(angle - spread)}
                        stroke={ann.strokeColor}
                        strokeWidth={sw}
                        strokeLinecap="round"
                      />
                      <line
                        x1={x2}
                        y1={y2}
                        x2={x2 - head * Math.cos(angle + spread)}
                        y2={y2 - head * Math.sin(angle + spread)}
                        stroke={ann.strokeColor}
                        strokeWidth={sw}
                        strokeLinecap="round"
                      />
                    </>
                  )}
                </g>
              );
            }

            if (ann.shapeKind === 'ellipse') {
              return (
                <ellipse
                  key={ann.id}
                  cx={x + w / 2}
                  cy={y + h / 2}
                  rx={w / 2}
                  ry={h / 2}
                  stroke={ann.strokeColor}
                  strokeWidth={sw}
                  fill={ann.fillColor ?? 'none'}
                  opacity={ann.opacity}
                />
              );
            }

            return (
              <rect
                key={ann.id}
                x={x}
                y={y}
                width={w}
                height={h}
                stroke={ann.shapeKind === 'whiteout' ? 'none' : ann.strokeColor}
                strokeWidth={ann.shapeKind === 'whiteout' ? 0 : sw}
                fill={ann.shapeKind === 'whiteout' ? '#ffffff' : (ann.fillColor ?? 'none')}
                opacity={ann.opacity}
              />
            );
          }
          return null;
        })}

        {/* Live Draft Path */}
        {draftPath && draftPath.length > 1 && (
          <polyline
            points={draftPath.map((p) => `${p.x * dims.width},${p.y * dims.height}`).join(' ')}
            fill="none"
            stroke={tool === 'highlighter' ? '#facc15' : strokeColor}
            strokeWidth={(tool === 'highlighter' ? strokeWidth * 3.5 : strokeWidth) * zoom}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={tool === 'highlighter' ? 0.36 : opacity}
          />
        )}

        {/* Live Draft Shape */}
        {draftShape && (
          <>
            {tool === 'line' || tool === 'arrow' ? (
              <line
                x1={draftShape.x1 * dims.width}
                y1={draftShape.y1 * dims.height}
                x2={draftShape.x2 * dims.width}
                y2={draftShape.y2 * dims.height}
                stroke={strokeColor}
                strokeWidth={strokeWidth * zoom}
                strokeLinecap="round"
              />
            ) : tool === 'ellipse' ? (
              <ellipse
                cx={((draftShape.x1 + draftShape.x2) / 2) * dims.width}
                cy={((draftShape.y1 + draftShape.y2) / 2) * dims.height}
                rx={(Math.abs(draftShape.x2 - draftShape.x1) / 2) * dims.width}
                ry={(Math.abs(draftShape.y2 - draftShape.y1) / 2) * dims.height}
                stroke={strokeColor}
                strokeWidth={strokeWidth * zoom}
                fill="none"
              />
            ) : (
              <rect
                x={Math.min(draftShape.x1, draftShape.x2) * dims.width}
                y={Math.min(draftShape.y1, draftShape.y2) * dims.height}
                width={Math.abs(draftShape.x2 - draftShape.x1) * dims.width}
                height={Math.abs(draftShape.y2 - draftShape.y1) * dims.height}
                stroke={tool === 'whiteout' ? '#94a3b8' : strokeColor}
                strokeDasharray={tool === 'whiteout' ? '4 4' : undefined}
                strokeWidth={strokeWidth * zoom}
                fill={tool === 'whiteout' ? 'rgba(255,255,255,0.85)' : 'none'}
              />
            )}
          </>
        )}
      </svg>

      {/* Interactive Selection, Text, Image & Stamp Boxes */}
      {annotations.map((ann) => {
        const isSelected = ann.id === selectedAnnId;
        const left = ann.x * dims.width;
        const top = ann.y * dims.height;
        const width = ann.width * dims.width;
        const height = ann.height * dims.height;

        const boxLeft =
          ann.type === 'shape' && (ann.shapeKind === 'line' || ann.shapeKind === 'arrow')
            ? Math.min(ann.x, ann.x2 ?? ann.x) * dims.width
            : left;
        const boxTop =
          ann.type === 'shape' && (ann.shapeKind === 'line' || ann.shapeKind === 'arrow')
            ? Math.min(ann.y, ann.y2 ?? ann.y) * dims.height
            : top;

        return (
          <div
            key={`box-${ann.id}`}
            data-ann-interactive="true"
            onPointerDown={(e) => {
              if (tool !== 'select') return;
              e.stopPropagation();
              onSelectAnn(ann.id);
              const pt = getNormPoint(e.clientX, e.clientY);
              dragStateRef.current = {
                kind: 'move',
                id: ann.id,
                startX: pt.x,
                startY: pt.y,
                origX: ann.x,
                origY: ann.y,
                origW: ann.width,
                origH: ann.height,
                origX2: ann.type === 'shape' ? ann.x2 : undefined,
                origY2: ann.type === 'shape' ? ann.y2 : undefined,
              };
            }}
            onDoubleClick={(e) => {
              if (ann.type === 'text') {
                e.stopPropagation();
                onSetEditingText(ann.id);
              }
            }}
            style={{
              left: boxLeft,
              top: boxTop,
              width: Math.max(20, width),
              height: Math.max(20, height),
            }}
            className={`absolute ${
              tool === 'select' ? 'pointer-events-auto cursor-move touch-none' : 'pointer-events-none'
            } ${
              isSelected
                ? 'ring-2 ring-[#08872b] ring-offset-1 ring-offset-transparent'
                : ann.type === 'text'
                  ? 'hover:ring-1 hover:ring-[#08872b]/60'
                  : ''
            }`}
          >
            {ann.type === 'text' && (
              <>
                {editingTextId === ann.id ? (
                  <textarea
                    autoFocus
                    value={ann.text}
                    onChange={(e) => onUpdateAnn(ann.id, { text: e.target.value }, false)}
                    onBlur={() => {
                      onUpdateAnn(ann.id, { text: ann.text }, true);
                      onSetEditingText(null);
                    }}
                    style={{
                      fontSize: ann.fontSize * zoom,
                      color: ann.color,
                      backgroundColor:
                        ann.backgroundColor && ann.backgroundColor !== 'transparent'
                          ? ann.backgroundColor
                          : 'rgba(255,255,255,0.85)',
                      fontFamily:
                        ann.fontFamily === 'TimesRoman'
                          ? 'Georgia, serif'
                          : ann.fontFamily === 'Courier'
                            ? 'monospace'
                            : 'sans-serif',
                      fontWeight: ann.bold ? 700 : 400,
                      fontStyle: ann.italic ? 'italic' : 'normal',
                    }}
                    className="h-full w-full resize-none border border-[#08872b] p-1 leading-tight outline-none"
                  />
                ) : (
                  <div
                    style={{
                      fontSize: ann.fontSize * zoom,
                      color: ann.color,
                      backgroundColor:
                        ann.backgroundColor && ann.backgroundColor !== 'transparent'
                          ? ann.backgroundColor
                          : 'transparent',
                      fontFamily:
                        ann.fontFamily === 'TimesRoman'
                          ? 'Georgia, serif'
                          : ann.fontFamily === 'Courier'
                            ? 'monospace'
                            : 'sans-serif',
                      fontWeight: ann.bold ? 700 : 400,
                      fontStyle: ann.italic ? 'italic' : 'normal',
                      opacity: ann.opacity,
                    }}
                    className="h-full w-full whitespace-pre-wrap p-1 leading-tight"
                  >
                    {ann.text}
                  </div>
                )}
              </>
            )}

            {ann.type === 'image' && (
              <img
                src={ann.dataUrl}
                alt="Inserted annotation"
                draggable={false}
                className="h-full w-full object-contain pointer-events-none"
                style={{ opacity: ann.opacity }}
              />
            )}

            {ann.type === 'stamp' && (
              <div
                style={{
                  borderColor: ann.color,
                  color: ann.color,
                  backgroundColor: `${ann.color}14`,
                  opacity: ann.opacity,
                  fontSize: Math.max(10, Math.min(18, height * 0.46)),
                }}
                className="flex h-full w-full items-center justify-center border-2 font-bold tracking-widest"
              >
                {ann.label}
              </div>
            )}

            {/* Resize handle */}
            {isSelected &&
              tool === 'select' &&
              ann.type !== 'path' &&
              !(ann.type === 'shape' && (ann.shapeKind === 'line' || ann.shapeKind === 'arrow')) && (
                <div
                  data-ann-interactive="true"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const pt = getNormPoint(e.clientX, e.clientY);
                    dragStateRef.current = {
                      kind: 'resize',
                      id: ann.id,
                      startX: pt.x,
                      startY: pt.y,
                      origX: ann.x,
                      origY: ann.y,
                      origW: ann.width,
                      origH: ann.height,
                    };
                  }}
                  className="absolute -bottom-2 -right-2 sm:-bottom-1.5 sm:-right-1.5 h-5 w-5 sm:h-3.5 sm:w-3.5 cursor-nwse-resize touch-none rounded-sm border border-white bg-[#08872b] shadow"
                />
              )}
          </div>
        );
      })}
    </div>
  );
};
