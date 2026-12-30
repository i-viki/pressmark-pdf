import React, { useState } from 'react';
import { Download, ExternalLink, Minimize2, Sparkles } from 'lucide-react';
import type { CompressionOptions, CompressionPreset, LoadedPdf } from '../../types/pdf';
import { compressPdf, downloadPdfBytes, formatBytes } from '../../lib/pdfEngine';
import { Dropzone } from '../shared/Dropzone';

interface CompressToolProps {
  activePdf: LoadedPdf | null;
  onUploadPdf: (files: File[]) => void;
  onLoadSample: () => void;
  onOpenResultInEditor: (bytes: Uint8Array, name: string) => void;
}

const PRESETS: Record<
  CompressionPreset,
  { label: string; desc: string; scale: number; quality: number; grayscale: boolean }
> = {
  lossless: {
    label: 'Lossless Structural',
    desc: 'Keeps crisp vector text & graphics; removes unused objects & enables object streams.',
    scale: 1,
    quality: 0.9,
    grayscale: false,
  },
  balanced: {
    label: 'Balanced (Recommended)',
    desc: '1.25x DPI with 72% JPEG quality for strong size reduction and clean readability.',
    scale: 1.25,
    quality: 0.72,
    grayscale: false,
  },
  high: {
    label: 'High Compression',
    desc: '1.0x DPI with 55% JPEG quality, ideal for email & web uploads.',
    scale: 1.0,
    quality: 0.55,
    grayscale: false,
  },
  maximum: {
    label: 'Maximum Shrink',
    desc: '0.75x DPI with 38% JPEG quality for the smallest possible file size.',
    scale: 0.75,
    quality: 0.38,
    grayscale: false,
  },
  grayscale: {
    label: 'Grayscale Archive',
    desc: 'Converts all pages to compact monochrome at 1.1x DPI & 60% quality.',
    scale: 1.1,
    quality: 0.6,
    grayscale: true,
  },
};

export const CompressTool: React.FC<CompressToolProps> = ({
  activePdf,
  onUploadPdf,
  onLoadSample,
  onOpenResultInEditor,
}) => {
  const [options, setOptions] = useState<CompressionOptions>({
    preset: 'balanced',
    scale: PRESETS.balanced.scale,
    quality: PRESETS.balanced.quality,
    grayscale: false,
    stripMetadata: true,
  });
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Dropzone
          title="Load a PDF to Compress & Optimize"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const selectPreset = (preset: CompressionPreset) => {
    const p = PRESETS[preset];
    setResultBytes(null);
    setOptions((prev) => ({
      ...prev,
      preset,
      scale: p.scale,
      quality: p.quality,
      grayscale: p.grayscale,
    }));
  };

  const handleCompress = async () => {
    setError(null);
    setResultBytes(null);
    setProgress({ current: 0, total: activePdf.pageCount });
    try {
      const out = await compressPdf(activePdf.bytes, options, (current, total) => {
        setProgress({ current, total });
      });
      setResultBytes(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Compression failed');
    } finally {
      setProgress(null);
    }
  };

  const savedBytes = resultBytes ? activePdf.size - resultBytes.length : 0;
  const savedPct =
    resultBytes && activePdf.size > 0
      ? Math.round((savedBytes / activePdf.size) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--pm-ink)]">Compress & Optimize PDF</h2>
        <p className="mt-1 text-sm text-[var(--pm-ink-muted)]">
          Shrink PDF file size using lossless object-stream optimization or controllable DPI + JPEG compression.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-5">
        <div className="space-y-2.5 md:col-span-3">
          {(Object.keys(PRESETS) as CompressionPreset[]).map((key) => {
            const p = PRESETS[key];
            const active = options.preset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => selectPreset(key)}
                className={`w-full rounded-[8px] border p-4 text-left transition ${
                  active
                    ? 'border-[#08872b] bg-[var(--pm-accent-wash)] ring-1 ring-[#08872b]/30'
                    : 'border-[var(--pm-hairline)] bg-[var(--pm-surface-pill)] hover:border-[var(--pm-hairline-strong)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--pm-ink)]">{p.label}</span>
                  {key === 'balanced' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pm-accent-wash)] px-2 py-0.5 text-[10px] font-medium text-[var(--pm-accent-deep-text)]">
                      <Sparkles className="h-3 w-3" /> Recommended
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--pm-ink-muted)]">{p.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="space-y-4 rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-5 md:col-span-2 h-fit">
          <h3 className="text-sm font-semibold text-[var(--pm-ink)]">Fine Tuning</h3>

          {options.preset !== 'lossless' && (
            <>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--pm-ink-muted)]">Resolution Scale</span>
                  <span className="font-mono text-[var(--pm-ink-body)]">{options.scale.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.6}
                  step={0.05}
                  value={options.scale}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, scale: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-[#08872b]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--pm-ink-muted)]">JPEG Quality</span>
                  <span className="font-mono text-[var(--pm-ink-body)]">{Math.round(options.quality * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={0.95}
                  step={0.02}
                  value={options.quality}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, quality: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-[#08872b]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--pm-ink-body)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.grayscale}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, grayscale: e.target.checked }))
                  }
                />
                Convert pages to grayscale
              </label>
            </>
          )}

          <label className="flex items-center gap-2 text-xs text-[var(--pm-ink-body)] cursor-pointer">
            <input
              type="checkbox"
              checked={options.stripMetadata}
              onChange={(e) =>
                setOptions((o) => ({ ...o, stripMetadata: e.target.checked }))
              }
            />
            Strip embedded document metadata
          </label>

          <div className="rounded-[6px] bg-[var(--pm-canvas)] p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-[var(--pm-ink-muted)]">Original Size</span>
              <span className="font-mono text-[var(--pm-ink-body)]">{formatBytes(activePdf.size)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--pm-ink-muted)]">Page Count</span>
              <span className="font-mono text-[var(--pm-ink-body)]">{activePdf.pageCount} pages</span>
            </div>
          </div>

          {error && (
            <div className="rounded-[6px] border border-[var(--pm-danger-border)] bg-[var(--pm-danger-bg)] p-3 text-xs text-[var(--pm-danger-text)]">
              {error}
            </div>
          )}

          <button
            onClick={handleCompress}
            disabled={progress !== null}
            className="flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#08872b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0d6731] disabled:opacity-50"
          >
            <Minimize2 className="h-4 w-4" />
            {progress
              ? `Compressing page ${progress.current}/${progress.total}...`
              : 'Compress PDF'}
          </button>

          {resultBytes && (
            <div className="space-y-3 rounded-[6px] border border-[#08872b]/40 bg-[var(--pm-accent-wash)] p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[var(--pm-accent-deep-text)] font-medium">New Size</span>
                <span className="text-base font-bold font-mono text-[var(--pm-accent-deep-text)]">
                  {formatBytes(resultBytes.length)}
                </span>
              </div>
              <p className="text-xs text-[var(--pm-accent-deep-text)]">
                {savedBytes >= 0
                  ? `Reduced by ${formatBytes(savedBytes)} (${savedPct}% smaller)`
                  : `Output is ${formatBytes(Math.abs(savedBytes))} larger (try High or Maximum preset for text-heavy PDFs)`}
              </p>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() =>
                    downloadPdfBytes(
                      resultBytes,
                      activePdf.name.replace(/\.pdf$/i, '') + '_compressed.pdf'
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[#08872b] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0d6731]"
                >
                  <Download className="h-3.5 w-3.5" /> Download Compressed PDF
                </button>
                <button
                  onClick={() =>
                    onOpenResultInEditor(
                      resultBytes,
                      activePdf.name.replace(/\.pdf$/i, '') + '_compressed.pdf'
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--pm-control-fill)] px-3 py-2 text-xs font-medium text-[var(--pm-ink-body)] hover:bg-[var(--pm-control-hover)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Use as Active PDF
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
