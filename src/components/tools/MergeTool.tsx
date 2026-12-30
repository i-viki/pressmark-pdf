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
          <h2 className="text-xl font-bold text-[var(--pm-ink)]">Merge Multiple PDFs</h2>
          <p className="mt-1 text-sm text-[var(--pm-ink-muted)]">
            Combine multiple PDF files in any order, filter specific page ranges per file, and export as one PDF.
          </p>
        </div>
        {activePdf && (
          <button
            onClick={addActivePdf}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--pm-control-fill)] px-3.5 py-2 text-xs font-medium text-[var(--pm-ink-body)] ring-1 ring-[var(--pm-hairline)] hover:bg-[var(--pm-control-hover)]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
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
            <div className="flex items-center justify-between text-xs text-[var(--pm-ink-muted)] px-1">
              <span>{items.length} file(s) · {totalInputPages} total source pages</span>
              <button
                onClick={() => {
                  setItems([]);
                  setResultBytes(null);
                }}
                className="text-[var(--pm-danger-text)] hover:text-[var(--pm-danger-text)]"
              >
                Clear list
              </button>
            </div>

            {items.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--pm-accent-wash)] text-xs font-mono font-semibold text-[var(--pm-accent-deep-text)]">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--pm-ink-muted)]" />
                      <p className="truncate text-sm font-medium text-[var(--pm-ink)]">{item.name}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--pm-ink-muted)] font-mono">
                      {item.pageCount} pages · {formatBytes(item.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[var(--pm-ink-muted)]">Pages:</span>
                    <input
                      type="text"
                      value={item.pageRange}
                      onChange={(e) => updateRange(item.id, e.target.value)}
                      placeholder="all or 1-3,5"
                      className="w-24 rounded-lg border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-2 py-1 text-xs font-mono text-[var(--pm-ink-body)] outline-none focus:border-[#08872b]"
                    />
                  </div>
                  <button
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1.5 text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-fill)] hover:text-[var(--pm-ink)] disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === items.length - 1}
                    className="rounded-lg p-1.5 text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-fill)] hover:text-[var(--pm-ink)] disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="rounded-lg p-1.5 text-[var(--pm-ink-muted)] hover:bg-rose-50 hover:text-[var(--pm-danger-text)]"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4 rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-5 h-fit">
            <h3 className="text-sm font-semibold text-[var(--pm-ink)]">Merge Options</h3>
            <div>
              <label className="block text-xs text-[var(--pm-ink-muted)] mb-1.5">Output filename</label>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="w-full rounded-[6px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-3 py-2 text-xs text-[var(--pm-ink)] outline-none focus:border-[#08872b]"
              />
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[var(--pm-ink-body)]">
              <input
                type="checkbox"
                checked={insertBlankSeparators}
                onChange={(e) => setInsertBlankSeparators(e.target.checked)}
                className="mt-0.5 rounded border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] accent-[#08872b]"
              />
              <span>Insert a blank separator page between merged documents</span>
            </label>

            {error && (
              <div className="rounded-[6px] border border-[var(--pm-danger-border)] bg-[var(--pm-danger-bg)] p-3 text-xs text-[var(--pm-danger-text)]">
                {error}
              </div>
            )}

            <button
              onClick={handleMerge}
              disabled={merging || items.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#08872b] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#0d6731] disabled:opacity-50"
            >
              <Combine className="h-4 w-4" />
              {merging ? 'Merging PDFs...' : `Merge ${items.length} PDF${items.length > 1 ? 's' : ''}`}
            </button>

            {resultBytes && (
              <div className="space-y-2.5 rounded-[6px] border border-[#08872b]/40 bg-[var(--pm-accent-wash)] p-3.5">
                <p className="text-xs font-medium text-[var(--pm-accent-deep-text)]">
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
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-[#08872b] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0d6731]"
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
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--pm-control-fill)] px-3 py-2 text-xs font-medium text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-hover)]"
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
