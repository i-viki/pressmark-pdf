import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Combine,
  Download,
  ExternalLink,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import type { LoadedPdf, MergeItem } from '../../types/pdf';
import {
  downloadPdfBytes,
  formatBytes,
  getPdfPageCount,
  mergePdfs,
} from '../../lib/pdfEngine';
import { Dropzone } from '../shared/Dropzone';

interface MergeToolProps {
  activePdf: LoadedPdf | null;
  onOpenResultInEditor: (bytes: Uint8Array, name: string) => void;
  onLoadSample: () => void;
}

export const MergeTool: React.FC<MergeToolProps> = ({
  activePdf,
  onOpenResultInEditor,
  onLoadSample,
}) => {
  const [items, setItems] = useState<MergeItem[]>(() =>
    activePdf
      ? [
          {
            id: crypto.randomUUID(),
            name: activePdf.name,
            bytes: activePdf.bytes,
            size: activePdf.size,
            pageCount: activePdf.pageCount,
            pageRange: 'all',
          },
        ]
      : []
  );
  const [insertBlankSeparators, setInsertBlankSeparators] = useState(false);
  const [outputName, setOutputName] = useState('merged-document.pdf');
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);

  const handleFiles = async (files: File[]) => {
    setError(null);
    setResultBytes(null);
    const added: MergeItem[] = [];
    for (const file of files) {
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        const count = await getPdfPageCount(buf);
        added.push({
          id: crypto.randomUUID(),
          name: file.name,
          bytes: buf,
          size: buf.length,
          pageCount: count,
          pageRange: 'all',
        });
      } catch (err) {
        setError(`Could not read "${file.name}": ${err instanceof Error ? err.message : 'Invalid PDF'}`);
      }
    }
    if (added.length > 0) {
      setItems((prev) => [...prev, ...added]);
    }
  };

  const addActivePdf = () => {
    if (!activePdf) return;
    setResultBytes(null);
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: activePdf.name,
        bytes: activePdf.bytes,
        size: activePdf.size,
        pageCount: activePdf.pageCount,
        pageRange: 'all',
      },
    ]);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setResultBytes(null);
    setItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const removeItem = (id: string) => {
    setResultBytes(null);
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const updateRange = (id: string, pageRange: string) => {
    setResultBytes(null);
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, pageRange } : it)));
  };

  const handleMerge = async () => {
    setError(null);
    setMerging(true);
    try {
      const bytes = await mergePdfs(items, {
        insertBlankSeparators,
        title: outputName.replace(/\.pdf$/i, ''),
      });
      setResultBytes(bytes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Merge failed');
    } finally {
      setMerging(false);
    }
  };

  const totalInputPages = items.reduce((sum, i) => sum + i.pageCount, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-zinc-100">Merge Multiple PDFs</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Combine multiple PDF files in any order, filter specific page ranges per file, and export as one PDF.
          </p>
        </div>
        {activePdf && (
          <button
            onClick={addActivePdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5 text-orange-400" />
            Add Active PDF ({activePdf.name})
          </button>
        )}
      </div>

      <Dropzone
        multiple
        compact={items.length > 0}
        title="Add PDF files to merge"
        subtitle="Drop multiple PDFs here or click to browse"
        onFiles={handleFiles}
        onLoadSample={items.length === 0 ? onLoadSample : undefined}
      />

      {items.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-2.5 lg:col-span-2">
            <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
              <span>{items.length} file(s) · {totalInputPages} total source pages</span>
              <button
                onClick={() => {
                  setItems([]);
                  setResultBytes(null);
                }}
                className="text-rose-400 hover:text-rose-300"
              >
                Clear list
              </button>
            </div>

            {items.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500/15 text-xs font-mono font-semibold text-orange-300">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <p className="truncate text-sm font-medium text-zinc-100">{item.name}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400 font-mono">
                      {item.pageCount} pages · {formatBytes(item.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-400">Pages:</span>
                    <input
                      type="text"
                      value={item.pageRange}
                      onChange={(e) => updateRange(item.id, e.target.value)}
                      placeholder="all or 1-3,5"
                      className="w-24 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs font-mono text-zinc-200 outline-none focus:border-orange-500"
                    />
                  </div>
                  <button
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === items.length - 1}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-400"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 h-fit">
            <h3 className="text-sm font-semibold text-zinc-100">Merge Options</h3>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Output filename</label>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-orange-500"
              />
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={insertBlankSeparators}
                onChange={(e) => setInsertBlankSeparators(e.target.checked)}
                className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-orange-500"
              />
              <span>Insert a blank separator page between merged documents</span>
            </label>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              onClick={handleMerge}
              disabled={merging || items.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-500 disabled:opacity-50"
            >
              <Combine className="h-4 w-4" />
              {merging ? 'Merging PDFs...' : `Merge ${items.length} PDF${items.length > 1 ? 's' : ''}`}
            </button>

            {resultBytes && (
              <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <p className="text-xs font-medium text-emerald-300">
                  Merged PDF ready ({formatBytes(resultBytes.length)})
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() =>
                      downloadPdfBytes(
                        resultBytes,
                        outputName.endsWith('.pdf') ? outputName : `${outputName}.pdf`
                      )
                    }
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Merged PDF
                  </button>
                  <button
                    onClick={() =>
                      onOpenResultInEditor(
                        resultBytes,
                        outputName.endsWith('.pdf') ? outputName : `${outputName}.pdf`
                      )
                    }
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open in Visual Editor
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
