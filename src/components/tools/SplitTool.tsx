import React, { useMemo, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Archive, Check, Download, ExternalLink, Scissors } from 'lucide-react';
import type { LoadedPdf } from '../../types/pdf';
import {
  bundleFilesAsZip,
  downloadBlob,
  downloadPdfBytes,
  formatBytes,
  parsePageRanges,
  splitPdf,
} from '../../lib/pdfEngine';
import { PdfPageCanvas } from '../shared/PdfPageCanvas';
import { Dropzone } from '../shared/Dropzone';

interface SplitToolProps {
  activePdf: LoadedPdf | null;
  pdfJsDoc: PDFDocumentProxy | null;
  onUploadPdf: (files: File[]) => void;
  onLoadSample: () => void;
  onOpenResultInEditor: (bytes: Uint8Array, name: string) => void;
}

export const SplitTool: React.FC<SplitToolProps> = ({
  activePdf,
  pdfJsDoc,
  onUploadPdf,
  onLoadSample,
  onOpenResultInEditor,
}) => {
  const [mode, setMode] = useState<'extract-single' | 'every-n' | 'individual'>('extract-single');
  const [rangeText, setRangeText] = useState('all');
  const [everyN, setEveryN] = useState(1);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Array<{ name: string; bytes: Uint8Array }>>([]);

  const selectedSet = useMemo(() => {
    if (!activePdf) return new Set<number>();
    return new Set(parsePageRanges(rangeText, activePdf.pageCount));
  }, [rangeText, activePdf]);

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Dropzone
          title="Load a PDF to Split or Extract Pages"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const togglePage = (zeroIndex: number) => {
    const next = new Set(selectedSet);
    if (next.has(zeroIndex)) {
      next.delete(zeroIndex);
    } else {
      next.add(zeroIndex);
    }
    const sorted = Array.from(next).sort((a, b) => a - b);
    setRangeText(sorted.map((i) => i + 1).join(', '));
  };

  const handleSplit = async () => {
    setError(null);
    setRunning(true);
    try {
      const res = await splitPdf(activePdf.bytes, mode, {
        pageRange: rangeText,
        everyN,
        baseName: activePdf.name,
      });
      setResults(res.files);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Split failed');
    } finally {
      setRunning(false);
    }
  };

  const handleDownloadZip = async () => {
    const zipBlob = await bundleFilesAsZip(
      results.map((f) => ({ name: f.name, data: f.bytes }))
    );
    const base = activePdf.name.replace(/\.pdf$/i, '');
    downloadBlob(zipBlob, `${base}_split.zip`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-black">Split & Extract Pages</h2>
          <p className="mt-1 text-sm text-[#58635b]">
            Click pages below or enter ranges (`1-3, 5`), split every N pages, or burst every page into its own PDF.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setRangeText('all')}
            className="rounded-lg bg-[#f0f0f0] px-3 py-1.5 text-xs text-[#1f2328] hover:bg-[#e4e7e5]"
          >
            Select All
          </button>
          <button
            onClick={() => setRangeText('')}
            className="rounded-lg bg-[#f0f0f0] px-3 py-1.5 text-xs text-[#1f2328] hover:bg-[#e4e7e5]"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Page Selector Grid */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[66vh] overflow-y-auto pr-1">
          {Array.from({ length: activePdf.pageCount }, (_, idx) => {
            const selected = selectedSet.has(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => togglePage(idx)}
                className={`group relative flex flex-col items-center rounded-[6px] border p-2.5 transition ${
                  selected
                    ? 'border-[#08872b] bg-[#ebf9f4] ring-1 ring-[#08872b]/30'
                    : 'border-[#d2d9d4] bg-[#f9fbf9] hover:border-[#b6bfb8]'
                }`}
              >
                <div
                  className={`absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                    selected
                      ? 'border-[#08872b] bg-[#08872b] text-white'
                      : 'border-[#b6bfb8] bg-[#f2f5f3] text-transparent'
                  }`}
                >
                  <Check className="h-3 w-3" />
                </div>
                <div className="overflow-hidden rounded-lg shadow">
                  <PdfPageCanvas pdfDoc={pdfJsDoc} pageNumber={idx + 1} scale={0.24} />
                </div>
                <span className="mt-2 text-xs font-mono text-[#1f2328]">Page {idx + 1}</span>
              </button>
            );
          })}
        </div>

        {/* Options Panel */}
        <div className="space-y-4 rounded-[8px] border border-[#d2d9d4] bg-[#f2f5f3] p-5 h-fit">
          <h3 className="text-sm font-semibold text-black">Split Mode</h3>
          <div className="space-y-2">
            {[
              { id: 'extract-single', label: 'Extract selected into 1 PDF' },
              { id: 'every-n', label: 'Split into chunks of N pages' },
              { id: 'individual', label: 'Every selected page as separate PDF' },
            ].map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer items-center gap-2.5 rounded-[6px] border px-3 py-2.5 text-xs transition ${
                  mode === m.id
                    ? 'border-[#08872b] bg-[#ebf9f4] text-black'
                    : 'border-[#d2d9d4] bg-white text-[#58635b] hover:border-[#b6bfb8]'
                }`}
              >
                <input
                  type="radio"
                  name="split-mode"
                  checked={mode === m.id}
                  onChange={() => setMode(m.id as typeof mode)}
                />
                <span>{m.label}</span>
              </label>
            ))}
          </div>

          {mode !== 'every-n' ? (
            <div>
              <label className="block text-xs text-[#58635b] mb-1.5">
                Page range ({selectedSet.size} selected)
              </label>
              <input
                type="text"
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                placeholder="e.g. 1-3, 5, 8-"
                className="w-full rounded-[6px] border border-[#b6bfb8] bg-white px-3 py-2 text-xs font-mono text-black outline-none focus:border-[#08872b]"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs text-[#58635b] mb-1.5">Pages per output PDF</label>
              <input
                type="number"
                min={1}
                max={activePdf.pageCount}
                value={everyN}
                onChange={(e) => setEveryN(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full rounded-[6px] border border-[#b6bfb8] bg-white px-3 py-2 text-xs font-mono text-black outline-none focus:border-[#08872b]"
              />
            </div>
          )}

          {error && (
            <div className="rounded-[6px] border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            onClick={handleSplit}
            disabled={running}
            className="flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#08872b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0d6731] disabled:opacity-50"
          >
            <Scissors className="h-4 w-4" />
            {running ? 'Splitting...' : 'Split PDF'}
          </button>

          {results.length > 0 && (
            <div className="space-y-2.5 rounded-[6px] border border-[#08872b]/40 bg-[#ebf9f4] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0d6731]">
                  {results.length} PDF{results.length > 1 ? 's' : ''} generated
                </span>
                {results.length > 1 && (
                  <button
                    onClick={handleDownloadZip}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#08872b] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0d6731]"
                  >
                    <Archive className="h-3 w-3" /> ZIP All
                  </button>
                )}
              </div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {results.map((file) => (
                  <div
                    key={file.name}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[#1f2328]">{file.name}</p>
                      <p className="text-[10px] font-mono text-[#58635b]">
                        {formatBytes(file.bytes.length)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onOpenResultInEditor(file.bytes, file.name)}
                        className="rounded p-1 text-[#58635b] hover:bg-[#f0f0f0] hover:text-black"
                        title="Open in Editor"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => downloadPdfBytes(file.bytes, file.name)}
                        className="rounded p-1 text-[#08872b] hover:bg-[#0d6731]/20"
                        title="Download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
