import type { QpdfRuntime } from '@wasm-zoo/qpdf';
import { PDFDocument } from 'pdf-lib';
import { loadPdfJsDocument, renderPageToBlob } from './pdfjs';

export type PdfLockStatus =
  | 'unlocked'
  | 'owner-locked'
  | 'user-password-required'
  | 'unknown';

export interface PdfEncryptionInfo {
  status: PdfLockStatus;
  encryptionMethod?: string;
  keyLengthBits?: number;
  restrictions: string[];
  rawDetails: string;
}

export interface UnlockPdfResult {
  bytes: Uint8Array;
  method: 'qpdf-lossless' | 'raster-fallback';
  warnings?: string;
}

export interface EncryptPdfOptions {
  userPassword: string;
  ownerPassword: string;
  keyLength?: 128 | 256;
  allowPrint: boolean;
  allowCopy: boolean;
  allowModify: boolean;
}

let cachedRuntime: QpdfRuntime | null = null;
let runtimePromise: Promise<QpdfRuntime> | null = null;

async function getQpdfRuntime(): Promise<QpdfRuntime> {
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') {
    throw new Error('WebAssembly and Web Workers are required for QPDF WASM.');
  }
  if (cachedRuntime) return cachedRuntime;
  if (!runtimePromise) {
    runtimePromise = import('@wasm-zoo/qpdf')
      .then((mod) => {
        if (!mod.isSupported()) {
          throw new Error('WebAssembly and Web Workers are required for QPDF WASM.');
        }
        return mod.load();
      })
      .then((rt) => {
        cachedRuntime = rt;
        return rt;
      })
      .catch((err) => {
        runtimePromise = null;
        throw err;
      });
  }
  return runtimePromise;
}

export function parseQpdfEncryptionOutput(output: string): PdfEncryptionInfo {
  const lower = output.toLowerCase();
  if (lower.includes('file is not encrypted')) {
    return {
      status: 'unlocked',
      restrictions: [],
      rawDetails: output.trim(),
    };
  }

  const rMatch = output.match(/\bR\s*=\s*(\d+)/);
  const rVal = rMatch ? parseInt(rMatch[1], 10) : undefined;
  const keyLengthBits = rVal && rVal >= 5 ? 256 : rVal && rVal >= 3 ? 128 : rVal === 2 ? 40 : undefined;
  const methodMatch = output.match(/stream encryption method:\s*(.+)/i);

  if (
    lower.includes('incorrect password') ||
    lower.includes('invalid password')
  ) {
    return {
      status: 'user-password-required',
      encryptionMethod: methodMatch ? methodMatch[1].trim() : undefined,
      keyLengthBits,
      restrictions: ['Document requires an open password'],
      rawDetails: output.trim(),
    };
  }

  const restrictions: string[] = [];
  const checkLine = (regex: RegExp, label: string) => {
    const match = output.match(regex);
    if (!match) return;
    const val = match[1].trim().toLowerCase();
    if (val === 'no' || val === 'not allowed') {
      restrictions.push(label);
    }
  };

  checkLine(/print high resolution:\s*([^\r\n]+)/i, 'High-res printing blocked');
  checkLine(/print low resolution:\s*([^\r\n]+)/i, 'Printing blocked');
  checkLine(/modify (?:document|anything):\s*([^\r\n]+)/i, 'Document modification blocked');
  checkLine(/modify annotations:\s*([^\r\n]+)/i, 'Annotations blocked');
  checkLine(/extract for any purpose:\s*([^\r\n]+)/i, 'Text & content copying blocked');
  checkLine(/(?:fill|modify) forms:\s*([^\r\n]+)/i, 'Form filling blocked');
  checkLine(/(?:assemble|modify document assembly):\s*([^\r\n]+)/i, 'Page assembly/reorder blocked');

  return {
    status: 'owner-locked',
    encryptionMethod: methodMatch ? methodMatch[1].trim() : undefined,
    keyLengthBits,
    restrictions,
    rawDetails: output.trim(),
  };
}

function extractOutputFromQpdfError(err: unknown, outputPath: string): {
  bytes: Uint8Array | null;
  message: string;
} {
  const message = err instanceof Error ? err.message : String(err);
  const files = (err as { files?: Array<{ name: string; data: Uint8Array }> })?.files;
  if (Array.isArray(files)) {
    const match = files.find((f) => f.name === outputPath && f.data?.length > 0);
    if (match) {
      // Verify output starts with %PDF-
      const header = String.fromCharCode(...match.data.slice(0, 5));
      if (header === '%PDF-') {
        return { bytes: match.data, message };
      }
    }
  }
  return { bytes: null, message };
}

/**
 * Inspects a PDF's encryption / permission lock status via QPDF WASM.
 */
export async function inspectPdfEncryption(bytes: Uint8Array): Promise<PdfEncryptionInfo> {
  try {
    const qpdf = await getQpdfRuntime();
    const res = await qpdf.exec(['--show-encryption', '/input.pdf'], {
      files: [{ name: '/input.pdf', data: bytes }],
      timeoutMs: 15000,
    });
    return parseQpdfEncryptionOutput(`${res.stdout}\n${res.stderr}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (lower.includes('incorrect password') || lower.includes('invalid password') || lower.includes('password')) {
      return {
        status: 'user-password-required',
        restrictions: ['Document requires an open password'],
        rawDetails: msg,
      };
    }

    // Fallback inspection using PDF.js if QPDF worker errored
    try {
      const doc = await loadPdfJsDocument(bytes);
      await doc.cleanup();
      return {
        status: 'unknown',
        restrictions: [],
        rawDetails: msg,
      };
    } catch (pdfJsErr) {
      const pMsg = pdfJsErr instanceof Error ? pdfJsErr.message : String(pdfJsErr);
      if (pMsg.toLowerCase().includes('password')) {
        return {
          status: 'user-password-required',
          restrictions: ['Document requires an open password'],
          rawDetails: pMsg,
        };
      }
      return {
        status: 'unknown',
        restrictions: [],
        rawDetails: msg,
      };
    }
  }
}

/**
 * Losslessly removes owner permission restrictions and/or user password protection via QPDF 12.4.3 WASM.
 */
export async function unlockPdfLossless(
  bytes: Uint8Array,
  password?: string
): Promise<UnlockPdfResult> {
  const qpdf = await getQpdfRuntime();
  const args = ['--decrypt'];
  if (password && password.length > 0) {
    args.push(`--password=${password}`);
  }
  args.push('/input.pdf', '/output.pdf');

  try {
    const res = await qpdf.exec(args, {
      files: [{ name: '/input.pdf', data: bytes }],
      outputs: ['/output.pdf'],
      timeoutMs: 30000,
    });
    const out = res.files.find((f) => f.name === '/output.pdf');
    if (!out || out.data.length === 0) {
      throw new Error('QPDF completed without producing an output PDF.');
    }
    return {
      bytes: out.data,
      method: 'qpdf-lossless',
      warnings: res.stderr.trim() || undefined,
    };
  } catch (err) {
    const recovered = extractOutputFromQpdfError(err, '/output.pdf');
    const recLower = recovered.message.toLowerCase();
    const isPasswordErr =
      recLower.includes('invalid password') || recLower.includes('incorrect password');
    // Exit code 3 in QPDF means warnings occurred (e.g., repaired minor syntax) but output was written cleanly
    if (recovered.bytes && !isPasswordErr) {
      return {
        bytes: recovered.bytes,
        method: 'qpdf-lossless',
        warnings: recovered.message,
      };
    }
    if (isPasswordErr) {
      throw new Error(
        password
          ? 'Incorrect password. Please double-check and try again.'
          : 'This PDF requires an open password to decrypt.'
      );
    }
    throw new Error(recovered.message || 'Failed to unlock PDF.');
  }
}

/**
 * Fallback unlock when a PDF has owner/permission restrictions that prevent editing,
 * by re-rendering pages cleanly into a brand-new unrestricted PDF.
 */
export async function unlockPdfRasterFallback(
  bytes: Uint8Array,
  onProgress?: (current: number, total: number) => void
): Promise<UnlockPdfResult> {
  const pdfJsDoc = await loadPdfJsDocument(bytes);
  const outDoc = await PDFDocument.create();
  try {
    const total = pdfJsDoc.numPages;
    for (let i = 1; i <= total; i++) {
      onProgress?.(i, total);
      const page = await pdfJsDoc.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const { blob } = await renderPageToBlob(pdfJsDoc, i, {
        scale: 2,
        format: 'jpeg',
        quality: 0.92,
      });
      const jpgBytes = new Uint8Array(await blob.arrayBuffer());
      const embedded = await outDoc.embedJpg(jpgBytes);
      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
    }
  } finally {
    await pdfJsDoc.cleanup();
  }

  return {
    bytes: await outDoc.save({ useObjectStreams: true }),
    method: 'raster-fallback',
  };
}

/**
 * Encrypts a PDF with AES-256 (or AES-128) user/owner password and permission locks via QPDF WASM.
 */
export async function encryptPdfWithQpdf(
  bytes: Uint8Array,
  options: EncryptPdfOptions
): Promise<Uint8Array> {
  const qpdf = await getQpdfRuntime();
  const keyLen = String(options.keyLength ?? 256);
  const userPw = options.userPassword || '';
  const ownerPw = options.ownerPassword || userPw || 'owner-lock';

  const args = [
    '--encrypt',
    userPw,
    ownerPw,
    keyLen,
    `--print=${options.allowPrint ? 'full' : 'none'}`,
    `--modify=${options.allowModify ? 'all' : 'none'}`,
    `--extract=${options.allowCopy ? 'y' : 'n'}`,
    '--',
    '/input.pdf',
    '/output.pdf',
  ];

  const res = await qpdf.exec(args, {
    files: [{ name: '/input.pdf', data: bytes }],
    outputs: ['/output.pdf'],
    timeoutMs: 30000,
  });

  const out = res.files.find((f) => f.name === '/output.pdf');
  if (!out || out.data.length === 0) {
    throw new Error('QPDF failed to produce encrypted output.');
  }
  return out.data;
}
