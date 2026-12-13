import React, { useEffect, useRef, useState } from 'react';
import { PenTool, Type, Upload, X, Trash2, Check } from 'lucide-react';

interface SignatureModalProps {
  open: boolean;
  onClose: () => void;
  onInsert: (dataUrl: string) => void;
}

export const SignatureModal: React.FC<SignatureModalProps> = ({ open, onClose, onInsert }) => {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [typedText, setTypedText] = useState('Alex Morgan');
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasDrawnRef = useRef(false);

  useEffect(() => {
    if (!open || tab !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      hasDrawnRef.current = false;
    }
  }, [open, tab]);

  if (!open) return null;

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    hasDrawnRef.current = true;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      hasDrawnRef.current = false;
    }
  };

  const handleConfirm = () => {
    if (tab === 'draw') {
      const canvas = canvasRef.current;
      if (!canvas || !hasDrawnRef.current) return;
      onInsert(canvas.toDataURL('image/png'));
      onClose();
      return;
    }

    if (tab === 'type') {
      if (!typedText.trim()) return;
      const c = document.createElement('canvas');
      c.width = 560;
      c.height = 180;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = inkColor;
      ctx.font = '72px "Caveat", cursive, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(typedText.trim(), c.width / 2, c.height / 2);
      onInsert(c.toDataURL('image/png'));
      onClose();
      return;
    }

    if (tab === 'upload' && uploadedUrl) {
      onInsert(uploadedUrl);
      onClose();
    }
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Convert to PNG via canvas so pdf-lib embedPng always succeeds (even for WebP)
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d');
          ctx?.drawImage(img, 0, 0);
          setUploadedUrl(c.toDataURL('image/png'));
        };
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h3 className="text-base font-semibold text-zinc-100">Create Signature</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Tabs + Ink color */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-zinc-950 p-1 ring-1 ring-zinc-800">
              {[
                { id: 'draw', label: 'Draw', icon: PenTool },
                { id: 'type', label: 'Type', icon: Type },
                { id: 'upload', label: 'Upload', icon: Upload },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id as 'draw' | 'type' | 'upload')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      tab === t.id
                        ? 'bg-orange-600 text-white shadow'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {tab !== 'upload' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-400">Ink:</span>
                {['#0f172a', '#1d4ed8', '#dc2626'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setInkColor(c)}
                    className={`h-6 w-6 rounded-full border-2 transition ${
                      inkColor === c ? 'border-white scale-110' : 'border-zinc-700'
                    }`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
            )}
          </div>

          {tab === 'draw' && (
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-xl border border-zinc-700 bg-white">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={200}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="h-44 w-full cursor-crosshair touch-none"
                />
                <div className="pointer-events-none absolute inset-x-8 bottom-7 border-b border-dashed border-zinc-300" />
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Sign smoothly above the line</span>
                <button
                  onClick={clearCanvas}
                  className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              </div>
            </div>
          )}

          {tab === 'type' && (
            <div className="space-y-3">
              <input
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="Type your name..."
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-orange-500"
              />
              <div className="flex h-36 items-center justify-center rounded-xl border border-zinc-700 bg-white px-4">
                <span
                  style={{ color: inkColor, fontFamily: '"Caveat", cursive' }}
                  className="text-5xl font-semibold select-none"
                >
                  {typedText || 'Your Signature'}
                </span>
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <div className="space-y-3">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-950/60 p-6 hover:border-orange-500/60">
                <Upload className="h-6 w-6 text-zinc-400 mb-2" />
                <span className="text-xs text-zinc-300">Choose PNG or JPG signature image</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleUploadFile}
                />
              </label>
              {uploadedUrl && (
                <div className="flex h-28 items-center justify-center rounded-xl border border-zinc-700 bg-white p-3">
                  <img src={uploadedUrl} alt="Uploaded signature" className="max-h-full object-contain" />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-zinc-800 px-5 py-3.5">
          <button
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-orange-500"
          >
            <Check className="h-3.5 w-3.5" />
            Place Signature
          </button>
        </div>
      </div>
    </div>
  );
};
