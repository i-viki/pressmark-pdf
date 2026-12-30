import React, { useEffect, useMemo, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Check, Copy, Download, FileText, Search } from 'lucide-react';
import type { ExtractedPageText, LoadedPdf } from '../../types/pdf';
import { extractPdfText } from '../../lib/pdfjs';
import { downloadBlob } from '../../lib/pdfEngine';
import { Dropzone } from '../shared/Dropzone';

interface ExtractTextToolProps {
  activePdf: LoadedPdf | null;
  pdfJsDoc: PDFDocumentProxy | null;
  onUploadPdf: (files: File[]) => void;
  onLoadSample: () => void;
}

export const ExtractTextTool: React.FC<ExtractTextToolProps> = ({
  activePdf,
  pdfJsDoc,
  onUploadPdf,
  onLoadSample,
}) => {
  const [pages, setPages] = useState<ExtractedPageText[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [copiedPage, setCopiedPage] = useState<number | 'all' | null>(null);

  useEffect(() => {
    if (!pdfJsDoc) {
      setPages([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    extractPdfText(pdfJsDoc)
      .then((res) => {
        if (!cancelled) setPages(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pdfJsDoc]);

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter((p) => p.text.toLowerCase().includes(q));
  }, [pages, search]);

  if (!activePdf) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Dropzone
          title="Load a PDF to Extract & Search Text"
          onFiles={onUploadPdf}
          onLoadSample={onLoadSample}
        />
      </div>
    );
  }

  const totalWords = pages.reduce((sum, p) => sum + p.wordCount, 0);
  const fullText = pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`).join('\n\n');

  const copyText = async (text: string, tag: number | 'all') => {
    await navigator.clipboard.writeText(text);
    setCopiedPage(tag);
    setTimeout(() => setCopiedPage(null), 1500);
  };

  const exportFile = (ext: 'txt' | 'md' | 'json') => {
    const base = activePdf.name.replace(/\.pdf$/i, '');
    if (ext === 'json') {
      downloadBlob(
        new Blob([JSON.stringify({ file: activePdf.name, pages }, null, 2)], {
          type: 'application/json',
        }),
        `${base}.json`
      );
      return;
    }
    const content =
      ext === 'md'
        ? pages.map((p) => `## Page ${p.pageNumber}\n\n${p.text}`).join('\n\n')
        : fullText;
    downloadBlob(new Blob([content], { type: 'text/plain;charset=utf-8' }), `${base}.${ext}`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--pm-ink)]">Extract & Search PDF Text</h2>
          <p className="mt-1 text-sm text-[var(--pm-ink-muted)]">
            {pages.length} pages · {totalWords.toLocaleString()} words extracted client-side
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => copyText(fullText, 'all')}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--pm-control-fill)] px-3 py-2 text-xs font-medium text-[var(--pm-ink-body)] ring-1 ring-[var(--pm-hairline)] hover:bg-[var(--pm-control-hover)]"
          >
            {copiedPage === 'all' ? (
              <Check className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Copy All
          </button>
          <button
            onClick={() => exportFile('txt')}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#08872b] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0d6731]"
          >
            <Download className="h-3.5 w-3.5" /> .TXT
          </button>
          <button
            onClick={() => exportFile('md')}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--pm-control-fill)] px-3 py-2 text-xs font-medium text-[var(--pm-ink-body)] ring-1 ring-[var(--pm-hairline)] hover:bg-[var(--pm-control-hover)]"
          >
            <Download className="h-3.5 w-3.5" /> .MD
          </button>
          <button
            onClick={() => exportFile('json')}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--pm-control-fill)] px-3 py-2 text-xs font-medium text-[var(--pm-ink-body)] ring-1 ring-[var(--pm-hairline)] hover:bg-[var(--pm-control-hover)]"
          >
            <Download className="h-3.5 w-3.5" /> .JSON
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pm-ink-muted)]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search extracted text across all pages..."
          className="w-full rounded-[6px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] py-2.5 pl-10 pr-4 text-sm text-[var(--pm-ink)] outline-none focus:border-[#08872b]"
        />
      </div>

      {loading ? (
        <div className="rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-10 text-center text-sm text-[var(--pm-ink-muted)]">
          Extracting text from PDF pages...
        </div>
      ) : filteredPages.length === 0 ? (
        <div className="rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-10 text-center text-sm text-[var(--pm-ink-muted)]">
          {pages.length === 0
            ? 'No selectable text found (this PDF may be scanned images).'
            : 'No pages matched your search query.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPages.map((p) => (
            <div
              key={p.pageNumber}
              className="rounded-[8px] border border-[var(--pm-hairline)] bg-[var(--pm-surface-soft)] p-4"
            >
              <div className="mb-2.5 flex items-center justify-between border-b border-[var(--pm-hairline)] pb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pm-ink-body)]">
                  <FileText className="h-3.5 w-3.5 text-[var(--pm-accent-text)]" />
                  Page {p.pageNumber}
                  <span className="font-mono font-normal text-[var(--pm-ink-muted)]">
                    ({p.wordCount} words)
                  </span>
                </div>
                <button
                  onClick={() => copyText(p.text, p.pageNumber)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[var(--pm-ink-muted)] hover:bg-[var(--pm-control-fill)] hover:text-[var(--pm-ink)]"
                >
                  {copiedPage === p.pageNumber ? (
                    <Check className="h-3 w-3 text-[var(--pm-accent-text)]" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[var(--pm-ink-body)]">
                {p.text || '(No text on this page)'}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
