import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  LineCapStyle,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import JSZip from 'jszip';
import type {
  AnnotationFont,
  CompressionOptions,
  CropMargins,
  ImageToPdfItem,
  ImageToPdfOptions,
  MergeItem,
  PageNumberOptions,
  PagePlanItem,
  PdfAnnotation,
  PdfDocumentProperties,
  PdfMetadataInfo,
  PdfPageProperty,
  PdfToImageOptions,
  WatermarkOptions,
} from '../types/pdf';
import { loadPdfJsDocument, renderPageToBlob } from './pdfjs';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, exp);
  return `${val < 10 && exp > 0 ? val.toFixed(2) : val < 100 && exp > 0 ? val.toFixed(1) : Math.round(val)} ${units[exp]}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 0, g: 0, b: 0 };
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadPdfBytes(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes);
  downloadBlob(new Blob([copy], { type: 'application/pdf' }), filename);
}

/**
 * Parses a page range string like "all", "1-3, 5, 7-" into 0-based page indices.
 */
export function parsePageRanges(rangeStr: string, totalPages: number): number[] {
  const trimmed = rangeStr.trim().toLowerCase();
  if (!trimmed || trimmed === 'all' || trimmed === '*') {
    return Array.from({ length: totalPages }, (_, i) => i);
  }

  const indices: number[] = [];
  const seen = new Set<number>();
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [rawStart, rawEnd] = part.split('-').map((s) => s.trim());
      const start = rawStart ? Math.max(1, parseInt(rawStart, 10)) : 1;
      const end = rawEnd ? Math.min(totalPages, parseInt(rawEnd, 10)) : totalPages;
      if (Number.isNaN(start) || Number.isNaN(end)) continue;
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        if (p >= 1 && p <= totalPages && !seen.has(p - 1)) {
          seen.add(p - 1);
          indices.push(p - 1);
        }
      }
    } else {
      const p = parseInt(part, 10);
      if (!Number.isNaN(p) && p >= 1 && p <= totalPages && !seen.has(p - 1)) {
        seen.add(p - 1);
        indices.push(p - 1);
      }
    }
  }

  return indices;
}

export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

function toLocalDatetimeInput(date?: Date): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function readPdfHeaderVersion(bytes: Uint8Array): string {
  const head = String.fromCharCode(...bytes.slice(0, Math.min(32, bytes.length)));
  const match = head.match(/%PDF-(\d+\.\d+)/);
  return match ? match[1] : 'Unknown';
}

function extractMetadataFromDoc(doc: PDFDocument): PdfMetadataInfo {
  return {
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    subject: doc.getSubject() ?? '',
    keywords: doc.getKeywords() ?? '',
    creator: doc.getCreator() ?? '',
    producer: doc.getProducer() ?? '',
    creationDate: toLocalDatetimeInput(doc.getCreationDate()),
    modificationDate: toLocalDatetimeInput(doc.getModificationDate()),
  };
}

export async function readPdfMetadata(bytes: Uint8Array): Promise<PdfMetadataInfo> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return extractMetadataFromDoc(doc);
}

/**
 * Inspects technical PDF properties: header version, encryption, AcroForm fields, metadata, and per-page boxes.
 */
export async function inspectPdfProperties(bytes: Uint8Array): Promise<PdfDocumentProperties> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pdfVersion = readPdfHeaderVersion(bytes);
  const metadata = extractMetadataFromDoc(doc);

  let formFields: Array<{ name: string; type: string }> = [];
  try {
    const fields = doc.getForm().getFields();
    formFields = fields.map((f) => ({
      name: f.getName(),
      type: f.constructor.name.replace(/^PDF/, ''),
    }));
  } catch {
    formFields = [];
  }

  const pages: PdfPageProperty[] = [];
  const count = doc.getPageCount();
  for (let i = 0; i < count; i++) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    const rot = ((page.getRotation().angle % 360) + 360) % 360;
    const swapped = rot === 90 || rot === 270;
    const visW = Math.round((swapped ? height : width) * 100) / 100;
    const visH = Math.round((swapped ? width : height) * 100) / 100;
    const media = page.getMediaBox();
    const crop = page.getCropBox() || media;

    pages.push({
      pageNumber: i + 1,
      widthPt: visW,
      heightPt: visH,
      rotation: rot,
      orientation:
        Math.abs(visW - visH) < 1 ? 'Square' : visW > visH ? 'Landscape' : 'Portrait',
      mediaBox: [
        Math.round(media.x),
        Math.round(media.y),
        Math.round(media.width),
        Math.round(media.height),
      ],
      cropBox: [
        Math.round(crop.x),
        Math.round(crop.y),
        Math.round(crop.width),
        Math.round(crop.height),
      ],
    });
  }

  return {
    pdfVersion,
    pageCount: count,
    fileSizeBytes: bytes.length,
    isEncrypted: doc.isEncrypted,
    formFieldCount: formFields.length,
    formFields,
    metadata,
    pages,
  };
}

/**
 * Generates a rich 3-page sample PDF right in the browser for instant testing.
 */
export async function createSamplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Pressmark Sample Document');
  doc.setAuthor('Pressmark');
  doc.setSubject('Interactive PDF Editing & Toolkit Demo');
  doc.setKeywords(['sample', 'pdf', 'editor', 'demo']);

  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  const pagesContent = [
    {
      badge: 'PAGE 01 · OVERVIEW',
      title: 'Quarterly Product & Architecture Brief',
      subtitle: 'Prepared for Engineering & Design Review · Client-Side Studio Demo',
      accent: rgb(0.03, 0.53, 0.17),
      bullets: [
        '100% private in-browser PDF manipulation powered by pdf-lib & PDF.js.',
        'Merge multiple documents, split by custom ranges, and reorder pages visually.',
        'Compress oversized PDFs with structural optimization or DPI scaling.',
        'Export crisp PNG, JPEG, or WebP images individually or bundled as a ZIP.',
        'Annotate visually with text boxes, vector pens, shapes, stamps, and signatures.',
      ],
    },
    {
      badge: 'PAGE 02 · METRICS & ROADMAP',
      title: 'Compression & Export Benchmarks',
      subtitle: 'Sample tabular content suitable for text extraction, cropping & redaction',
      accent: rgb(0.05, 0.58, 0.53),
      bullets: [
        'Lossless Optimize: Preserves crisp vector paths while removing unused objects.',
        'Balanced Preset (1.0x @ 72% JPEG): Ideal for sharing reports & slide decks.',
        'Grayscale Mode: Converts color scans to clean monochrome for archival.',
        'Watermark & Pagination: Stamp DRAFT/CONFIDENTIAL and Page X of Y headers.',
        'Metadata Sanitizer: Inspect or strip Author, Creator, and Producer fields.',
      ],
    },
    {
      badge: 'PAGE 03 · SIGN-OFF',
      title: 'Approval & Signature Block',
      subtitle: 'Try placing a signature, stamp, highlight, or redaction box below',
      accent: rgb(0.85, 0.46, 0.04),
      bullets: [
        'Use the Signature tool to draw, type, or upload a crisp signature image.',
        'Use the Whiteout tool to cover sensitive lines before flattening pages.',
        'Rotate, duplicate, or insert blank pages directly from the thumbnail rail.',
      ],
    },
  ];

  pagesContent.forEach((p, idx) => {
    const page = doc.addPage([595.28, 841.89]); // A4
    const { width, height } = page.getSize();

    // Header band
    page.drawRectangle({
      x: 0,
      y: height - 110,
      width,
      height: 110,
      color: rgb(0.09, 0.1, 0.14),
    });

    const badgeWidth = fontMono.widthOfTextAtSize(p.badge, 9) + 18;
    page.drawRectangle({
      x: 48,
      y: height - 42,
      width: badgeWidth,
      height: 20,
      color: p.accent,
    });

    page.drawText(p.badge, {
      x: 56,
      y: height - 36,
      size: 9,
      font: fontMono,
      color: rgb(1, 1, 1),
    });

    page.drawText(p.title, {
      x: 48,
      y: height - 74,
      size: 20,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    page.drawText(p.subtitle, {
      x: 48,
      y: height - 94,
      size: 10,
      font: fontRegular,
      color: rgb(0.78, 0.8, 0.86),
    });

    // Body card
    page.drawRectangle({
      x: 48,
      y: height - 440,
      width: width - 96,
      height: 290,
      borderColor: rgb(0.86, 0.88, 0.92),
      borderWidth: 1,
      color: rgb(0.98, 0.98, 0.99),
    });

    page.drawText('Key Capabilities & Workflow Notes', {
      x: 68,
      y: height - 182,
      size: 13,
      font: fontBold,
      color: rgb(0.12, 0.13, 0.18),
    });

    p.bullets.forEach((b, bIdx) => {
      const yPos = height - 220 - bIdx * 40;
      page.drawCircle({
        x: 74,
        y: yPos + 4,
        size: 3.5,
        color: p.accent,
      });
      page.drawText(b, {
        x: 88,
        y: yPos,
        size: 10.5,
        font: fontRegular,
        color: rgb(0.22, 0.24, 0.3),
        maxWidth: width - 160,
      });
    });

    if (idx === 2) {
      // Signature lines
      page.drawRectangle({
        x: 48,
        y: 170,
        width: width - 96,
        height: 150,
        borderColor: rgb(0.82, 0.84, 0.88),
        borderWidth: 1,
        color: rgb(1, 1, 1),
      });
      page.drawText('AUTHORIZED SIGNATURE', {
        x: 72,
        y: 290,
        size: 9,
        font: fontMono,
        color: rgb(0.45, 0.47, 0.55),
      });
      page.drawLine({
        start: { x: 72, y: 215 },
        end: { x: 280, y: 215 },
        thickness: 1,
        color: rgb(0.6, 0.62, 0.68),
      });
      page.drawText('Sign above', {
        x: 72,
        y: 198,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.5, 0.52, 0.58),
      });

      page.drawLine({
        start: { x: 330, y: 215 },
        end: { x: width - 72, y: 215 },
        thickness: 1,
        color: rgb(0.6, 0.62, 0.68),
      });
      page.drawText('Date', {
        x: 330,
        y: 198,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.5, 0.52, 0.58),
      });
    }

    // Footer
    page.drawLine({
      start: { x: 48, y: 54 },
      end: { x: width - 48, y: 54 },
      thickness: 0.75,
      color: rgb(0.85, 0.86, 0.9),
    });
    page.drawText(`Pressmark Sample · Document Page ${idx + 1} of 3`, {
      x: 48,
      y: 36,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.5, 0.52, 0.58),
    });
  });

  return doc.save({ useObjectStreams: true });
}

/**
 * Scales and centers selected PDF pages onto a target standard or custom page size.
 */
export async function resizePdfPages(
  bytes: Uint8Array,
  preset: 'a4' | 'letter' | 'legal' | 'tabloid' | 'custom',
  customDims?: { widthPt: number; heightPt: number },
  pageRange: string = 'all'
): Promise<Uint8Array> {
  const SIZES = {
    a4: { width: 595.28, height: 841.89 },
    letter: { width: 612, height: 792 },
    legal: { width: 612, height: 1008 },
    tabloid: { width: 792, height: 1224 },
  };

  const target =
    preset === 'custom'
      ? {
          width: Math.max(72, customDims?.widthPt ?? 595.28),
          height: Math.max(72, customDims?.heightPt ?? 841.89),
        }
      : SIZES[preset];

  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();
  const targetSet = new Set(parsePageRanges(pageRange, total));

  for (let i = 0; i < total; i++) {
    if (!targetSet.has(i)) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    const srcPage = srcDoc.getPage(i);
    const { width: srcW, height: srcH } = srcPage.getSize();
    const isLandscape = srcW > srcH;
    const outW = isLandscape && preset !== 'custom' ? target.height : target.width;
    const outH = isLandscape && preset !== 'custom' ? target.width : target.height;

    const embedded = await outDoc.embedPage(srcPage);
    const outPage = outDoc.addPage([outW, outH]);
    const scale = Math.min(outW / srcW, outH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    outPage.drawPage(embedded, {
      x: (outW - drawW) / 2,
      y: (outH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Merges multiple PDF files, supporting per-file page ranges and optional blank separator pages.
 */
export async function mergePdfs(
  items: MergeItem[],
  options?: { insertBlankSeparators?: boolean; title?: string }
): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('Add at least one PDF file to merge.');
  }

  const outDoc = await PDFDocument.create();
  if (options?.title) {
    outDoc.setTitle(options.title);
  }
  outDoc.setProducer('Pressmark');

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const srcDoc = await PDFDocument.load(item.bytes, { ignoreEncryption: true });
    const indices = parsePageRanges(item.pageRange, srcDoc.getPageCount());
    if (indices.length === 0) continue;

    const copied = await outDoc.copyPages(srcDoc, indices);
    for (const page of copied) {
      outDoc.addPage(page);
    }

    if (options?.insertBlankSeparators && i < items.length - 1 && copied.length > 0) {
      const last = copied[copied.length - 1];
      const { width, height } = last.getSize();
      outDoc.addPage([width, height]);
    }
  }

  if (outDoc.getPageCount() === 0) {
    throw new Error('No pages matched the specified page ranges.');
  }

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Splits a PDF either by extracting a single PDF, splitting every N pages, or splitting into individual 1-page PDFs.
 */
export async function splitPdf(
  bytes: Uint8Array,
  mode: 'extract-single' | 'every-n' | 'individual',
  options: { pageRange?: string; everyN?: number; baseName?: string }
): Promise<{ files: Array<{ name: string; bytes: Uint8Array }> }> {
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const baseName = (options.baseName || 'document').replace(/\.pdf$/i, '');

  if (mode === 'extract-single') {
    const indices = parsePageRanges(options.pageRange || 'all', total);
    if (indices.length === 0) {
      throw new Error('No valid pages selected for extraction.');
    }
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(srcDoc, indices);
    copied.forEach((p) => outDoc.addPage(p));
    return {
      files: [
        {
          name: `${baseName}_extracted.pdf`,
          bytes: await outDoc.save({ useObjectStreams: true }),
        },
      ],
    };
  }

  if (mode === 'every-n') {
    const chunkSize = Math.max(1, options.everyN || 1);
    const files: Array<{ name: string; bytes: Uint8Array }> = [];
    let part = 1;
    for (let i = 0; i < total; i += chunkSize) {
      const indices = Array.from(
        { length: Math.min(chunkSize, total - i) },
        (_, k) => i + k
      );
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(srcDoc, indices);
      copied.forEach((p) => outDoc.addPage(p));
      files.push({
        name: `${baseName}_part${String(part).padStart(2, '0')}.pdf`,
        bytes: await outDoc.save({ useObjectStreams: true }),
      });
      part++;
    }
    return { files };
  }

  // individual
  const indices = parsePageRanges(options.pageRange || 'all', total);
  const files: Array<{ name: string; bytes: Uint8Array }> = [];
  for (const idx of indices) {
    const outDoc = await PDFDocument.create();
    const [copied] = await outDoc.copyPages(srcDoc, [idx]);
    outDoc.addPage(copied);
    files.push({
      name: `${baseName}_page_${String(idx + 1).padStart(3, '0')}.pdf`,
      bytes: await outDoc.save({ useObjectStreams: true }),
    });
  }
  return { files };
}

export async function bundleFilesAsZip(
  files: Array<{ name: string; data: Uint8Array | Blob }>
): Promise<Blob> {
  const zip = new JSZip();
  for (const f of files) {
    zip.file(f.name, f.data);
  }
  return zip.generateAsync({ type: 'blob' });
}

/**
 * Applies page reordering, rotation, duplication, deletion, and blank page insertions.
 */
export async function organizePdf(
  bytes: Uint8Array,
  plan: PagePlanItem[]
): Promise<Uint8Array> {
  const active = plan.filter((p) => !p.deleted);
  if (active.length === 0) {
    throw new Error('Cannot save an empty PDF with zero pages.');
  }

  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();

  // Copy existing metadata cleanly
  const title = srcDoc.getTitle();
  const author = srcDoc.getAuthor();
  if (title) outDoc.setTitle(title);
  if (author) outDoc.setAuthor(author);

  const firstSrcPage = srcDoc.getPageCount() > 0 ? srcDoc.getPage(0) : null;
  const fallbackSize = firstSrcPage ? firstSrcPage.getSize() : { width: 595.28, height: 841.89 };

  for (const item of active) {
    if (item.sourcePageIndex < 0) {
      const blank = outDoc.addPage([fallbackSize.width, fallbackSize.height]);
      if (item.rotation) {
        blank.setRotation(degrees(item.rotation));
      }
    } else {
      const [copied] = await outDoc.copyPages(srcDoc, [item.sourcePageIndex]);
      const baseAngle = copied.getRotation().angle;
      const finalAngle = (((baseAngle + item.rotation) % 360) + 360) % 360;
      copied.setRotation(degrees(finalAngle));
      outDoc.addPage(copied);
    }
  }

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Compresses a PDF either structurally (lossless) or by rasterizing & JPEG-recompressing pages.
 */
export async function compressPdf(
  bytes: Uint8Array,
  options: CompressionOptions,
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  if (options.preset === 'lossless' && !options.grayscale) {
    const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const outDoc = await PDFDocument.create();
    const indices = srcDoc.getPageIndices();
    const copied = await outDoc.copyPages(srcDoc, indices);
    copied.forEach((p) => outDoc.addPage(p));
    if (!options.stripMetadata) {
      const title = srcDoc.getTitle();
      const author = srcDoc.getAuthor();
      if (title) outDoc.setTitle(title);
      if (author) outDoc.setAuthor(author);
    }
    return outDoc.save({ useObjectStreams: true });
  }

  const pdfJsDoc = await loadPdfJsDocument(bytes);
  const outDoc = await PDFDocument.create();
  const total = pdfJsDoc.numPages;

  try {
    for (let i = 1; i <= total; i++) {
      onProgress?.(i, total);
      const page = await pdfJsDoc.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const { blob } = await renderPageToBlob(pdfJsDoc, i, {
        scale: options.scale,
        format: 'jpeg',
        quality: options.quality,
        grayscale: options.grayscale,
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

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Exports PDF pages as PNG, JPEG, or WebP images.
 */
export async function exportPdfToImages(
  bytes: Uint8Array,
  options: PdfToImageOptions,
  onProgress?: (current: number, total: number) => void
): Promise<Array<{ pageNumber: number; name: string; blob: Blob; dataUrl: string; width: number; height: number }>> {
  const pdfJsDoc = await loadPdfJsDocument(bytes);
  try {
    const indices = parsePageRanges(options.pageRange, pdfJsDoc.numPages);
    const results: Array<{
      pageNumber: number;
      name: string;
      blob: Blob;
      dataUrl: string;
      width: number;
      height: number;
    }> = [];

    for (let k = 0; k < indices.length; k++) {
      const pageNum = indices[k] + 1;
      onProgress?.(k + 1, indices.length);
      const rendered = await renderPageToBlob(pdfJsDoc, pageNum, {
        scale: options.scale,
        format: options.format,
        quality: options.quality,
      });
      const ext = options.format === 'jpeg' ? 'jpg' : options.format;
      results.push({
        pageNumber: pageNum,
        name: `page_${String(pageNum).padStart(3, '0')}.${ext}`,
        ...rendered,
      });
    }
    return results;
  } finally {
    await pdfJsDoc.cleanup();
  }
}

/**
 * Converts a list of images into a multi-page PDF.
 */
export async function imagesToPdf(
  items: ImageToPdfItem[],
  options: ImageToPdfOptions
): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('Add at least one image to build a PDF.');
  }

  const doc = await PDFDocument.create();
  doc.setProducer('Pressmark');

  const PAGE_SIZES = {
    a4: { width: 595.28, height: 841.89 },
    letter: { width: 612, height: 792 },
  };

  for (const item of items) {
    let embedded;
    if (item.mimeType === 'image/png') {
      embedded = await doc.embedPng(item.bytes);
    } else {
      embedded = await doc.embedJpg(item.bytes);
    }

    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW: number;
    let pageH: number;

    if (options.pageSize === 'auto') {
      pageW = imgW + options.margin * 2;
      pageH = imgH + options.margin * 2;
    } else {
      const base = PAGE_SIZES[options.pageSize];
      const isLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && imgW > imgH);
      pageW = isLandscape ? base.height : base.width;
      pageH = isLandscape ? base.width : base.height;
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(10, pageW - options.margin * 2);
    const availH = Math.max(10, pageH - options.margin * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return doc.save({ useObjectStreams: true });
}

/**
 * Scales and centers selected PDF pages onto a target standard or custom page size.
 */
export async function resizePdfPages(
  bytes: Uint8Array,
  preset: 'a4' | 'letter' | 'legal' | 'tabloid' | 'custom',
  customDims?: { widthPt: number; heightPt: number },
  pageRange: string = 'all'
): Promise<Uint8Array> {
  const SIZES = {
    a4: { width: 595.28, height: 841.89 },
    letter: { width: 612, height: 792 },
    legal: { width: 612, height: 1008 },
    tabloid: { width: 792, height: 1224 },
  };

  const target =
    preset === 'custom'
      ? {
          width: Math.max(72, customDims?.widthPt ?? 595.28),
          height: Math.max(72, customDims?.heightPt ?? 841.89),
        }
      : SIZES[preset];

  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();
  const targetSet = new Set(parsePageRanges(pageRange, total));

  for (let i = 0; i < total; i++) {
    if (!targetSet.has(i)) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    const srcPage = srcDoc.getPage(i);
    const { width: srcW, height: srcH } = srcPage.getSize();
    const isLandscape = srcW > srcH;
    const outW = isLandscape && preset !== 'custom' ? target.height : target.width;
    const outH = isLandscape && preset !== 'custom' ? target.width : target.height;

    const embedded = await outDoc.embedPage(srcPage);
    const outPage = outDoc.addPage([outW, outH]);
    const scale = Math.min(outW / srcW, outH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    outPage.drawPage(embedded, {
      x: (outW - drawW) / 2,
      y: (outH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Maps visual normalized coordinates (nx, ny in 0..1 from top-left) onto unrotated PDF page coordinates.
 */
export function visualToPdfPoint(
  nx: number,
  ny: number,
  box: { x: number; y: number; width: number; height: number },
  rotationAngle: number
): { x: number; y: number } {
  const rot = ((rotationAngle % 360) + 360) % 360;
  if (rot === 90) {
    return {
      x: box.x + ny * box.width,
      y: box.y + nx * box.height,
    };
  }
  if (rot === 180) {
    return {
      x: box.x + (1 - nx) * box.width,
      y: box.y + ny * box.height,
    };
  }
  if (rot === 270) {
    return {
      x: box.x + (1 - ny) * box.width,
      y: box.y + (1 - nx) * box.height,
    };
  }
  // 0 deg
  return {
    x: box.x + nx * box.width,
    y: box.y + (1 - ny) * box.height,
  };
}

function getPageVisualBox(page: PDFPage): {
  box: { x: number; y: number; width: number; height: number };
  rotation: number;
  visualWidth: number;
  visualHeight: number;
} {
  const crop = page.getCropBox() || page.getMediaBox();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  const swapped = rot === 90 || rot === 270;
  return {
    box: crop,
    rotation: rot,
    visualWidth: swapped ? crop.height : crop.width,
    visualHeight: swapped ? crop.width : crop.height,
  };
}

/**
 * Applies text watermarks and page numbers across selected pages.
 */
export async function applyWatermarkAndNumbers(
  bytes: Uint8Array,
  watermark: WatermarkOptions,
  pageNumbers: PageNumberOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await doc.embedFont(StandardFonts.Helvetica);
  const total = doc.getPageCount();
  const targetIndices = new Set(parsePageRanges(watermark.pageRange || 'all', total));

  for (let i = 0; i < total; i++) {
    const page = doc.getPage(i);
    const { box, rotation, visualWidth, visualHeight } = getPageVisualBox(page);

    if (watermark.enabled && watermark.text.trim() && targetIndices.has(i)) {
      const { r, g, b } = hexToRgb(watermark.color);
      const wmText = watermark.text.trim();
      const size = watermark.fontSize;
      const textWidth = font.widthOfTextAtSize(wmText, size);

      if (watermark.layout === 'tiled') {
        const cols = 3;
        const rows = 4;
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            const nx = (col + 0.5) / cols;
            const ny = (row + 0.5) / rows;
            const anchor = visualToPdfPoint(nx, ny, box, rotation);
            page.drawText(wmText, {
              x: anchor.x - textWidth / 2,
              y: anchor.y,
              size,
              font,
              color: rgb(r, g, b),
              opacity: watermark.opacity,
              rotate: degrees(rotation + watermark.rotation),
            });
          }
        }
      } else {
        const angle = watermark.layout === 'diagonal' ? watermark.rotation : 0;
        const rad = (angle * Math.PI) / 180;
        // Center visually
        const nx = 0.5 - (Math.cos(rad) * (textWidth / 2)) / visualWidth;
        const ny = 0.5 + (Math.sin(rad) * (textWidth / 2)) / visualHeight;
        const anchor = visualToPdfPoint(nx, ny, box, rotation);
        page.drawText(wmText, {
          x: anchor.x,
          y: anchor.y,
          size,
          font,
          color: rgb(r, g, b),
          opacity: watermark.opacity,
          rotate: degrees(rotation + angle),
        });
      }
    }

    if (pageNumbers.enabled) {
      const displayNum = i + pageNumbers.startAt;
      const displayTotal = total + pageNumbers.startAt - 1;
      let label = String(displayNum);
      if (pageNumbers.format === 'n-of-total') {
        label = `${displayNum} / ${displayTotal}`;
      } else if (pageNumbers.format === 'page-n') {
        label = `Page ${displayNum}`;
      } else if (pageNumbers.format === 'page-n-of-total') {
        label = `Page ${displayNum} of ${displayTotal}`;
      }

      const { r, g, b } = hexToRgb(pageNumbers.color);
      const textW = regularFont.widthOfTextAtSize(label, pageNumbers.fontSize);
      const marginX = pageNumbers.margin / visualWidth;
      const marginY = pageNumbers.margin / visualHeight;

      const isTop = pageNumbers.position.startsWith('top');
      const isLeft = pageNumbers.position.endsWith('left');
      const isRight = pageNumbers.position.endsWith('right');

      let nx = 0.5 - textW / 2 / visualWidth;
      if (isLeft) nx = marginX;
      if (isRight) nx = 1 - marginX - textW / visualWidth;

      const ny = isTop ? marginY + pageNumbers.fontSize / visualHeight : 1 - marginY;
      const anchor = visualToPdfPoint(nx, ny, box, rotation);

      page.drawText(label, {
        x: anchor.x,
        y: anchor.y,
        size: pageNumbers.fontSize,
        font: regularFont,
        color: rgb(r, g, b),
        rotate: degrees(rotation),
      });
    }
  }

  return doc.save({ useObjectStreams: true });
}

/**
 * Scales and centers selected PDF pages onto a target standard or custom page size.
 */
export async function resizePdfPages(
  bytes: Uint8Array,
  preset: 'a4' | 'letter' | 'legal' | 'tabloid' | 'custom',
  customDims?: { widthPt: number; heightPt: number },
  pageRange: string = 'all'
): Promise<Uint8Array> {
  const SIZES = {
    a4: { width: 595.28, height: 841.89 },
    letter: { width: 612, height: 792 },
    legal: { width: 612, height: 1008 },
    tabloid: { width: 792, height: 1224 },
  };

  const target =
    preset === 'custom'
      ? {
          width: Math.max(72, customDims?.widthPt ?? 595.28),
          height: Math.max(72, customDims?.heightPt ?? 841.89),
        }
      : SIZES[preset];

  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();
  const targetSet = new Set(parsePageRanges(pageRange, total));

  for (let i = 0; i < total; i++) {
    if (!targetSet.has(i)) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    const srcPage = srcDoc.getPage(i);
    const { width: srcW, height: srcH } = srcPage.getSize();
    const isLandscape = srcW > srcH;
    const outW = isLandscape && preset !== 'custom' ? target.height : target.width;
    const outH = isLandscape && preset !== 'custom' ? target.width : target.height;

    const embedded = await outDoc.embedPage(srcPage);
    const outPage = outDoc.addPage([outW, outH]);
    const scale = Math.min(outW / srcW, outH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    outPage.drawPage(embedded, {
      x: (outW - drawW) / 2,
      y: (outH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Updates or strips PDF metadata and optionally flattens AcroForm fields.
 */
export async function updateMetadataAndFlatten(
  bytes: Uint8Array,
  metadata: PdfMetadataInfo,
  options: { stripAllMetadata?: boolean; flattenForms?: boolean }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });

  if (options.stripAllMetadata) {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setCreator('');
    doc.setProducer('');
    doc.setCreationDate(new Date(0));
    doc.setModificationDate(new Date(0));
  } else {
    doc.setTitle(metadata.title, { showInWindowTitleBar: true });
    doc.setAuthor(metadata.author);
    doc.setSubject(metadata.subject);
    doc.setKeywords(
      metadata.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
    );
    doc.setCreator(metadata.creator);
    doc.setProducer(metadata.producer);

    if (metadata.creationDate) {
      const cDate = new Date(metadata.creationDate);
      if (!Number.isNaN(cDate.getTime())) {
        doc.setCreationDate(cDate);
      }
    }
    if (metadata.modificationDate) {
      const mDate = new Date(metadata.modificationDate);
      if (!Number.isNaN(mDate.getTime())) {
        doc.setModificationDate(mDate);
      }
    }
  }

  if (options.flattenForms) {
    try {
      const form = doc.getForm();
      form.flatten();
    } catch {
      // Document may not contain AcroForm fields
    }
  }

  return doc.save({ useObjectStreams: true });
}

/**
 * Scales and centers selected PDF pages onto a target standard or custom page size.
 */
export async function resizePdfPages(
  bytes: Uint8Array,
  preset: 'a4' | 'letter' | 'legal' | 'tabloid' | 'custom',
  customDims?: { widthPt: number; heightPt: number },
  pageRange: string = 'all'
): Promise<Uint8Array> {
  const SIZES = {
    a4: { width: 595.28, height: 841.89 },
    letter: { width: 612, height: 792 },
    legal: { width: 612, height: 1008 },
    tabloid: { width: 792, height: 1224 },
  };

  const target =
    preset === 'custom'
      ? {
          width: Math.max(72, customDims?.widthPt ?? 595.28),
          height: Math.max(72, customDims?.heightPt ?? 841.89),
        }
      : SIZES[preset];

  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();
  const targetSet = new Set(parsePageRanges(pageRange, total));

  for (let i = 0; i < total; i++) {
    if (!targetSet.has(i)) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    const srcPage = srcDoc.getPage(i);
    const { width: srcW, height: srcH } = srcPage.getSize();
    const isLandscape = srcW > srcH;
    const outW = isLandscape && preset !== 'custom' ? target.height : target.width;
    const outH = isLandscape && preset !== 'custom' ? target.width : target.height;

    const embedded = await outDoc.embedPage(srcPage);
    const outPage = outDoc.addPage([outW, outH]);
    const scale = Math.min(outW / srcW, outH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    outPage.drawPage(embedded, {
      x: (outW - drawW) / 2,
      y: (outH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Crops PDF pages using normalized inset margins (0..0.4 from each visual edge).
 */
export async function cropPdfPages(
  bytes: Uint8Array,
  margins: CropMargins,
  pageRange: string = 'all'
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const indices = parsePageRanges(pageRange, doc.getPageCount());

  for (const idx of indices) {
    const page = doc.getPage(idx);
    const { box, rotation } = getPageVisualBox(page);

    const p1 = visualToPdfPoint(margins.left, margins.top, box, rotation);
    const p2 = visualToPdfPoint(1 - margins.right, 1 - margins.bottom, box, rotation);

    const minX = Math.min(p1.x, p2.x);
    const maxX = Math.max(p1.x, p2.x);
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);

    const newW = Math.max(20, maxX - minX);
    const newH = Math.max(20, maxY - minY);
    page.setCropBox(minX, minY, newW, newH);
  }

  return doc.save({ useObjectStreams: true });
}

/**
 * Scales and centers selected PDF pages onto a target standard or custom page size.
 */
export async function resizePdfPages(
  bytes: Uint8Array,
  preset: 'a4' | 'letter' | 'legal' | 'tabloid' | 'custom',
  customDims?: { widthPt: number; heightPt: number },
  pageRange: string = 'all'
): Promise<Uint8Array> {
  const SIZES = {
    a4: { width: 595.28, height: 841.89 },
    letter: { width: 612, height: 792 },
    legal: { width: 612, height: 1008 },
    tabloid: { width: 792, height: 1224 },
  };

  const target =
    preset === 'custom'
      ? {
          width: Math.max(72, customDims?.widthPt ?? 595.28),
          height: Math.max(72, customDims?.heightPt ?? 841.89),
        }
      : SIZES[preset];

  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();
  const targetSet = new Set(parsePageRanges(pageRange, total));

  for (let i = 0; i < total; i++) {
    if (!targetSet.has(i)) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    const srcPage = srcDoc.getPage(i);
    const { width: srcW, height: srcH } = srcPage.getSize();
    const isLandscape = srcW > srcH;
    const outW = isLandscape && preset !== 'custom' ? target.height : target.width;
    const outH = isLandscape && preset !== 'custom' ? target.width : target.height;

    const embedded = await outDoc.embedPage(srcPage);
    const outPage = outDoc.addPage([outW, outH]);
    const scale = Math.min(outW / srcW, outH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    outPage.drawPage(embedded, {
      x: (outW - drawW) / 2,
      y: (outH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return outDoc.save({ useObjectStreams: true });
}

async function resolveFont(
  doc: PDFDocument,
  cache: Map<string, PDFFont>,
  family: AnnotationFont,
  bold?: boolean,
  italic?: boolean
): Promise<PDFFont> {
  const key = `${family}-${bold ? 'B' : ''}-${italic ? 'I' : ''}`;
  const existing = cache.get(key);
  if (existing) return existing;

  let std = StandardFonts.Helvetica;
  if (family === 'Helvetica') {
    if (bold && italic) std = StandardFonts.HelveticaBoldOblique;
    else if (bold) std = StandardFonts.HelveticaBold;
    else if (italic) std = StandardFonts.HelveticaOblique;
    else std = StandardFonts.Helvetica;
  } else if (family === 'TimesRoman') {
    if (bold && italic) std = StandardFonts.TimesRomanBoldItalic;
    else if (bold) std = StandardFonts.TimesRomanBold;
    else if (italic) std = StandardFonts.TimesRomanItalic;
    else std = StandardFonts.TimesRoman;
  } else if (family === 'Courier') {
    if (bold && italic) std = StandardFonts.CourierBoldOblique;
    else if (bold) std = StandardFonts.CourierBold;
    else if (italic) std = StandardFonts.CourierOblique;
    else std = StandardFonts.Courier;
  }

  const font = await doc.embedFont(std);
  cache.set(key, font);
  return font;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const parts = dataUrl.split(',');
  const base64 = parts[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Applies page plan (rotations, reorder, blank inserts, deletions) and bakes all visual editor annotations into the PDF.
 */
export async function bakeAnnotationsToPdf(
  bytes: Uint8Array,
  pagePlan: PagePlanItem[],
  annotations: PdfAnnotation[]
): Promise<Uint8Array> {
  // First materialize the page plan so page count, order, and rotations match editor state
  const organizedBytes = await organizePdf(bytes, pagePlan);
  const doc = await PDFDocument.load(organizedBytes, { ignoreEncryption: true });
  const activePlan = pagePlan.filter((p) => !p.deleted);

  const fontCache = new Map<string, PDFFont>();
  const stampFont = await doc.embedFont(StandardFonts.HelveticaBold);

  for (let pageIdx = 0; pageIdx < activePlan.length; pageIdx++) {
    const planItem = activePlan[pageIdx];
    const pageAnns = annotations.filter((a) => a.pageId === planItem.id);
    if (pageAnns.length === 0) continue;

    const page = doc.getPage(pageIdx);
    const { box, rotation, visualWidth, visualHeight } = getPageVisualBox(page);

    for (const ann of pageAnns) {
      if (ann.type === 'shape') {
        const stroke = hexToRgb(ann.strokeColor);
        const fill = ann.fillColor ? hexToRgb(ann.fillColor) : undefined;

        if (ann.shapeKind === 'line' || ann.shapeKind === 'arrow') {
          const start = visualToPdfPoint(ann.x, ann.y, box, rotation);
          const x2 = ann.x2 ?? ann.x + ann.width;
          const y2 = ann.y2 ?? ann.y + ann.height;
          const end = visualToPdfPoint(x2, y2, box, rotation);

          page.drawLine({
            start,
            end,
            thickness: ann.strokeWidth,
            color: rgb(stroke.r, stroke.g, stroke.b),
            opacity: ann.opacity,
            lineCap: LineCapStyle.Round,
          });

          if (ann.shapeKind === 'arrow') {
            const dx = (x2 - ann.x) * visualWidth;
            const dy = (y2 - ann.y) * visualHeight;
            const angle = Math.atan2(dy, dx);
            const headLen = Math.max(10, ann.strokeWidth * 4);
            const spread = Math.PI / 6;

            const h1x = x2 - (headLen * Math.cos(angle - spread)) / visualWidth;
            const h1y = y2 - (headLen * Math.sin(angle - spread)) / visualHeight;
            const h2x = x2 - (headLen * Math.cos(angle + spread)) / visualWidth;
            const h2y = y2 - (headLen * Math.sin(angle + spread)) / visualHeight;

            page.drawLine({
              start: end,
              end: visualToPdfPoint(h1x, h1y, box, rotation),
              thickness: ann.strokeWidth,
              color: rgb(stroke.r, stroke.g, stroke.b),
              opacity: ann.opacity,
              lineCap: LineCapStyle.Round,
            });
            page.drawLine({
              start: end,
              end: visualToPdfPoint(h2x, h2y, box, rotation),
              thickness: ann.strokeWidth,
              color: rgb(stroke.r, stroke.g, stroke.b),
              opacity: ann.opacity,
              lineCap: LineCapStyle.Round,
            });
          }
        } else if (ann.shapeKind === 'ellipse') {
          const center = visualToPdfPoint(
            ann.x + ann.width / 2,
            ann.y + ann.height / 2,
            box,
            rotation
          );
          const swapped = rotation === 90 || rotation === 270;
          const rx = (ann.width * visualWidth) / 2;
          const ry = (ann.height * visualHeight) / 2;
          page.drawEllipse({
            x: center.x,
            y: center.y,
            xScale: swapped ? ry : rx,
            yScale: swapped ? rx : ry,
            borderColor: rgb(stroke.r, stroke.g, stroke.b),
            borderWidth: ann.strokeWidth,
            color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
            opacity: ann.opacity,
            borderOpacity: ann.opacity,
          });
        } else {
          // rect or whiteout
          const anchor = visualToPdfPoint(ann.x, ann.y + ann.height, box, rotation);
          const wPt = ann.width * visualWidth;
          const hPt = ann.height * visualHeight;
          const isWhiteout = ann.shapeKind === 'whiteout';
          page.drawRectangle({
            x: anchor.x,
            y: anchor.y,
            width: wPt,
            height: hPt,
            color: isWhiteout
              ? rgb(1, 1, 1)
              : fill
                ? rgb(fill.r, fill.g, fill.b)
                : undefined,
            borderColor: isWhiteout ? undefined : rgb(stroke.r, stroke.g, stroke.b),
            borderWidth: isWhiteout ? 0 : ann.strokeWidth,
            opacity: isWhiteout ? 1 : ann.opacity,
            borderOpacity: ann.opacity,
            rotate: degrees(rotation),
          });
        }
      } else if (ann.type === 'path') {
        if (ann.points.length < 2) continue;
        const stroke = hexToRgb(ann.strokeColor);
        const thickness = ann.isHighlighter ? ann.strokeWidth * 3.5 : ann.strokeWidth;
        const opacity = ann.isHighlighter ? Math.min(ann.opacity, 0.36) : ann.opacity;

        for (let i = 1; i < ann.points.length; i++) {
          const p0 = visualToPdfPoint(ann.points[i - 1].x, ann.points[i - 1].y, box, rotation);
          const p1 = visualToPdfPoint(ann.points[i].x, ann.points[i].y, box, rotation);
          page.drawLine({
            start: p0,
            end: p1,
            thickness,
            color: rgb(stroke.r, stroke.g, stroke.b),
            opacity,
            lineCap: LineCapStyle.Round,
          });
        }
      } else if (ann.type === 'text') {
        const font = await resolveFont(doc, fontCache, ann.fontFamily, ann.bold, ann.italic);
        const color = hexToRgb(ann.color);
        const wPt = ann.width * visualWidth;
        const hPt = ann.height * visualHeight;

        if (ann.backgroundColor && ann.backgroundColor !== 'transparent') {
          const bg = hexToRgb(ann.backgroundColor);
          const bgAnchor = visualToPdfPoint(ann.x, ann.y + ann.height, box, rotation);
          page.drawRectangle({
            x: bgAnchor.x,
            y: bgAnchor.y,
            width: wPt,
            height: hPt,
            color: rgb(bg.r, bg.g, bg.b),
            opacity: ann.opacity,
            rotate: degrees(rotation),
          });
        }

        const lines = ann.text.split('\n');
        const lineHeight = ann.fontSize * 1.25;
        lines.forEach((line, lIdx) => {
          if (!line) return;
          const baselineNy = ann.y + ((lIdx + 0.85) * lineHeight) / visualHeight;
          const anchor = visualToPdfPoint(ann.x + 4 / visualWidth, baselineNy, box, rotation);
          page.drawText(line, {
            x: anchor.x,
            y: anchor.y,
            size: ann.fontSize,
            font,
            color: rgb(color.r, color.g, color.b),
            opacity: ann.opacity,
            rotate: degrees(rotation),
          });
        });
      } else if (ann.type === 'image') {
        const imgBytes = dataUrlToBytes(ann.dataUrl);
        const embedded =
          ann.mimeType === 'image/png'
            ? await doc.embedPng(imgBytes)
            : await doc.embedJpg(imgBytes);
        const anchor = visualToPdfPoint(ann.x, ann.y + ann.height, box, rotation);
        page.drawImage(embedded, {
          x: anchor.x,
          y: anchor.y,
          width: ann.width * visualWidth,
          height: ann.height * visualHeight,
          opacity: ann.opacity,
          rotate: degrees(rotation),
        });
      } else if (ann.type === 'stamp') {
        const c = hexToRgb(ann.color);
        const wPt = ann.width * visualWidth;
        const hPt = ann.height * visualHeight;
        const anchor = visualToPdfPoint(ann.x, ann.y + ann.height, box, rotation);
        page.drawRectangle({
          x: anchor.x,
          y: anchor.y,
          width: wPt,
          height: hPt,
          borderColor: rgb(c.r, c.g, c.b),
          borderWidth: 2,
          color: rgb(c.r, c.g, c.b),
          opacity: 0.08,
          borderOpacity: ann.opacity,
          rotate: degrees(rotation),
        });

        const fontSize = Math.max(10, Math.min(18, hPt * 0.48));
        const textW = stampFont.widthOfTextAtSize(ann.label, fontSize);
        const textNx = ann.x + Math.max(0.01, (ann.width - textW / visualWidth) / 2);
        const textNy = ann.y + ann.height * 0.65;
        const textAnchor = visualToPdfPoint(textNx, textNy, box, rotation);
        page.drawText(ann.label, {
          x: textAnchor.x,
          y: textAnchor.y,
          size: fontSize,
          font: stampFont,
          color: rgb(c.r, c.g, c.b),
          opacity: ann.opacity,
          rotate: degrees(rotation),
        });
      }
    }
  }

  return doc.save({ useObjectStreams: true });
}

/**
 * Scales and centers selected PDF pages onto a target standard or custom page size.
 */
export async function resizePdfPages(
  bytes: Uint8Array,
  preset: 'a4' | 'letter' | 'legal' | 'tabloid' | 'custom',
  customDims?: { widthPt: number; heightPt: number },
  pageRange: string = 'all'
): Promise<Uint8Array> {
  const SIZES = {
    a4: { width: 595.28, height: 841.89 },
    letter: { width: 612, height: 792 },
    legal: { width: 612, height: 1008 },
    tabloid: { width: 792, height: 1224 },
  };

  const target =
    preset === 'custom'
      ? {
          width: Math.max(72, customDims?.widthPt ?? 595.28),
          height: Math.max(72, customDims?.heightPt ?? 841.89),
        }
      : SIZES[preset];

  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();
  const targetSet = new Set(parsePageRanges(pageRange, total));

  for (let i = 0; i < total; i++) {
    if (!targetSet.has(i)) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    const srcPage = srcDoc.getPage(i);
    const { width: srcW, height: srcH } = srcPage.getSize();
    const isLandscape = srcW > srcH;
    const outW = isLandscape && preset !== 'custom' ? target.height : target.width;
    const outH = isLandscape && preset !== 'custom' ? target.width : target.height;

    const embedded = await outDoc.embedPage(srcPage);
    const outPage = outDoc.addPage([outW, outH]);
    const scale = Math.min(outW / srcW, outH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    outPage.drawPage(embedded, {
      x: (outW - drawW) / 2,
      y: (outH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return outDoc.save({ useObjectStreams: true });
}
