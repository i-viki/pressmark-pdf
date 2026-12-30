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
          ? 'border-[#08872b] bg-[#ebf9f4]'
          : 'border-[#b6bfb8] bg-[#f2f5f3] hover:border-[#08872b] hover:bg-[#f9fbf9]'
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
        className={`flex items-center justify-center rounded-[12px] bg-[#ebf9f4] text-[#08872b] transition-transform group-hover:scale-105 ${
          compact ? 'h-10 w-10 mb-2.5' : 'h-12 w-12 mb-4'
        }`}
      >
        <FileUp className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
      </div>
      <p className={`font-medium text-black ${compact ? 'text-sm' : 'text-[18px]'}`}>
        {title}
      </p>
      <p className={`mt-1 text-center text-[#58635b] max-w-md ${compact ? 'text-xs' : 'text-sm'}`}>
        {subtitle}
      </p>

      {onLoadSample && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onLoadSample();
          }}
          className="mt-5 inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#d2d9d4] bg-[#f0f0f0] px-3 text-xs font-medium text-black transition hover:bg-[#e4e7e5]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#08872b]" />
          Load Interactive 3-Page Sample PDF
        </button>
      )}
    </div>
  );
};
