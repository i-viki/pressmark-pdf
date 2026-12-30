import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ExternalLink,
  FileImage,
  Trash2,
} from 'lucide-react';
import type { ImageToPdfItem, ImageToPdfOptions } from '../../types/pdf';
import { downloadPdfBytes, formatBytes, imagesToPdf } from '../../lib/pdfEngine';
import { Dropzone } from '../shared/Dropzone';

interface ImagesToPdfToolProps {
  onOpenResultInEditor: (bytes: Uint8Array, name: string) => void;
}

async function normalizeImageToPdfItem(file: File): Promise<ImageToPdfItem> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Failed to read image'));
    r.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file'));
    el.src = dataUrl;
  });

  const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
  const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);

  if (isJpeg || isPng) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    return {
      id: crypto.randomUUID(),
      name: file.name,
      dataUrl,
      bytes,
      mimeType: isPng ? 'image/png' : 'image/jpeg',
      width: img.naturalWidth,
      height: img.naturalHeight,
      size: bytes.length,
    };
  }

  // Convert WebP/BMP/GIF/SVG to PNG via offscreen canvas so pdf-lib can embed cleanly
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx?.drawImage(img, 0, 0);
  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG conversion failed'))), 'image/png');
  });
  const bytes = new Uint8Array(await pngBlob.arrayBuffer());
  return {
    id: crypto.randomUUID(),
    name: file.name,
    dataUrl: canvas.toDataURL('image/png'),
    bytes,
    mimeType: 'image/png',
    width: img.naturalWidth,
    height: img.naturalHeight,
    size: bytes.length,
  };
}

export const ImagesToPdfTool: React.FC<ImagesToPdfToolProps> = ({ onOpenResultInEditor }) => {
  const [items, setItems] = useState<ImageToPdfItem[]>([]);
  const [options, setOptions] = useState<ImageToPdfOptions>({
    pageSize: 'a4',
    orientation: 'auto',
    margin: 24,
  });
  const [building, setBuilding] = useState(false);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (files: File[]) => {
    setError(null);
    setResultBytes(null);
    const loaded: ImageToPdfItem[] = [];
    for (const file of files) {
      try {
        loaded.push(await normalizeImageToPdfItem(file));
      } catch (err) {
        setError(`Could not load "${file.name}": ${err instanceof Error ? err.message : 'Error'}`);
      }
    }
    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded]);
    }
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setResultBytes(null);
    setItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleBuild = async () => {
    setError(null);
    setBuilding(true);
    try {
      const bytes = await imagesToPdf(items, options);
      setResultBytes(bytes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create PDF');
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-zinc-100">Images to PDF</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Combine PNG, JPEG, or WebP images into a clean multi-page PDF with configurable paper size, orientation, and margins.
        </p>
      </div>

      <Dropzone
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        multiple
        compact={items.length > 0}
        title="Drop images here (PNG, JPG, WebP)"
        subtitle="Add as many images as you need and reorder them below before generating your PDF"
        onFiles={handleFiles}
      />

      {items.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3"
              >
                <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">#{idx + 1}</span>
                  <span>
                    {item.width}×{item.height}
                  </span>
                </div>
                <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl bg-zinc-950 p-1.5">
                  <img
                    src={item.dataUrl}
                    alt={item.name}
                    className="max-h-full max-w-full rounded object-contain"
                  />
                </div>
                <p className="mt-2 truncate text-xs text-zinc-200">{item.name}</p>
                <div className="mt-2 flex items-center justify-between border-t border-zinc-800 pt-2">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => move(idx, 1)}
                      disabled={idx === items.length - 1}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      setResultBytes(null);
                      setItems((p) => p.filter((x) => x.id !== item.id));
                    }}
                    className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-5 h-fit">
            <h3 className="text-sm font-semibold text-zinc-100">Page Layout</h3>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Page Size</label>
              <select
                value={options.pageSize}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    pageSize: e.target.value as ImageToPdfOptions['pageSize'],
                  }))
                }
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
              >
                <option value="a4">A4 (595 × 842 pt)</option>
                <option value="letter">US Letter (612 × 792 pt)</option>
                <option value="auto">Fit to Image Dimensions</option>
              </select>
            </div>

            {options.pageSize !== 'auto' && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Orientation</label>
                <select
                  value={options.orientation}
                  onChange={(e) =>
                    setOptions((o) => ({
                      ...o,
                      orientation: e.target.value as ImageToPdfOptions['orientation'],
                    }))
                  }
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                >
                  <option value="auto">Auto (match each image)</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-400">Page Margin</span>
                <span className="font-mono text-zinc-200">{options.margin} pt</span>
              </div>
              <input
                type="range"
                min={0}
                max={64}
                step={4}
                value={options.margin}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, margin: parseInt(e.target.value, 10) }))
                }
                className="w-full accent-orange-500"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              onClick={handleBuild}
              disabled={building}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
            >
              <FileImage className="h-4 w-4" />
              {building ? 'Generating PDF...' : `Create PDF (${items.length} pages)`}
            </button>

            {resultBytes && (
              <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <p className="text-xs font-medium text-emerald-300">
                  PDF ready ({formatBytes(resultBytes.length)})
                </p>
                <button
                  onClick={() => downloadPdfBytes(resultBytes, 'images-compiled.pdf')}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </button>
                <button
                  onClick={() => onOpenResultInEditor(resultBytes, 'images-compiled.pdf')}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open in Visual Editor
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
