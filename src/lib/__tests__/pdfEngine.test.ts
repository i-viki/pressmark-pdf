import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  applyWatermarkAndNumbers,
  bakeAnnotationsToPdf,
  createSamplePdf,
  cropPdfPages,
  formatBytes,
  getPdfPageCount,
  inspectPdfProperties,
  mergePdfs,
  organizePdf,
  parsePageRanges,
  readPdfMetadata,
  resizePdfPages,
  splitPdf,
  updateMetadataAndFlatten,
  visualToPdfPoint,
} from '../pdfEngine';
import { parseQpdfEncryptionOutput } from '../qpdfService';
import type { PagePlanItem, PdfAnnotation } from '../../types/pdf';

describe('pdfEngine', () => {
  it('formats byte sizes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.00 KB');
    expect(formatBytes(1024 * 1024 * 3.5)).toBe('3.50 MB');
  });

  it('parses page ranges including open bounds, duplicates, and reverse', () => {
    expect(parsePageRanges('all', 5)).toEqual([0, 1, 2, 3, 4]);
    expect(parsePageRanges('1-3, 5', 6)).toEqual([0, 1, 2, 4]);
    expect(parsePageRanges('4-', 6)).toEqual([3, 4, 5]);
    expect(parsePageRanges('3-1, 2', 5)).toEqual([2, 1, 0]);
  });

  it('maps visual normalized points accurately across 0, 90, 180, 270 rotations', () => {
    const box = { x: 0, y: 0, width: 600, height: 800 };
    expect(visualToPdfPoint(0, 0, box, 0)).toEqual({ x: 0, y: 800 });
    expect(visualToPdfPoint(1, 1, box, 0)).toEqual({ x: 600, y: 0 });
    expect(visualToPdfPoint(0, 0, box, 90)).toEqual({ x: 0, y: 0 });
    expect(visualToPdfPoint(1, 0, box, 90)).toEqual({ x: 0, y: 800 });
    expect(visualToPdfPoint(0, 0, box, 180)).toEqual({ x: 600, y: 0 });
    expect(visualToPdfPoint(0, 0, box, 270)).toEqual({ x: 600, y: 800 });
  });

  it('creates sample PDF, merges, splits, and organizes pages', async () => {
    const sample = await createSamplePdf();
    expect(await getPdfPageCount(sample)).toBe(3);

    // Merge 2 copies with range and separator
    const merged = await mergePdfs(
      [
        { id: '1', name: 'a.pdf', bytes: sample, size: sample.length, pageCount: 3, pageRange: '1-2' },
        { id: '2', name: 'b.pdf', bytes: sample, size: sample.length, pageCount: 3, pageRange: '3' },
      ],
      { insertBlankSeparators: true, title: 'Merged Test' }
    );
    expect(await getPdfPageCount(merged)).toBe(4); // 2 + 1 blank + 1

    // Split every 2 pages
    const splitRes = await splitPdf(merged, 'every-n', { everyN: 2, baseName: 'test' });
    expect(splitRes.files).toHaveLength(2);
    expect(await getPdfPageCount(splitRes.files[0].bytes)).toBe(2);
    expect(await getPdfPageCount(splitRes.files[1].bytes)).toBe(2);

    // Organize: rotate page 1 by 90, duplicate page 2, insert blank, delete page 3
    const plan: PagePlanItem[] = [
      { id: 'p1', sourcePageIndex: 0, rotation: 90 },
      { id: 'p2', sourcePageIndex: 1, rotation: 180 },
      { id: 'p2-dup', sourcePageIndex: 1, rotation: 0 },
      { id: 'blank', sourcePageIndex: -1, rotation: 0 },
      { id: 'p3', sourcePageIndex: 2, rotation: 0, deleted: true },
    ];
    const organized = await organizePdf(sample, plan);
    expect(await getPdfPageCount(organized)).toBe(4);
    const orgDoc = await PDFDocument.load(organized);
    expect(orgDoc.getPage(0).getRotation().angle).toBe(90);
    expect(orgDoc.getPage(1).getRotation().angle).toBe(180);
  });

  it('applies watermarks, page numbers, metadata updates, crops, and bakes annotations', async () => {
    const sample = await createSamplePdf();
    const watermarked = await applyWatermarkAndNumbers(
      sample,
      {
        enabled: true,
        text: 'CONFIDENTIAL',
        fontSize: 42,
        color: '#ef4444',
        opacity: 0.25,
        rotation: -35,
        layout: 'diagonal',
        pageRange: 'all',
      },
      {
        enabled: true,
        format: 'page-n-of-total',
        position: 'bottom-center',
        fontSize: 10,
        color: '#334155',
        startAt: 1,
        margin: 24,
      }
    );
    expect(await getPdfPageCount(watermarked)).toBe(3);

    const updatedMeta = await updateMetadataAndFlatten(
      watermarked,
      {
        title: 'Updated Title',
        author: 'Tester',
        subject: 'QA',
        keywords: 'pdf, tools',
        creator: 'Pressmark',
        producer: 'Pressmark',
      },
      { flattenForms: true }
    );
    const meta = await readPdfMetadata(updatedMeta);
    expect(meta.title).toBe('Updated Title');
    expect(meta.author).toBe('Tester');

    const cropped = await cropPdfPages(updatedMeta, {
      top: 0.05,
      right: 0.05,
      bottom: 0.05,
      left: 0.05,
    });
    const cropDoc = await PDFDocument.load(cropped);
    const cropBox = cropDoc.getPage(0).getCropBox();
    expect(cropBox.width).toBeLessThan(595);

    const plan: PagePlanItem[] = [
      { id: 'p1', sourcePageIndex: 0, rotation: 90 },
      { id: 'p2', sourcePageIndex: 1, rotation: 0 },
      { id: 'p3', sourcePageIndex: 2, rotation: 0 },
    ];
    const annotations: PdfAnnotation[] = [
      {
        id: 'a1',
        pageId: 'p1',
        type: 'text',
        x: 0.1,
        y: 0.1,
        width: 0.3,
        height: 0.08,
        opacity: 1,
        text: 'Approved Note',
        fontSize: 14,
        fontFamily: 'Helvetica',
        color: '#111827',
        bold: true,
      },
      {
        id: 'a2',
        pageId: 'p1',
        type: 'shape',
        shapeKind: 'arrow',
        x: 0.2,
        y: 0.3,
        width: 0.2,
        height: 0.1,
        x2: 0.4,
        y2: 0.4,
        opacity: 1,
        strokeColor: '#ef4444',
        strokeWidth: 2,
      },
      {
        id: 'a3',
        pageId: 'p2',
        type: 'path',
        x: 0.1,
        y: 0.2,
        width: 0.3,
        height: 0.1,
        opacity: 0.4,
        strokeColor: '#facc15',
        strokeWidth: 4,
        isHighlighter: true,
        points: [
          { x: 0.1, y: 0.2 },
          { x: 0.4, y: 0.2 },
        ],
      },
      {
        id: 'a4',
        pageId: 'p3',
        type: 'stamp',
        x: 0.5,
        y: 0.5,
        width: 0.25,
        height: 0.08,
        opacity: 0.9,
        label: 'APPROVED',
        color: '#10b981',
      },
    ];
    const baked = await bakeAnnotationsToPdf(sample, plan, annotations);
    expect(await getPdfPageCount(baked)).toBe(3);
  });

  it('parses QPDF 12.4 encryption output for unlocked, owner-locked, and user-password PDFs', () => {
    expect(parseQpdfEncryptionOutput('File is not encrypted\n').status).toBe('unlocked');

    const ownerLockedOut = `
R = 6
P = -3904
extract for accessibility: allowed
extract for any purpose: not allowed
print low resolution: not allowed
print high resolution: not allowed
modify document assembly: not allowed
modify forms: not allowed
modify annotations: not allowed
modify anything: not allowed
stream encryption method: AESv3
`;
    const ownerInfo = parseQpdfEncryptionOutput(ownerLockedOut);
    expect(ownerInfo.status).toBe('owner-locked');
    expect(ownerInfo.keyLengthBits).toBe(256);
    expect(ownerInfo.encryptionMethod).toBe('AESv3');
    expect(ownerInfo.restrictions).toEqual([
      'High-res printing blocked',
      'Printing blocked',
      'Document modification blocked',
      'Annotations blocked',
      'Text & content copying blocked',
      'Form filling blocked',
      'Page assembly/reorder blocked',
    ]);

    const userPwOut = `Incorrect password supplied
R = 6
stream encryption method: AESv3
`;
    const userInfo = parseQpdfEncryptionOutput(userPwOut);
    expect(userInfo.status).toBe('user-password-required');
    expect(userInfo.keyLengthBits).toBe(256);
  });

  it('inspects PDF properties and resizes pages cleanly', async () => {
    const sample = await createSamplePdf();
    const props = await inspectPdfProperties(sample);
    expect(props.pageCount).toBe(3);
    expect(props.isEncrypted).toBe(false);
    expect(props.pages).toHaveLength(3);
    expect(props.pages[0].orientation).toBe('Portrait');
    expect(props.metadata.title).toBe('Pressmark Sample Document');

    const resized = await resizePdfPages(sample, 'letter');
    const resizedProps = await inspectPdfProperties(resized);
    expect(Math.round(resizedProps.pages[0].widthPt)).toBe(612);
    expect(Math.round(resizedProps.pages[0].heightPt)).toBe(792);
  });
});
