import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import type { LoadedPdf } from '../../types/pdf';
import { downloadPdfBytes, formatBytes } from '../../lib/pdfEngine';
import {
  encryptPdfWithQpdf,
  inspectPdfEncryption,
  unlockPdfLossless,
  unlockPdfRasterFallback,
  type PdfEncryptionInfo,
  type UnlockPdfResult,
} from '../../lib/qpdfService';
import { Dropzone } from '../shared/Dropzone';

interface UnlockPdfToolProps {
  activePdf: LoadedPdf | null;
  onLoadSample: () => void;
  onOpenResultInEditor: (bytes: Uint8Array, name: string) => void;
}

export const UnlockPdfTool: React.FC<UnlockPdfToolProps> = ({
  activePdf,
  onLoadSample,
  onOpenResultInEditor,
}) => {
  const [mode, setMode] = useState<'unlock' | 'protect'>('unlock');
  const [targetFile, setTargetFile] = useState<{ name: string; bytes: Uint8Array } | null>(() =>
    activePdf ? { name: activePdf.name, bytes: activePdf.bytes } : null
  );

  const [inspecting, setInspecting] = useState(false);
  const [encInfo, setEncInfo] = useState<PdfEncryptionInfo | null>(null);
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [busy, setBusy] = useState(false);
  const [fallbackProgress, setFallbackProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unlockResult, setUnlockResult] = useState<UnlockPdfResult | null>(null);
  const [showRawDetails, setShowRawDetails] = useState(false);

  // Protect / Lock options
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('owner123');
  const [allowPrint, setAllowPrint] = useState(false);
  const [allowCopy, setAllowCopy] = useState(false);
  const [allowModify, setAllowModify] = useState(false);
  const [lockedBytes, setLockedBytes] = useState<Uint8Array | null>(null);

  useEffect(() => {
    if (!targetFile) {
      setEncInfo(null);
      return;
    }
    let cancelled = false;
    setInspecting(true);
    setError(null);
    setUnlockResult(null);
    setLockedBytes(null);

    inspectPdfEncryption(targetFile.bytes)
      .then((info) => {
        if (!cancelled) setEncInfo(info);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to inspect encryption');
        }
      })
      .finally(() => {
        if (!cancelled) setInspecting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [targetFile]);

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    setPassword('');
    setUnlockResult(null);
    setLockedBytes(null);
    setTargetFile({ name: file.name, bytes });
  };

  const handleUnlock = async () => {
    if (!targetFile) return;
    setBusy(true);
    setError(null);
    setUnlockResult(null);
    try {
      const res = await unlockPdfLossless(targetFile.bytes, password);
      setUnlockResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unlock failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRasterFallback = async () => {
    if (!targetFile) return;
    setBusy(true);
    setError(null);
    setFallbackProgress('Rendering pages...');
    try {
      const res = await unlockPdfRasterFallback(targetFile.bytes, (cur, tot) => {
        setFallbackProgress(`Rendering page ${cur}/${tot}...`);
      });
      setUnlockResult(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Fallback raster unlock requires the PDF to open without a user password.'
      );
    } finally {
      setBusy(false);
      setFallbackProgress(null);
    }
  };

  const handleEncrypt = async () => {
    if (!targetFile) return;
    setBusy(true);
    setError(null);
    setLockedBytes(null);
    try {
      const out = await encryptPdfWithQpdf(targetFile.bytes, {
        userPassword,
        ownerPassword,
        keyLength: 256,
        allowPrint,
        allowCopy,
        allowModify,
      });
      setLockedBytes(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Encryption failed');
    } finally {
      setBusy(false);
    }
  };

  const outUnlockName = targetFile
    ? targetFile.name.replace(/\.pdf$/i, '') + '_unlocked.pdf'
    : 'unlocked.pdf';

  const outLockedName = targetFile
    ? targetFile.name.replace(/\.pdf$/i, '') + '_locked.pdf'
    : 'locked.pdf';

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-black">
            Unlock PDF (Lock Remover) & AES-256 Encrypt
          </h2>
          <p className="mt-1 text-sm text-[#58635b]">
            Losslessly strip owner permission restrictions (print/copy/edit blocks) or decrypt password-protected PDFs using QPDF 12.4 WASM, 100% in-browser.
          </p>
        </div>

        <div className="inline-flex rounded-[6px] bg-[#f2f5f3] p-1 ring-1 ring-[#d2d9d4]">
          <button
            onClick={() => {
              setMode('unlock');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'unlock'
                ? 'bg-[#08872b] text-white shadow'
                : 'text-[#58635b] hover:text-[#1f2328]'
            }`}
          >
            <Unlock className="h-3.5 w-3.5" />
            Unlock / Remove Lock
          </button>
          <button
            onClick={() => {
              setMode('protect');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'protect'
                ? 'bg-[#08872b] text-white shadow'
                : 'text-[#58635b] hover:text-[#1f2328]'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Protect / Lock PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[260px]">
          <Dropzone
            compact={Boolean(targetFile)}
            title={
              mode === 'unlock'
                ? 'Drop a locked or password-protected PDF here'
                : 'Drop a PDF to encrypt with AES-256'
            }
            subtitle="Processed locally via QPDF WebAssembly, never leaves your device"
            onFiles={handleFiles}
            onLoadSample={!targetFile ? onLoadSample : undefined}
          />
        </div>
      </div>

      {activePdf && (!targetFile || targetFile.name !== activePdf.name || targetFile.bytes !== activePdf.bytes) && (
        <button
          onClick={() => {
            setPassword('');
            setTargetFile({ name: activePdf.name, bytes: activePdf.bytes });
          }}
          className="inline-flex items-center gap-2 rounded-[6px] bg-[#f0f0f0] px-3.5 py-2 text-xs font-medium text-[#1f2328] ring-1 ring-[#d2d9d4] hover:bg-[#e4e7e5]"
        >
          <FileText className="h-3.5 w-3.5 text-[#08872b]" />
          Use Active Workspace PDF ({activePdf.name})
        </button>
      )}

      {targetFile && (
        <div className="space-y-5 rounded-[8px] border border-[#d2d9d4] bg-[#f2f5f3] p-5">
          {/* File header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d2d9d4] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[6px] bg-[#ebf9f4] text-[#08872b]">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-black">{targetFile.name}</p>
                <p className="text-xs font-mono text-[#58635b]">
                  {formatBytes(targetFile.bytes.length)}
                </p>
              </div>
            </div>

            {inspecting ? (
              <span className="rounded-full bg-[#f0f0f0] px-3 py-1 text-xs text-[#1f2328] animate-pulse">
                Inspecting encryption...
              </span>
            ) : encInfo ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  encInfo.status === 'unlocked'
                    ? 'bg-[#ebf9f4] text-[#0d6731] ring-1 ring-[#08872b]/30'
                    : encInfo.status === 'owner-locked'
                      ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-300'
                      : 'bg-rose-50 text-rose-700 ring-1 ring-rose-300'
                }`}
              >
                {encInfo.status === 'unlocked' && <ShieldCheck className="h-3.5 w-3.5" />}
                {encInfo.status === 'owner-locked' && <ShieldAlert className="h-3.5 w-3.5" />}
                {encInfo.status === 'user-password-required' && <Lock className="h-3.5 w-3.5" />}
                {encInfo.status === 'unlocked'
                  ? 'Unlocked (No Restrictions)'
                  : encInfo.status === 'owner-locked'
                    ? `Permission Lock${encInfo.keyLengthBits ? ` (${encInfo.keyLengthBits}-bit)` : ''}`
                    : encInfo.status === 'user-password-required'
                      ? 'Open Password Required'
                      : 'Encryption Status Unknown'}
              </span>
            ) : null}
          </div>

          {mode === 'unlock' ? (
            <div className="space-y-4">
              {encInfo && encInfo.restrictions.length > 0 && (
                <div className="rounded-[6px] border border-amber-300 bg-amber-50 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-amber-900">
                    Detected Locks & Restrictions
                    {encInfo.encryptionMethod ? ` (${encInfo.encryptionMethod})` : ''}:
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-amber-900">
                    {encInfo.restrictions.map((r) => (
                      <li key={r} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {encInfo?.status === 'unlocked' && (
                <div className="rounded-[6px] border border-[#08872b]/35 bg-[#ebf9f4] p-3.5 text-xs text-[#0d6731]">
                  This PDF is already unlocked with no password or permission restrictions. You can still re-save a normalized clean copy below, or switch to <strong>Protect / Lock PDF</strong> to test adding a lock.
                </div>
              )}

              {(encInfo?.status === 'user-password-required' || encInfo?.status === 'unknown') && (
                <div>
                  <label className="block text-xs font-medium text-[#1f2328] mb-1.5">
                    Document Open Password
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#58635b]" />
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleUnlock();
                      }}
                      placeholder="Enter PDF password to decrypt..."
                      className="w-full rounded-[6px] border border-[#b6bfb8] bg-white py-2.5 pl-10 pr-10 text-sm text-black outline-none focus:border-[#08872b]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#58635b] hover:text-[#1f2328]"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-[6px] border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleUnlock}
                  disabled={busy || inspecting}
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[#08872b] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0d6731] disabled:opacity-50"
                >
                  <Unlock className="h-4 w-4" />
                  {busy && !fallbackProgress
                    ? 'Unlocking via QPDF WASM...'
                    : encInfo?.status === 'owner-locked'
                      ? 'Remove Permission Lock Losslessly'
                      : 'Unlock PDF Losslessly'}
                </button>

                {encInfo?.status !== 'user-password-required' && (
                  <button
                    onClick={handleRasterFallback}
                    disabled={busy || inspecting}
                    className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#f0f0f0] px-3.5 py-2.5 text-xs font-medium text-[#1f2328] ring-1 ring-[#d2d9d4] hover:bg-[#e4e7e5] disabled:opacity-50"
                    title="Fallback for malformed PDFs: re-render pages into a fresh unrestricted PDF"
                  >
                    {fallbackProgress || 'Fallback: Rebuild Clean PDF'}
                  </button>
                )}

                {encInfo?.rawDetails && (
                  <button
                    type="button"
                    onClick={() => setShowRawDetails((s) => !s)}
                    className="ml-auto text-xs text-[#58635b] underline hover:text-[#1f2328]"
                  >
                    {showRawDetails ? 'Hide' : 'Show'} QPDF Inspection Details
                  </button>
                )}
              </div>

              {showRawDetails && encInfo?.rawDetails && (
                <pre className="max-h-48 overflow-auto rounded-[6px] border border-[#d2d9d4] bg-white p-3 font-mono text-[11px] text-[#58635b]">
                  {encInfo.rawDetails}
                </pre>
              )}

              {unlockResult && (
                <div className="space-y-3 rounded-[6px] border border-[#08872b]/40 bg-[#ebf9f4] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0d6731]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        PDF Unlocked ({unlockResult.method === 'qpdf-lossless' ? 'Lossless QPDF' : 'Raster Rebuild'}) ·{' '}
                        {formatBytes(unlockResult.bytes.length)}
                      </span>
                    </div>
                  </div>
                  {unlockResult.warnings && (
                    <p className="text-[11px] text-amber-800 font-mono">
                      QPDF Note: {unlockResult.warnings}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      onClick={() => downloadPdfBytes(unlockResult.bytes, outUnlockName)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#08872b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d6731]"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Unlocked PDF
                    </button>
                    <button
                      onClick={() => onOpenResultInEditor(unlockResult.bytes, outUnlockName)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#f0f0f0] px-4 py-2 text-xs font-medium text-black hover:bg-[#e4e7e5]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open in Visual Editor
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Protect / Lock PDF mode */
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#58635b] mb-1">
                    Open Password (optional, leave blank for Permission Lock only)
                  </label>
                  <input
                    type="text"
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    placeholder="Optional user open password"
                    className="w-full rounded-[6px] border border-[#b6bfb8] bg-white px-3 py-2 text-xs text-black outline-none focus:border-[#08872b]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#58635b] mb-1">
                    Owner / Permissions Password
                  </label>
                  <input
                    type="text"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="Owner password (e.g. owner123)"
                    className="w-full rounded-[6px] border border-[#b6bfb8] bg-white px-3 py-2 text-xs text-black outline-none focus:border-[#08872b]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-[#1f2328]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPrint}
                    onChange={(e) => setAllowPrint(e.target.checked)}
                  />
                  Allow Printing
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowCopy}
                    onChange={(e) => setAllowCopy(e.target.checked)}
                  />
                  Allow Text & Image Copying
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowModify}
                    onChange={(e) => setAllowModify(e.target.checked)}
                  />
                  Allow Editing & Annotations
                </label>
              </div>

              {error && (
                <div className="rounded-[6px] border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <button
                onClick={handleEncrypt}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-[6px] bg-[#08872b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0d6731] disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                {busy ? 'Encrypting via QPDF AES-256...' : 'Lock PDF with AES-256'}
              </button>

              {lockedBytes && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#08872b]/40 bg-[#ebf9f4] p-4">
                  <p className="text-xs font-medium text-[#0d6731]">
                    AES-256 locked PDF ready ({formatBytes(lockedBytes.length)})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => downloadPdfBytes(lockedBytes, outLockedName)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#08872b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d6731]"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Locked PDF
                    </button>
                    <button
                      onClick={() => {
                        setMode('unlock');
                        setPassword('');
                        setTargetFile({ name: outLockedName, bytes: lockedBytes });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#f0f0f0] px-3.5 py-2 text-xs font-medium text-black hover:bg-[#e4e7e5]"
                    >
                      <Unlock className="h-3.5 w-3.5" /> Test Unlocking This File
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
