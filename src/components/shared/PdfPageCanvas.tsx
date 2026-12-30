import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { renderPageToCanvas } from '../../lib/pdfjs';

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy | null;
  pageNumber: number; // 1-indexed, or <= 0 for blank page
  scale?: number;
  extraRotation?: number;
  className?: string;
  onRendered?: (dims: { width: number; height: number }) => void;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  scale = 0.35,
  extraRotation = 0,
  className = '',
  onRendered,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!pdfDoc || pageNumber <= 0) {
      // Render a crisp blank page preview
      const isSwapped = extraRotation === 90 || extraRotation === 270;
      const w = Math.round((isSwapped ? 842 : 595) * scale);
      const h = Math.round((isSwapped ? 595 : 842) * scale);
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      onRendered?.({ width: w, height: h });
      return;
    }

    let cancelled = false;
    let activeTask: RenderTask | null = null;
    setRendering(true);
    setError(null);

    renderPageToCanvas({
      pdfDoc,
      pageNumber,
      canvas,
      scale,
      extraRotation,
      shouldCancel: () => cancelled,
      onRenderTask: (task) => {
        activeTask = task;
        if (cancelled) {
          try {
            task.cancel();
          } catch {
            // ignore
          }
        }
      },
    })
      .then((res) => {
        if (!cancelled) {
          setRendering(false);
          onRendered?.({ width: res.width, height: res.height });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('Rendering cancelled')) return;
        setRendering(false);
        setError(msg);
      });

    return () => {
      cancelled = true;
      try {
        activeTask?.cancel();
      } catch {
        // ignore cancel errors
      }
    };
  }, [pdfDoc, pageNumber, scale, extraRotation]);

  return (
    <div className={`relative inline-flex items-center justify-center bg-white ${className}`}>
      <canvas ref={canvasRef} className="block max-w-full" />
      {rendering && (
        <div className="pointer-events-none absolute inset-0 bg-[var(--pm-surface-soft)]/60 animate-pulse" />
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--pm-surface-soft)]/95 p-2 text-center text-xs text-[var(--pm-danger-text)]">
          {error}
        </div>
      )}
    </div>
  );
};
