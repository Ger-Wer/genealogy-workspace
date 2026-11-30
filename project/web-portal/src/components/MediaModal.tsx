import { useEffect, useRef } from 'react';
import { ExternalLink, FileText, X } from 'lucide-react';
import type { MediaItem } from '../types';

interface MediaModalProps {
  media: MediaItem | null;
  onClose: () => void;
}

export function MediaModal({ media, onClose }: MediaModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (media && !dlg.open) {
      dlg.showModal();
    } else if (!media && dlg.open) {
      dlg.close();
    }
  }, [media]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="media-modal-title"
      className="m-auto w-[94vw] max-w-5xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl p-0 overflow-hidden"
    >
      {media && (
        <div className="flex flex-col h-[86vh]">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-5 py-3.5 bg-[var(--surface-2)]">
            <div className="min-w-0">
              <h1 id="media-modal-title" className="text-base font-semibold truncate">
                {media.title}
              </h1>
              <p className="text-xs text-[var(--muted)] truncate">
                {media.archiveRef} {media.year ? `• ${media.year}` : ''} • {media.filename}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={media.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-2)] transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Открыть в новой вкладке
              </a>
              <button
                type="button"
                onClick={onClose}
                autoFocus
                aria-label="Закрыть просмотрщик"
                className="rounded-lg p-1.5 hover:bg-[var(--surface)] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 bg-black/5 dark:bg-black/40 flex items-center justify-center overflow-auto p-3">
            {media.type === 'image' ? (
              <img
                src={media.url}
                alt={media.title}
                className="max-h-full max-w-full object-contain rounded-lg shadow-md"
              />
            ) : (
              <div className="w-full h-full flex flex-col">
                <iframe
                  src={media.url}
                  title={media.title}
                  className="w-full flex-1 rounded-lg border border-[var(--border)] bg-white"
                />
                <div className="mt-2 flex items-center justify-center gap-2 text-xs text-[var(--muted)]">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Если PDF не отображается в окне, используйте кнопку «Открыть в новой вкладке».</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
