import React, { useState } from 'react';
import { Archive, Download, Image as ImageIcon } from 'lucide-react';
import type { ImageExportFormat, LoadedPdf, PdfToImageOptions } from '../../types/pdf';
import {
  bundleFilesAsZip,
  downloadBlob,
  exportPdfToImages,
  formatBytes,
} from '../../lib/pdfEngine';
import { Dropzone } from '../shared/Dropzone';

interface PdfToImageToolProps {
  activePdf: LoadedPdf | null;
  onUploadPdf: (files: File[]) => void;
  onLoadSample: () => void;
}

export const PdfToImageTool: React.FC<PdfToImageToolProps> = ({
  activePdf,
  onUploadPdf,
  onLoadSample,
}) => {
  const [options, setOptions] = useState<PdfToImageOptions>({
    format: 'png',
    scale: 2,
    quality: 0.9,
    pageRange: 'all',
  });
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [images, setImages] = useState<
    Array<{
      pageNumber: number;
      name: string;
      blob: Blob;
      dataUrl: string;
      width: number;
      height: number;
    }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Dropzone
          title="Load a PDF to Convert Pages to Images"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const handleExport = async () => {
    setError(null);
    setImages([]);
    setProgress({ current: 0, total: activePdf.pageCount });
    try {
      const res = await exportPdfToImages(activePdf.bytes, options, (current, total) => {
        setProgress({ current, total });
      });
      if (res.length === 0) {
        setError('No pages matched the specified page range.');
      } else {
        setImages(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed');
    } finally {
      setProgress(null);
    }
  };

  const handleDownloadZip = async () => {
    const zipBlob = await bundleFilesAsZip(
      images.map((img) => ({ name: img.name, data: img.blob }))
    );
    const base = activePdf.name.replace(/\.pdf$/i, '');
    downloadBlob(zipBlob, `${base}_images.zip`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-zinc-100">PDF to Images</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Render PDF pages as crisp PNG, JPEG, or WebP images at up to 3x resolution and download individually or as a ZIP.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-5 h-fit">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Image Format</label>
            <div className="grid grid-cols-3 gap-2">
              {(['png', 'jpeg', 'webp'] as ImageExportFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setOptions((o) => ({ ...o, format: fmt }))}
                  className={`rounded-xl border py-2 text-xs font-semibold uppercase transition ${
                    options.format === fmt
                      ? 'border-orange-500 bg-orange-500/15 text-orange-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Resolution / DPI Scale</label>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { scale: 1, label: '1x (72dpi)' },
                { scale: 1.5, label: '1.5x' },
                { scale: 2, label: '2x (144dpi)' },
                { scale: 3, label: '3x (216dpi)' },
              ].map((item) => (
                <button
                  key={item.scale}
                  type="button"
                  onClick={() => setOptions((o) => ({ ...o, scale: item.scale }))}
                  className={`rounded-lg border py-1.5 text-[11px] font-medium transition ${
                    options.scale === item.scale
                      ? 'border-orange-500 bg-orange-500/15 text-orange-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {options.format !== 'png' && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-400">Quality</span>
                <span className="font-mono text-zinc-200">{Math.round(options.quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1}
                step={0.05}
                value={options.quality}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, quality: parseFloat(e.target.value) }))
                }
                className="w-full accent-orange-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">
              Pages to export (total: {activePdf.pageCount})
            </label>
            <input
              type="text"
              value={options.pageRange}
              onChange={(e) => setOptions((o) => ({ ...o, pageRange: e.target.value }))}
              placeholder="all or 1-3, 5"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono text-zinc-100 outline-none focus:border-orange-500"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            onClick={handleExport}
            disabled={progress !== null}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
          >
            <ImageIcon className="h-4 w-4" />
            {progress
              ? `Rendering ${progress.current}/${progress.total}...`
              : 'Convert Pages to Images'}
          </button>

          {images.length > 0 && (
            <button
              onClick={handleDownloadZip}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Archive className="h-4 w-4" />
              Download All {images.length} Images (ZIP)
            </button>
          )}
        </div>

        <div className="lg:col-span-2">
          {images.length === 0 ? (
            <div className="flex h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 text-center p-6">
              <ImageIcon className="h-10 w-10 text-zinc-600 mb-3" />
              <p className="text-sm font-medium text-zinc-300">No rendered images yet</p>
              <p className="mt-1 text-xs text-zinc-500">
                Choose your format and DPI scale, then click Convert Pages to Images.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {images.map((img) => (
                <div
                  key={img.pageNumber}
                  className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3"
                >
                  <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                    <span>Page {img.pageNumber}</span>
                    <span>
                      {img.width}×{img.height}
                    </span>
                  </div>
                  <div className="flex-1 overflow-hidden rounded-xl bg-checkerboard p-1.5 flex items-center justify-center">
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      className="max-h-56 rounded object-contain shadow"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-zinc-800">
                    <span className="text-[11px] font-mono text-zinc-400">
                      {formatBytes(img.blob.size)}
                    </span>
                    <button
                      onClick={() => downloadBlob(img.blob, img.name)}
                      className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-100 hover:bg-orange-600"
                    >
                      <Download className="h-3 w-3" /> Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
