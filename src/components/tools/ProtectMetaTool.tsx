import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crop,
  Download,
  Eraser,
  FileSearch,
  Layers,
  Maximize2,
  Save,
  ShieldCheck,
} from 'lucide-react';
import type {
  CropMargins,
  LoadedPdf,
  PdfDocumentProperties,
  PdfMetadataInfo,
} from '../../types/pdf';
import {
  cropPdfPages,
  downloadPdfBytes,
  formatBytes,
  inspectPdfProperties,
  resizePdfPages,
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
  const [tab, setTab] = useState<'edit' | 'inspect' | 'geometry'>('edit');
  const [inspection, setInspection] = useState<PdfDocumentProperties | null>(null);
  const [meta, setMeta] = useState<PdfMetadataInfo>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
    creationDate: '',
    modificationDate: '',
  });
  const [flattenForms, setFlattenForms] = useState(false);

  // Page size & crop state
  const [resizePreset, setResizePreset] = useState<'a4' | 'letter' | 'legal' | 'tabloid' | 'custom'>('a4');
  const [customWidthPt, setCustomWidthPt] = useState(595);
  const [customHeightPt, setCustomHeightPt] = useState(842);
  const [resizeRange, setResizeRange] = useState('all');

  const [cropMargins, setCropMargins] = useState<CropMargins>({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });
  const [cropRange, setCropRange] = useState('all');

  const [busy, setBusy] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);

  useEffect(() => {
    if (!activePdf) {
      setInspection(null);
      return;
    }
    let cancelled = false;
    setError(null);
    inspectPdfProperties(activePdf.bytes)
      .then((props) => {
        if (cancelled) return;
        setInspection(props);
        setMeta(props.metadata);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not inspect PDF properties');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activePdf?.id, activePdf?.bytes]);

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Dropzone
          title="Load a PDF to Inspect & Edit Properties"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const handleSaveMeta = async (stripAll: boolean, applyActive: boolean) => {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const out = await updateMetadataAndFlatten(activePdf.bytes, meta, {
        stripAllMetadata: stripAll,
        flattenForms,
      });
      if (stripAll) {
        setMeta({
          title: '',
          author: '',
          subject: '',
          keywords: '',
          creator: '',
          producer: '',
          creationDate: '',
          modificationDate: '',
        });
      }
      if (applyActive) {
        onApplyToActive(out, activePdf.name);
        setStatusMsg(
          stripAll
            ? 'Stripped metadata and updated active workspace PDF.'
            : 'Updated properties on active workspace PDF.'
        );
      } else {
        setResultBytes(out);
        setStatusMsg(
          stripAll
            ? 'All identifying metadata stripped and ready to download.'
            : 'Updated PDF properties ready to download.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update properties');
    } finally {
      setBusy(false);
    }
  };

  const handleResize = async (applyActive: boolean) => {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const out = await resizePdfPages(
        activePdf.bytes,
        resizePreset,
        { widthPt: customWidthPt, heightPt: customHeightPt },
        resizeRange
      );
      if (applyActive) {
        onApplyToActive(out, activePdf.name);
        setStatusMsg('Resized pages on active workspace PDF.');
      } else {
        setResultBytes(out);
        setStatusMsg('Resized PDF ready for download.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resize pages');
    } finally {
      setBusy(false);
    }
  };

  const handleCrop = async (applyActive: boolean) => {
    setBusy(true);
    setError(null);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to crop pages');
    } finally {
      setBusy(false);
    }
  };

  const copyPropertiesJson = async () => {
    if (!inspection) return;
    await navigator.clipboard.writeText(
      JSON.stringify({ fileName: activePdf.name, ...inspection }, null, 2)
    );
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1600);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--pm-ink)]">
            Inspect &amp; Edit PDF Properties
          </h2>
          <p className="mt-1 text-sm text-[var(--pm-ink-muted)]">
            Inspect PDF header version, encryption, form fields, and per-page geometry, or edit metadata, timestamps, page size, and crop margins.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-1">
          {[
            { id: 'edit', label: 'Edit Properties', icon: ShieldCheck },
            { id: 'inspect', label: 'Inspect Details', icon: FileSearch },
            { id: 'geometry', label: 'Resize & Crop', icon: Crop },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[#08872b] text-white'
                    : 'text-[var(--pm-ink-muted)] hover:text-[var(--pm-ink)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Inspection Summary Strip */}
      {inspection && (
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[var(--pm-hairline-soft)] rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)]">
          <div className="p-3.5">
            <p className="font-mono text-[10px] uppercase text-[var(--pm-ink-muted)]">PDF Version</p>
            <p className="mt-0.5 font-mono text-base font-medium text-[var(--pm-accent-text)]">
              v{inspection.pdfVersion}
            </p>
          </div>
          <div className="p-3.5">
            <p className="font-mono text-[10px] uppercase text-[var(--pm-ink-muted)]">Pages &amp; Size</p>
            <p className="mt-0.5 font-mono text-base font-medium text-[var(--pm-ink)]">
              {inspection.pageCount}p · {formatBytes(inspection.fileSizeBytes)}
            </p>
          </div>
          <div className="p-3.5">
            <p className="font-mono text-[10px] uppercase text-[var(--pm-ink-muted)]">Encryption</p>
            <p className="mt-0.5 font-mono text-base font-medium text-[var(--pm-ink)]">
              {inspection.isEncrypted ? 'Encrypted' : 'None'}
            </p>
          </div>
          <div className="p-3.5">
            <p className="font-mono text-[10px] uppercase text-[var(--pm-ink-muted)]">AcroForm Fields</p>
            <p className="mt-0.5 font-mono text-base font-medium text-[var(--pm-ink)]">
              {inspection.formFieldCount} field{inspection.formFieldCount === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-[6px] border border-[var(--pm-danger-border)] bg-[var(--pm-danger-bg)] p-3 text-xs text-[var(--pm-danger-text)]">
          {error}
        </div>
      )}

      {/* TAB 1: Edit Metadata & Properties */}
      {tab === 'edit' && (
        <div className="space-y-4 rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--pm-accent-text)]" />
              <h3 className="text-sm font-semibold text-[var(--pm-ink)]">
                Document Metadata &amp; Timestamps
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setTab('inspect')}
              className="text-xs font-medium text-[var(--pm-link)] hover:underline"
            >
              View Page Geometry &amp; Form Fields
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {(
              [
                ['title', 'Title', 'text'],
                ['author', 'Author', 'text'],
                ['subject', 'Subject', 'text'],
                ['keywords', 'Keywords (comma-separated)', 'text'],
                ['creator', 'Creator Application', 'text'],
                ['producer', 'PDF Producer', 'text'],
                ['creationDate', 'Creation Date', 'datetime-local'],
                ['modificationDate', 'Modification Date', 'datetime-local'],
              ] as Array<[keyof PdfMetadataInfo, string, 'text' | 'datetime-local']>
            ).map(([key, label, inputType]) => (
              <div key={key}>
                <label className="block text-[11px] font-medium text-[var(--pm-ink-muted)] mb-1">
                  {label}
                </label>
                <input
                  type={inputType}
                  value={meta[key] ?? ''}
                  onChange={(e) => setMeta((m) => ({ ...m, [key]: e.target.value }))}
                  className="w-full rounded-[6px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-3 py-1.5 text-xs text-[var(--pm-ink)] outline-none focus:border-[#08872b]"
                />
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--pm-ink-body)] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={flattenForms}
              onChange={(e) => setFlattenForms(e.target.checked)}
              className="accent-[#08872b]"
            />
            <Layers className="h-3.5 w-3.5 text-[var(--pm-ink-muted)]" />
            Flatten interactive AcroForm fields when saving
          </label>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={() => handleSaveMeta(false, true)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-3.5 py-2 text-xs font-medium text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
              Apply to Active PDF
            </button>
            <button
              onClick={() => handleSaveMeta(false, false)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#08872b] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0d6731] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Save &amp; Export PDF
            </button>
            <button
              onClick={() => handleSaveMeta(true, false)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--pm-danger-border)] bg-[var(--pm-danger-bg)] px-3.5 py-2 text-xs font-medium text-[var(--pm-danger-text)] hover:opacity-90 disabled:opacity-50"
            >
              <Eraser className="h-3.5 w-3.5" />
              Strip All Metadata
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Full Technical & Per-Page Property Inspector */}
      {tab === 'inspect' && inspection && (
        <div className="space-y-5">
          <div className="rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSearch className="h-4 w-4 text-[var(--pm-accent-text)]" />
                <h3 className="text-sm font-semibold text-[var(--pm-ink)]">
                  Page Geometry &amp; Boxes ({inspection.pages.length} pages)
                </h3>
              </div>
              <button
                type="button"
                onClick={copyPropertiesJson}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-3 py-1.5 text-xs font-medium text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)]"
              >
                {copiedJson ? (
                  <Check className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedJson ? 'Copied JSON' : 'Copy Properties JSON'}
              </button>
            </div>

            <div className="overflow-x-auto rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--pm-hairline-soft)] bg-[var(--pm-surface-pill)] font-mono text-[11px] uppercase text-[var(--pm-ink-muted)]">
                  <tr>
                    <th className="px-3 py-2.5">Page</th>
                    <th className="px-3 py-2.5">Size (pt)</th>
                    <th className="px-3 py-2.5">Size (mm)</th>
                    <th className="px-3 py-2.5">Size (in)</th>
                    <th className="px-3 py-2.5">Orientation</th>
                    <th className="px-3 py-2.5">Rotation</th>
                    <th className="px-3 py-2.5">MediaBox</th>
                    <th className="px-3 py-2.5">CropBox</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pm-hairline-soft)] font-mono text-[11px] text-[var(--pm-ink-body)]">
                  {inspection.pages.map((pg) => {
                    const mmW = Math.round((pg.widthPt * 25.4) / 72);
                    const mmH = Math.round((pg.heightPt * 25.4) / 72);
                    const inW = (pg.widthPt / 72).toFixed(2);
                    const inH = (pg.heightPt / 72).toFixed(2);
                    return (
                      <tr key={pg.pageNumber}>
                        <td className="px-3 py-2 font-medium text-[var(--pm-ink)]">
                          #{pg.pageNumber}
                        </td>
                        <td className="px-3 py-2">
                          {pg.widthPt} x {pg.heightPt}
                        </td>
                        <td className="px-3 py-2">
                          {mmW} x {mmH} mm
                        </td>
                        <td className="px-3 py-2">
                          {inW} x {inH} in
                        </td>
                        <td className="px-3 py-2">{pg.orientation}</td>
                        <td className="px-3 py-2">{pg.rotation}°</td>
                        <td className="px-3 py-2 text-[var(--pm-ink-muted)]">
                          [{pg.mediaBox.join(', ')}]
                        </td>
                        <td className="px-3 py-2 text-[var(--pm-ink-muted)]">
                          [{pg.cropBox.join(', ')}]
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--pm-ink)]">
              Interactive AcroForm Fields ({inspection.formFieldCount})
            </h3>
            {inspection.formFields.length === 0 ? (
              <p className="text-xs text-[var(--pm-ink-muted)]">
                No interactive AcroForm fields detected in this document.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {inspection.formFields.map((field, idx) => (
                  <div
                    key={`${field.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-canvas)] px-3 py-2 text-xs"
                  >
                    <span className="truncate font-mono text-[var(--pm-ink)]">{field.name}</span>
                    <span className="shrink-0 rounded-[4px] bg-[var(--pm-accent-wash)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--pm-accent-deep-text)]">
                      {field.type}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Resize Page Size & Crop Margins */}
      {tab === 'geometry' && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Standardize / Resize Page Dimensions */}
          <div className="space-y-4 rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-5">
            <div className="flex items-center gap-2">
              <Maximize2 className="h-4 w-4 text-[var(--pm-accent-text)]" />
              <h3 className="text-sm font-semibold text-[var(--pm-ink)]">
                Edit Page Size &amp; Dimensions
              </h3>
            </div>
            <p className="text-xs text-[var(--pm-ink-muted)]">
              Standardize pages to A4, US Letter, Legal, Tabloid, or custom point dimensions while preserving crisp vector content.
            </p>

            <div>
              <label className="block text-xs text-[var(--pm-ink-muted)] mb-1.5">
                Target Page Size
              </label>
              <select
                value={resizePreset}
                onChange={(e) => setResizePreset(e.target.value as typeof resizePreset)}
                className="w-full rounded-[6px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-3 py-2 text-xs text-[var(--pm-ink)]"
              >
                <option value="a4">A4 (595.28 x 841.89 pt)</option>
                <option value="letter">US Letter (612 x 792 pt)</option>
                <option value="legal">US Legal (612 x 1008 pt)</option>
                <option value="tabloid">Tabloid (792 x 1224 pt)</option>
                <option value="custom">Custom Dimensions (pt)</option>
              </select>
            </div>

            {resizePreset === 'custom' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[var(--pm-ink-muted)] mb-1">
                    Width (pt)
                  </label>
                  <input
                    type="number"
                    min={72}
                    max={4000}
                    value={customWidthPt}
                    onChange={(e) => setCustomWidthPt(Math.max(72, Number(e.target.value) || 595))}
                    className="w-full rounded-[6px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-3 py-1.5 text-xs font-mono text-[var(--pm-ink)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--pm-ink-muted)] mb-1">
                    Height (pt)
                  </label>
                  <input
                    type="number"
                    min={72}
                    max={4000}
                    value={customHeightPt}
                    onChange={(e) => setCustomHeightPt(Math.max(72, Number(e.target.value) || 842))}
                    className="w-full rounded-[6px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-3 py-1.5 text-xs font-mono text-[var(--pm-ink)]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs text-[var(--pm-ink-muted)] mb-1">
                Apply to pages
              </label>
              <input
                type="text"
                value={resizeRange}
                onChange={(e) => setResizeRange(e.target.value)}
                placeholder="all or 1-3"
                className="w-full rounded-[6px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-3 py-1.5 text-xs font-mono text-[var(--pm-ink)]"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => handleResize(true)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-3.5 py-2 text-xs font-semibold text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)]"
              >
                Apply Resize to Active
              </button>
              <button
                onClick={() => handleResize(false)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#08872b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d6731]"
              >
                <Maximize2 className="h-3.5 w-3.5" /> Resize &amp; Export
              </button>
            </div>
          </div>

          {/* Crop Pages */}
          <div className="space-y-4 rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-5">
            <div className="flex items-center gap-2">
              <Crop className="h-4 w-4 text-[var(--pm-warn-text)]" />
              <h3 className="text-sm font-semibold text-[var(--pm-ink)]">Crop Page Margins</h3>
            </div>
            <p className="text-xs text-[var(--pm-ink-muted)]">
              Trim white margins or headers/footers by adjusting inset percentages from each page edge.
            </p>

            {/* Visual crop box preview */}
            <div className="flex items-center justify-center rounded-[6px] bg-[var(--pm-canvas)] p-4">
              <div className="relative h-44 w-32 rounded border border-[var(--pm-hairline-strong)] bg-white shadow">
                <div
                  className="absolute border-2 border-dashed border-[#08872b] bg-[var(--pm-accent-wash)] transition-all"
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
                    <span className="capitalize text-[var(--pm-ink-muted)]">{edge}</span>
                    <span className="font-mono text-[var(--pm-ink-body)]">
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
                    className="w-full accent-[#08872b]"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs text-[var(--pm-ink-muted)] mb-1">
                Apply crop to pages
              </label>
              <input
                type="text"
                value={cropRange}
                onChange={(e) => setCropRange(e.target.value)}
                placeholder="all or 1-3"
                className="w-full rounded-[6px] border border-[var(--pm-hairline-strong)] bg-[var(--pm-canvas)] px-3 py-1.5 text-xs font-mono text-[var(--pm-ink)]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleCrop(true)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-3.5 py-2 text-xs font-semibold text-[var(--pm-ink)] hover:bg-[var(--pm-control-hover)]"
              >
                Apply Crop to Active
              </button>
              <button
                onClick={() => handleCrop(false)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#08872b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d6731]"
              >
                <Crop className="h-3.5 w-3.5" /> Crop &amp; Export
              </button>
            </div>
          </div>
        </div>
      )}

      {(statusMsg || resultBytes) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#08872b]/40 bg-[var(--pm-accent-wash)] px-5 py-3.5">
          <p className="text-xs font-medium text-[var(--pm-accent-deep-text)]">{statusMsg}</p>
          {resultBytes && (
            <button
              onClick={() =>
                downloadPdfBytes(
                  resultBytes,
                  activePdf.name.replace(/\.pdf$/i, '') + '_updated.pdf'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#08872b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d6731]"
            >
              <Download className="h-3.5 w-3.5" /> Download ({formatBytes(resultBytes.length)})
            </button>
          )}
        </div>
      )}
    </div>
  );
};
