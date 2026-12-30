import React, { useEffect, useState } from 'react';
import { Crop, Download, Eraser, Layers, Save, ShieldCheck } from 'lucide-react';
import type { CropMargins, LoadedPdf, PdfMetadataInfo } from '../../types/pdf';
import {
  cropPdfPages,
  downloadPdfBytes,
  formatBytes,
  readPdfMetadata,
  updateMetadataAndFlatten,
} from '../../lib/pdfEngine';
import { Dropzone } from '../shared/Dropzone';

interface ProtectMetaToolProps {
  activePdf: LoadedPdf | null;
  onUploadPdf: (files: File[]) => void;
  onLoadSample: () => void;
  onApplyToActive: (bytes: Uint8Array, name: string) => void;
}

export const ProtectMetaTool: React.FC<ProtectMetaToolProps> = ({
  activePdf,
  onUploadPdf,
  onLoadSample,
  onApplyToActive,
}) => {
  const [meta, setMeta] = useState<PdfMetadataInfo>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
  });
  const [flattenForms, setFlattenForms] = useState(true);
  const [cropMargins, setCropMargins] = useState<CropMargins>({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });
  const [cropRange, setCropRange] = useState('all');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);

  useEffect(() => {
    if (!activePdf) return;
    readPdfMetadata(activePdf.bytes)
      .then((info) => setMeta(info))
      .catch(() => {});
  }, [activePdf?.id]);

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Dropzone
          title="Load a PDF to Edit Metadata, Flatten Forms, or Crop Pages"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const handleSaveMeta = async (stripAll: boolean, applyActive: boolean) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const out = await updateMetadataAndFlatten(activePdf.bytes, meta, {
        stripAllMetadata: stripAll,
        flattenForms,
      });
      if (stripAll) {
        setMeta({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' });
      }
      if (applyActive) {
        onApplyToActive(out, activePdf.name);
        setStatusMsg('Updated active workspace PDF.');
      } else {
        setResultBytes(out);
        setStatusMsg(
          stripAll
            ? 'All identifying metadata stripped & forms flattened.'
            : 'Metadata updated successfully.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCrop = async (applyActive: boolean) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const out = await cropPdfPages(activePdf.bytes, cropMargins, cropRange);
      if (applyActive) {
        onApplyToActive(out, activePdf.name);
        setStatusMsg('Applied crop margins to active PDF.');
      } else {
        setResultBytes(out);
        setStatusMsg('Cropped PDF ready for download.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-zinc-100">Metadata, Form Flattening & Page Crop</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Inspect or sanitize PDF properties, flatten interactive form fields into static content, and crop page margins.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Metadata & Privacy */}
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-orange-400" />
            <h3 className="text-sm font-semibold text-zinc-100">Document Metadata & Flattening</h3>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {(
              [
                ['title', 'Title'],
                ['author', 'Author'],
                ['subject', 'Subject'],
                ['keywords', 'Keywords (comma-separated)'],
                ['creator', 'Creator Application'],
                ['producer', 'PDF Producer'],
              ] as Array<[keyof PdfMetadataInfo, string]>
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] text-zinc-400 mb-1">{label}</label>
                <input
                  type="text"
                  value={meta[key]}
                  onChange={(e) => setMeta((m) => ({ ...m, [key]: e.target.value }))}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-orange-500"
                />
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={flattenForms}
              onChange={(e) => setFlattenForms(e.target.checked)}
            />
            <Layers className="h-3.5 w-3.5 text-zinc-400" />
            Flatten interactive AcroForm fields
          </label>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={() => handleSaveMeta(false, false)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> Save Metadata
            </button>
            <button
              onClick={() => handleSaveMeta(true, false)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/20 px-3.5 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-600/30 disabled:opacity-50"
            >
              <Eraser className="h-3.5 w-3.5" /> Strip All Metadata
            </button>
          </div>
        </div>

        {/* Crop Pages */}
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-5">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-zinc-100">Crop Page Margins</h3>
          </div>
          <p className="text-xs text-zinc-400">
            Trim white margins or headers/footers by adjusting inset percentages from each page edge.
          </p>

          {/* Visual crop box preview */}
          <div className="flex items-center justify-center rounded-xl bg-zinc-950 p-4">
            <div className="relative h-44 w-32 rounded border border-zinc-700 bg-white shadow">
              <div
                className="absolute border-2 border-dashed border-orange-500 bg-orange-500/15 transition-all"
                style={{
                  top: `${cropMargins.top * 100}%`,
                  right: `${cropMargins.right * 100}%`,
                  bottom: `${cropMargins.bottom * 100}%`,
                  left: `${cropMargins.left * 100}%`,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {(['top', 'right', 'bottom', 'left'] as Array<keyof CropMargins>).map((edge) => (
              <div key={edge}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="capitalize text-zinc-400">{edge}</span>
                  <span className="font-mono text-zinc-200">
                    {Math.round(cropMargins[edge] * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.35}
                  step={0.01}
                  value={cropMargins[edge]}
                  onChange={(e) =>
                    setCropMargins((c) => ({ ...c, [edge]: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Apply crop to pages</label>
            <input
              type="text"
              value={cropRange}
              onChange={(e) => setCropRange(e.target.value)}
              placeholder="all or 1-3"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-mono text-zinc-100"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleCrop(true)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-100 ring-1 ring-zinc-700 hover:bg-zinc-700"
            >
              Apply Crop to Active
            </button>
            <button
              onClick={() => handleCrop(false)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-500"
            >
              <Crop className="h-3.5 w-3.5" /> Crop & Export
            </button>
          </div>
        </div>
      </div>

      {(statusMsg || resultBytes) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-3.5">
          <p className="text-xs font-medium text-emerald-300">{statusMsg}</p>
          {resultBytes && (
            <button
              onClick={() =>
                downloadPdfBytes(
                  resultBytes,
                  activePdf.name.replace(/\.pdf$/i, '') + '_updated.pdf'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5" /> Download ({formatBytes(resultBytes.length)})
            </button>
          )}
        </div>
      )}
    </div>
  );
};
