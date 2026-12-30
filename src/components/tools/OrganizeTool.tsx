import React, { useEffect, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Copy,
  Download,
  FilePlus,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { LoadedPdf, PagePlanItem } from '../../types/pdf';
import { downloadPdfBytes, formatBytes, organizePdf } from '../../lib/pdfEngine';
import { PdfPageCanvas } from '../shared/PdfPageCanvas';
import { Dropzone } from '../shared/Dropzone';

interface OrganizeToolProps {
  activePdf: LoadedPdf | null;
  pdfJsDoc: PDFDocumentProxy | null;
  onUploadPdf: (files: File[]) => void;
  onLoadSample: () => void;
  onApplyToActive: (bytes: Uint8Array, name: string) => void;
}

function buildInitialPlan(pageCount: number): PagePlanItem[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    id: `org-${i}-${crypto.randomUUID().slice(0, 6)}`,
    sourcePageIndex: i,
    rotation: 0,
  }));
}

export const OrganizeTool: React.FC<OrganizeToolProps> = ({
  activePdf,
  pdfJsDoc,
  onUploadPdf,
  onLoadSample,
  onApplyToActive,
}) => {
  const [plan, setPlan] = useState<PagePlanItem[]>(() =>
    activePdf ? buildInitialPlan(activePdf.pageCount) : []
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activePdf) {
      setPlan(buildInitialPlan(activePdf.pageCount));
      setError(null);
    } else {
      setPlan([]);
    }
  }, [activePdf?.id]);

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Dropzone
          title="Load a PDF to Rotate, Reorder & Organize Pages"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const rotateOne = (id: string, delta: 90 | -90 | 180) => {
    setPlan((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              rotation: (((item.rotation + delta) % 360 + 360) % 360) as 0 | 90 | 180 | 270,
            }
          : item
      )
    );
  };

  const rotateAll = (delta: 90 | -90) => {
    setPlan((prev) =>
      prev.map((item) => ({
        ...item,
        rotation: (((item.rotation + delta) % 360 + 360) % 360) as 0 | 90 | 180 | 270,
      }))
    );
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= plan.length) return;
    setPlan((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const duplicatePage = (idx: number) => {
    const src = plan[idx];
    const copy: PagePlanItem = {
      ...src,
      id: `dup-${crypto.randomUUID().slice(0, 8)}`,
    };
    setPlan((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
  };

  const insertBlankAfter = (idx: number) => {
    const blank: PagePlanItem = {
      id: `blank-${crypto.randomUUID().slice(0, 8)}`,
      sourcePageIndex: -1,
      rotation: 0,
    };
    setPlan((prev) => [...prev.slice(0, idx + 1), blank, ...prev.slice(idx + 1)]);
  };

  const deletePage = (id: string) => {
    if (plan.length <= 1) {
      setError('A PDF must keep at least 1 page.');
      return;
    }
    setError(null);
    setPlan((prev) => prev.filter((p) => p.id !== id));
  };

  const reverseAll = () => {
    setPlan((prev) => [...prev].reverse());
  };

  const resetAll = () => {
    setError(null);
    setPlan(buildInitialPlan(activePdf.pageCount));
  };

  const handleSave = async (applyActive: boolean) => {
    setError(null);
    setSaving(true);
    try {
      const bytes = await organizePdf(activePdf.bytes, plan);
      if (applyActive) {
        onApplyToActive(bytes, activePdf.name);
      } else {
        const outName = activePdf.name.replace(/\.pdf$/i, '') + '_organized.pdf';
        downloadPdfBytes(bytes, outName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to organize PDF');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-zinc-100">Organize, Rotate & Reorder Pages</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Drag cards to reorder, rotate pages individually or all at once, duplicate, delete, or insert blank pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => rotateAll(-90)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-700"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Rotate All Left
          </button>
          <button
            onClick={() => rotateAll(90)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-700"
          >
            <RotateCw className="h-3.5 w-3.5" /> Rotate All Right
          </button>
          <button
            onClick={reverseAll}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-700"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Reverse Order
          </button>
          <button
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-400 ring-1 ring-zinc-800 hover:text-zinc-200"
          >
            <Undo2 className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {plan.map((item, idx) => (
          <div
            key={item.id}
            draggable
            onDragStart={() => setDragIndex(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex === null || dragIndex === idx) return;
              setPlan((prev) => {
                const next = [...prev];
                const [moved] = next.splice(dragIndex, 1);
                next.splice(idx, 0, moved);
                return next;
              });
              setDragIndex(null);
            }}
            className={`group flex flex-col justify-between rounded-2xl border bg-zinc-900/75 p-3 transition cursor-grab active:cursor-grabbing ${
              dragIndex === idx
                ? 'border-orange-500 opacity-60'
                : 'border-zinc-800 hover:border-zinc-600'
            }`}
          >
            <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">
                #{idx + 1}
              </span>
              <span>
                {item.sourcePageIndex < 0 ? 'Blank' : `Src ${item.sourcePageIndex + 1}`}
                {item.rotation !== 0 ? ` · ${item.rotation}°` : ''}
              </span>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-hidden rounded-xl bg-zinc-950/80 p-2 min-h-[150px]">
              <PdfPageCanvas
                pdfDoc={pdfJsDoc}
                pageNumber={item.sourcePageIndex >= 0 ? item.sourcePageIndex + 1 : 0}
                scale={0.22}
                extraRotation={item.rotation}
                className="shadow"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 border-t border-zinc-800 pt-2">
              <div className="flex items-center gap-0.5">
                <button
                  onClick={() => movePage(idx, -1)}
                  disabled={idx === 0}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                  title="Move earlier"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => movePage(idx, 1)}
                  disabled={idx === plan.length - 1}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                  title="Move later"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  onClick={() => rotateOne(item.id, -90)}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  title="Rotate 90° CCW"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => rotateOne(item.id, 90)}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  title="Rotate 90° CW"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => duplicatePage(idx)}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  title="Duplicate page"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => insertBlankAfter(idx)}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  title="Insert blank page after"
                >
                  <FilePlus className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => deletePage(item.id)}
                  className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400"
                  title="Delete page"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/95 px-5 py-3.5 shadow-2xl backdrop-blur">
        <div className="text-xs text-zinc-400">
          <span className="font-semibold text-zinc-100">{plan.length}</span> output pages · Source{' '}
          <span className="font-mono text-zinc-300">{formatBytes(activePdf.size)}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handleSave(true)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-100 ring-1 ring-zinc-700 hover:bg-zinc-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5 text-orange-400" />
            Apply to Active Workspace
          </button>
          <button
            onClick={() => handleSave(false)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-orange-500 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {saving ? 'Building PDF...' : 'Download Organized PDF'}
          </button>
        </div>
      </div>
    </div>
  );
};
