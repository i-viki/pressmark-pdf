export type ToolId =
  | 'editor'
  | 'merge'
  | 'split'
  | 'organize'
  | 'compress'
  | 'pdf-to-img'
  | 'img-to-pdf'
  | 'watermark'
  | 'protect-meta'
  | 'unlock'
  | 'extract-text';

export interface LoadedPdf {
  id: string;
  name: string;
  bytes: Uint8Array;
  size: number;
  pageCount: number;
}

export interface PagePlanItem {
  id: string;
  sourcePageIndex: number; // -1 means inserted blank page
  rotation: 0 | 90 | 180 | 270;
  deleted?: boolean;
  label?: string;
}

export type EditorToolMode =
  | 'select'
  | 'text'
  | 'pen'
  | 'highlighter'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'whiteout'
  | 'signature'
  | 'image'
  | 'stamp';

export type AnnotationFont = 'Helvetica' | 'TimesRoman' | 'Courier';

export interface BaseAnnotation {
  id: string;
  pageId: string;
  type:
    | 'text'
    | 'path'
    | 'shape'
    | 'image'
    | 'stamp';
  // Normalized coordinates (0..1) relative to rendered visual page dimensions
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}

export interface TextAnnotation extends BaseAnnotation {
  type: 'text';
  text: string;
  fontSize: number; // relative to standard 72dpi page width or pt
  fontFamily: AnnotationFont;
  color: string;
  backgroundColor?: string;
  bold?: boolean;
  italic?: boolean;
}

export interface PathPoint {
  x: number; // 0..1 normalized to page
  y: number; // 0..1 normalized to page
}

export interface PathAnnotation extends BaseAnnotation {
  type: 'path';
  points: PathPoint[];
  strokeColor: string;
  strokeWidth: number; // in pt
  isHighlighter?: boolean;
}

export interface ShapeAnnotation extends BaseAnnotation {
  type: 'shape';
  shapeKind: 'rect' | 'ellipse' | 'line' | 'arrow' | 'whiteout';
  strokeColor: string;
  fillColor?: string;
  strokeWidth: number;
  // For line/arrow, start & end normalized coords
  x2?: number;
  y2?: number;
}

export interface ImageAnnotation extends BaseAnnotation {
  type: 'image';
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
  isSignature?: boolean;
}

export interface StampAnnotation extends BaseAnnotation {
  type: 'stamp';
  label: string;
  color: string;
}

export type PdfAnnotation =
  | TextAnnotation
  | PathAnnotation
  | ShapeAnnotation
  | ImageAnnotation
  | StampAnnotation;

export interface CropMargins {
  top: number; // 0..0.4
  right: number;
  bottom: number;
  left: number;
}

export type CompressionPreset = 'lossless' | 'balanced' | 'high' | 'maximum' | 'grayscale';

export interface CompressionOptions {
  preset: CompressionPreset;
  scale: number; // 0.5 - 1.5
  quality: number; // 0.2 - 0.95
  grayscale: boolean;
  stripMetadata: boolean;
}

export type ImageExportFormat = 'png' | 'jpeg' | 'webp';

export interface PdfToImageOptions {
  format: ImageExportFormat;
  scale: number; // 1, 1.5, 2, 3
  quality: number; // 0.5 - 1
  pageRange: string;
}

export interface ImageToPdfItem {
  id: string;
  name: string;
  dataUrl: string;
  bytes: Uint8Array;
  mimeType: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
  size: number;
}

export interface ImageToPdfOptions {
  pageSize: 'auto' | 'a4' | 'letter';
  orientation: 'auto' | 'portrait' | 'landscape';
  margin: number; // pt
}

export interface WatermarkOptions {
  enabled: boolean;
  text: string;
  fontSize: number;
  color: string;
  opacity: number;
  rotation: number;
  layout: 'diagonal' | 'center' | 'tiled';
  pageRange: string;
}

export interface PageNumberOptions {
  enabled: boolean;
  format: 'n' | 'n-of-total' | 'page-n' | 'page-n-of-total';
  position:
    | 'bottom-center'
    | 'bottom-right'
    | 'bottom-left'
    | 'top-center'
    | 'top-right'
    | 'top-left';
  fontSize: number;
  color: string;
  startAt: number;
  margin: number;
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate?: string;
  modificationDate?: string;
}

export interface PdfPageProperty {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  rotation: number;
  orientation: 'Portrait' | 'Landscape' | 'Square';
  mediaBox: [number, number, number, number];
  cropBox: [number, number, number, number];
}

export interface PdfDocumentProperties {
  pdfVersion: string;
  pageCount: number;
  fileSizeBytes: number;
  isEncrypted: boolean;
  formFieldCount: number;
  formFields: Array<{ name: string; type: string }>;
  metadata: PdfMetadataInfo;
  pages: PdfPageProperty[];
}

export interface MergeItem {
  id: string;
  name: string;
  bytes: Uint8Array;
  size: number;
  pageCount: number;
  pageRange: string; // e.g., "all" or "1-3, 5"
}

export interface ExtractedPageText {
  pageNumber: number;
  text: string;
  wordCount: number;
}
