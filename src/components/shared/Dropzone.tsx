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
  subtitle = 'or click to browse from your computer, processed 100% locally in your browser',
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
      className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed transition-colors ${
        dragging
          ? 'border-[#08872b] bg-[var(--pm-accent-wash)]'
          : 'border-[var(--pm-hairline-strong)] bg-[var(--pm-surface-soft)] hover:border-[#08872b] hover:bg-[var(--pm-surface-pill)]'
      } ${compact ? 'px-4 py-5' : 'px-6 py-12'}`}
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
        className={`flex items-center justify-center rounded-[12px] bg-[var(--pm-accent-wash)] text-[var(--pm-accent-text)] transition-transform group-hover:scale-105 ${
          compact ? 'h-10 w-10 mb-2.5' : 'h-12 w-12 mb-4'
        }`}
      >
        <FileUp className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
      </div>
      <p className={`font-medium text-[var(--pm-ink)] ${compact ? 'text-sm' : 'text-[18px]'}`}>
        {title}
      </p>
      <p className={`mt-1 text-center text-[var(--pm-ink-muted)] max-w-md ${compact ? 'text-xs' : 'text-sm'}`}>
        {subtitle}
      </p>

      {onLoadSample && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onLoadSample();
          }}
          className="mt-5 inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-control-fill)] px-3 text-xs font-medium text-[var(--pm-ink)] transition hover:bg-[var(--pm-control-hover)]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
          Load Interactive 3-Page Sample PDF
        </button>
      )}
    </div>
  );
};
