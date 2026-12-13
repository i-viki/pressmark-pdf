import React, { useRef, useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';

interface DropzoneProps {
  accept?: string;
  multiple?: boolean;
  title?: string;
  subtitle?: string;
  onFiles: (files: File[]) => void;
  onLoadSample?: () => void;
  compact?: boolean;
}

export const Dropzone: React.FC<DropzoneProps> = ({
  accept = 'application/pdf,.pdf',
  multiple = false,
  title = 'Drop PDF file here',
  subtitle = 'or click to browse from your computer — processed 100% locally in your browser',
  onFiles,
  onLoadSample,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const list = Array.from(e.dataTransfer.files);
    if (list.length > 0) {
      onFiles(multiple ? list : [list[0]]);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all ${
        dragging
          ? 'border-orange-400 bg-orange-500/10 scale-[1.01]'
          : 'border-zinc-700/80 bg-zinc-900/50 hover:border-orange-500/60 hover:bg-zinc-900/80'
      } ${compact ? 'px-4 py-5' : 'px-8 py-14'}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          if (list.length > 0) {
            onFiles(list);
          }
          e.target.value = '';
        }}
      />
      <div
        className={`flex items-center justify-center rounded-2xl bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30 transition-transform group-hover:scale-105 ${
          compact ? 'h-10 w-10 mb-2.5' : 'h-14 w-14 mb-4'
        }`}
      >
        <FileUp className={compact ? 'h-5 w-5' : 'h-7 w-7'} />
      </div>
      <p className={`font-semibold text-zinc-100 ${compact ? 'text-sm' : 'text-lg'}`}>
        {title}
      </p>
      <p className={`mt-1 text-center text-zinc-400 max-w-md ${compact ? 'text-xs' : 'text-sm'}`}>
        {subtitle}
      </p>

      {onLoadSample && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onLoadSample();
          }}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 ring-1 ring-zinc-700 transition hover:bg-zinc-700 hover:text-white"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          Load Interactive 3-Page Sample PDF
        </button>
      )}
    </div>
  );
};
