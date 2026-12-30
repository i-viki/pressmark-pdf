import React, { useState } from 'react';
import { Download, Hash, Save, Stamp } from 'lucide-react';
import type { LoadedPdf, PageNumberOptions, WatermarkOptions } from '../../types/pdf';
import {
  applyWatermarkAndNumbers,
  downloadPdfBytes,
  formatBytes,
} from '../../lib/pdfEngine';
import { Dropzone } from '../shared/Dropzone';

interface WatermarkToolProps {
  activePdf: LoadedPdf | null;
  onUploadPdf: (files: File[]) => void;
  onLoadSample: () => void;
  onApplyToActive: (bytes: Uint8Array, name: string) => void;
}

export const WatermarkTool: React.FC<WatermarkToolProps> = ({
  activePdf,
  onUploadPdf,
  onLoadSample,
  onApplyToActive,
}) => {
  const [watermark, setWatermark] = useState<WatermarkOptions>({
    enabled: true,
    text: 'CONFIDENTIAL',
    fontSize: 48,
    color: '#ef4444',
    opacity: 0.25,
    rotation: -35,
    layout: 'diagonal',
    pageRange: 'all',
  });

  const [pageNumbers, setPageNumbers] = useState<PageNumberOptions>({
    enabled: true,
    format: 'page-n-of-total',
    position: 'bottom-center',
    fontSize: 10,
    color: '#475569',
    startAt: 1,
    margin: 26,
  });

  const [processing, setProcessing] = useState(false);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Dropzone
          title="Load a PDF to Add Watermarks & Page Numbers"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const handleApply = async (applyToActive: boolean) => {
    setError(null);
    setProcessing(true);
    try {
      const out = await applyWatermarkAndNumbers(activePdf.bytes, watermark, pageNumbers);
      if (applyToActive) {
        onApplyToActive(out, activePdf.name);
      } else {
        setResultBytes(out);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply watermark');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-zinc-100">Watermarks & Page Numbers</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Stamp customizable diagonal or tiled watermarks and dynamic page numbering across your PDF.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Watermark Card */}
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stamp className="h-4 w-4 text-orange-400" />
              <h3 className="text-sm font-semibold text-zinc-100">Text Watermark</h3>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={watermark.enabled}
                onChange={(e) => setWatermark((w) => ({ ...w, enabled: e.target.checked }))}
              />
              Enabled
            </label>
          </div>

          <div className={watermark.enabled ? 'space-y-3.5' : 'space-y-3.5 opacity-40 pointer-events-none'}>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Watermark Text</label>
              <input
                type="text"
                value={watermark.text}
                onChange={(e) => setWatermark((w) => ({ ...w, text: e.target.value }))}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Layout</label>
                <select
                  value={watermark.layout}
                  onChange={(e) =>
                    setWatermark((w) => ({
                      ...w,
                      layout: e.target.value as WatermarkOptions['layout'],
                    }))
                  }
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                >
                  <option value="diagonal">Centered Diagonal</option>
                  <option value="center">Centered Horizontal</option>
                  <option value="tiled">3×4 Tiled Grid</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Color</label>
                <div className="flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-1.5">
                  <input
                    type="color"
                    value={watermark.color}
                    onChange={(e) => setWatermark((w) => ({ ...w, color: e.target.value }))}
                    className="h-6 w-8 cursor-pointer bg-transparent"
                  />
                  <span className="text-xs font-mono text-zinc-300">{watermark.color}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-400">Size</span>
                  <span className="font-mono text-zinc-200">{watermark.fontSize} pt</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={96}
                  value={watermark.fontSize}
                  onChange={(e) =>
                    setWatermark((w) => ({ ...w, fontSize: parseInt(e.target.value, 10) }))
                  }
                  className="w-full accent-orange-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-400">Opacity</span>
                  <span className="font-mono text-zinc-200">{Math.round(watermark.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.9}
                  step={0.05}
                  value={watermark.opacity}
                  onChange={(e) =>
                    setWatermark((w) => ({ ...w, opacity: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Apply to pages</label>
              <input
                type="text"
                value={watermark.pageRange}
                onChange={(e) => setWatermark((w) => ({ ...w, pageRange: e.target.value }))}
                placeholder="all or 1-3"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono text-zinc-100"
              />
            </div>
          </div>
        </div>

        {/* Page Numbers Card */}
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-zinc-100">Page Numbers</h3>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pageNumbers.enabled}
                onChange={(e) =>
                  setPageNumbers((p) => ({ ...p, enabled: e.target.checked }))
                }
              />
              Enabled
            </label>
          </div>

          <div className={pageNumbers.enabled ? 'space-y-3.5' : 'space-y-3.5 opacity-40 pointer-events-none'}>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Format</label>
                <select
                  value={pageNumbers.format}
                  onChange={(e) =>
                    setPageNumbers((p) => ({
                      ...p,
                      format: e.target.value as PageNumberOptions['format'],
                    }))
                  }
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                >
                  <option value="page-n-of-total">Page 1 of N</option>
                  <option value="n-of-total">1 / N</option>
                  <option value="page-n">Page 1</option>
                  <option value="n">1</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Position</label>
                <select
                  value={pageNumbers.position}
                  onChange={(e) =>
                    setPageNumbers((p) => ({
                      ...p,
                      position: e.target.value as PageNumberOptions['position'],
                    }))
                  }
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                >
                  <option value="bottom-center">Bottom Center</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="top-center">Top Center</option>
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Start At</label>
                <input
                  type="number"
                  min={1}
                  value={pageNumbers.startAt}
                  onChange={(e) =>
                    setPageNumbers((p) => ({
                      ...p,
                      startAt: Math.max(1, parseInt(e.target.value, 10) || 1),
                    }))
                  }
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Font Size</label>
                <input
                  type="number"
                  min={7}
                  max={24}
                  value={pageNumbers.fontSize}
                  onChange={(e) =>
                    setPageNumbers((p) => ({
                      ...p,
                      fontSize: Math.max(7, parseInt(e.target.value, 10) || 10),
                    }))
                  }
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Color</label>
                <div className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-2 py-1.5">
                  <input
                    type="color"
                    value={pageNumbers.color}
                    onChange={(e) =>
                      setPageNumbers((p) => ({ ...p, color: e.target.value }))
                    }
                    className="h-5 w-7 cursor-pointer bg-transparent"
                  />
                  <span className="text-[11px] font-mono text-zinc-300 truncate">
                    {pageNumbers.color}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/75 px-5 py-4">
        <div className="text-xs text-zinc-400">
          Target: <span className="font-medium text-zinc-200">{activePdf.name}</span> ({activePdf.pageCount} pages)
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => handleApply(true)}
            disabled={processing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-100 ring-1 ring-zinc-700 hover:bg-zinc-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5 text-orange-400" />
            Apply to Active PDF
          </button>
          <button
            onClick={() => handleApply(false)}
            disabled={processing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
          >
            <Stamp className="h-3.5 w-3.5" />
            {processing ? 'Processing...' : 'Generate Watermarked PDF'}
          </button>
          {resultBytes && (
            <button
              onClick={() =>
                downloadPdfBytes(
                  resultBytes,
                  activePdf.name.replace(/\.pdf$/i, '') + '_stamped.pdf'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5" /> Download ({formatBytes(resultBytes.length)})
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
