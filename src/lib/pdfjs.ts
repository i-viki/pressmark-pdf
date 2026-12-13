import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ExtractedPageText, ImageExportFormat } from '../types/pdf';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export async function loadPdfJsDocument(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  // Copy bytes to avoid pdfjs transferring/detaching the caller's underlying ArrayBuffer
  const data = new Uint8Array(bytes);
  const loadingTask = pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
  });
  return loadingTask.promise;
}

export interface RenderPageOptions {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number; // 1-indexed
  canvas: HTMLCanvasElement;
  scale?: number;
  extraRotation?: number; // 0, 90, 180, 270 added on top of page's intrinsic rotation
  pixelRatio?: number;
  shouldCancel?: () => boolean;
  onRenderTask?: (task: RenderTask) => void;
}

const activeTaskByCanvas = new WeakMap<HTMLCanvasElement, RenderTask>();
const pendingChainByCanvas = new WeakMap<HTMLCanvasElement, Promise<void>>();

export async function renderPageToCanvas({
  pdfDoc,
  pageNumber,
  canvas,
  scale = 1,
  extraRotation = 0,
  pixelRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  shouldCancel,
  onRenderTask,
}: RenderPageOptions): Promise<{ width: number; height: number }> {
  // Cancel any in-flight render on this canvas and wait for it to settle before starting a new one
  const prevTask = activeTaskByCanvas.get(canvas);
  if (prevTask) {
    try {
      prevTask.cancel();
    } catch {
      // ignore cancel errors
    }
  }
  const prevChain = pendingChainByCanvas.get(canvas) ?? Promise.resolve();

  let resolveChain!: () => void;
  const currentChain = new Promise<void>((res) => {
    resolveChain = res;
  });
  pendingChainByCanvas.set(canvas, currentChain);

  try {
    await prevChain.catch(() => {});
    if (shouldCancel?.()) {
      throw new Error('Rendering cancelled');
    }

    const page = await pdfDoc.getPage(pageNumber);
    if (shouldCancel?.()) {
      throw new Error('Rendering cancelled');
    }

    const totalRotation = (page.rotate + extraRotation) % 360;
    const cssViewport = page.getViewport({ scale, rotation: totalRotation });
    const renderViewport = page.getViewport({
      scale: scale * pixelRatio,
      rotation: totalRotation,
    });

    canvas.width = Math.max(1, Math.floor(renderViewport.width));
    canvas.height = Math.max(1, Math.floor(renderViewport.height));
    canvas.style.width = `${cssViewport.width}px`;
    canvas.style.height = `${cssViewport.height}px`;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const renderTask = page.render({
      canvas,
      viewport: renderViewport,
    });
    activeTaskByCanvas.set(canvas, renderTask);
    onRenderTask?.(renderTask);

    await renderTask.promise;
    return {
      width: cssViewport.width,
      height: cssViewport.height,
    };
  } finally {
    resolveChain();
  }
}

export async function renderPageToBlob(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  options: {
    scale: number;
    format: ImageExportFormat;
    quality: number;
    grayscale?: boolean;
    extraRotation?: number;
  }
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const page = await pdfDoc.getPage(pageNumber);
  const totalRotation = (page.rotate + (options.extraRotation ?? 0)) % 360;
  const viewport = page.getViewport({ scale: options.scale, rotation: totalRotation });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    viewport,
  }).promise;

  if (options.grayscale) {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = lum;
      data[i + 1] = lum;
      data[i + 2] = lum;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const mimeType =
    options.format === 'png'
      ? 'image/png'
      : options.format === 'webp'
        ? 'image/webp'
        : 'image/jpeg';

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))),
      mimeType,
      options.format === 'png' ? undefined : options.quality
    );
  });

  const dataUrl = canvas.toDataURL(
    mimeType,
    options.format === 'png' ? undefined : options.quality
  );

  return {
    blob,
    dataUrl,
    width: canvas.width,
    height: canvas.height,
  };
}

export async function extractPdfText(pdfDoc: PDFDocumentProxy): Promise<ExtractedPageText[]> {
  const results: ExtractedPageText[] = [];
  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const textContent = await page.getTextContent();
    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const str = item.str;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trimEnd());
        currentLine = str;
      } else {
        if (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')) {
          currentLine += ' ';
        }
        currentLine += str;
      }
      if (y !== null) lastY = y;
      if ('hasEOL' in item && item.hasEOL) {
        if (currentLine.trim()) lines.push(currentLine.trimEnd());
        currentLine = '';
        lastY = null;
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trimEnd());

    const text = lines.join('\n');
    const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
    results.push({
      pageNumber: i,
      text,
      wordCount,
    });
  }
  return results;
}
