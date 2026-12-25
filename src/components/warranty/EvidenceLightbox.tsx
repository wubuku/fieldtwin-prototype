import * as React from 'react';
import { X, ScanLine, CalendarClock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { EvidencePhoto } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';

export interface EvidenceLightboxProps {
  readonly photo: EvidencePhoto | null;
  readonly onClose: () => void;
}

export const EvidenceLightbox: React.FC<EvidenceLightboxProps> = ({
  photo,
  onClose,
}) => {
  const { locale, t } = useLocale();

  React.useEffect(() => {
    if (!photo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [photo, onClose]);

  if (!photo) return null;

  const fallbackCopy = t.evidence[photo.id];
  const isZh = locale === 'zh';
  const copy = {
    title: isZh ? (photo.titleZh ?? fallbackCopy.title) : (photo.titleEn ?? fallbackCopy.title),
    subtitle: isZh
      ? (photo.subtitleZh ?? fallbackCopy.subtitle)
      : (photo.subtitleEn ?? fallbackCopy.subtitle),
    confidence: isZh
      ? (photo.confidenceZh ?? fallbackCopy.confidence)
      : (photo.confidenceEn ?? fallbackCopy.confidence),
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-rail/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-[10px] border border-hairline bg-paper shadow-elevated dark:border-zinc-700 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5 dark:border-zinc-800">
          <div>
            <h3 className="font-display text-base font-semibold text-ink dark:text-zinc-100">
              {copy.title}
            </h3>
            <p className="text-xs text-slate-muted">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'zh' ? '关闭证据大图' : 'Close evidence lightbox'}
            className="rounded-[6px] p-1.5 text-slate-muted hover:bg-well hover:text-ink dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="bg-rail">
          <img
            src={photo.imageSrc}
            alt={copy.title}
            className="max-h-[440px] w-full object-contain"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-canvas px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2 font-mono text-xs">
            <ScanLine className="h-4 w-4 text-amber-signal" />
            <span className="text-slate-muted">{t.warranty.ocrExtracted}</span>
            <span className="font-semibold text-ink dark:text-zinc-100">
              {photo.ocrExtracted}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="moss">{copy.confidence}</Badge>
            <span className="flex items-center gap-1 font-mono text-[11px] text-slate-muted">
              <CalendarClock className="h-3.5 w-3.5" />
              {photo.capturedAt}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
