import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCardStore } from '@/lib/store';
import { publishCard } from '@/lib/galleryService';
import { displayCardName, gridThumbnail, renderThumbnailPng, thumbnailCanvas, thumbnailJpeg } from '@/lib/exportUtils';
import {
  collectClientDiagnostics, exportZoneRect, measureZoneHealth,
  COPYRIGHT_SELECTOR, type ZoneHealth,
} from '@/lib/clientDiagnostics';
import { CARD_TAGS } from '@/types/card';
import { CardBackBackdrop } from '@/components/CardBackBackdrop';
import { FORM_INPUT_CLASS, FORM_LABEL_CLASS, MODAL_CLOSE_CLASS, PUBLISH_DIALOG_CLASS } from '@/components/modalStyles';
import { PublishDialogFrame } from '@/components/PublishDialogFrame';
import { useEscape } from '@/lib/useEscape';
import type { CardTag, SavedCard } from '@/types/card';
import { readLocalStorage, writeLocalStorage } from '@/lib/safeStorage';
import { withExportState } from '@/lib/useCardExport';
import { buildHolo3dImages } from '@/lib/holo/holo3d';
import { isHoloActive } from '@/lib/holo/holoSettings';

interface PublishDialogProps {
  cardRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  remixedFrom?: string | null;
  remixedFromName?: string;
  initialTags?: CardTag[];
  editCard?: SavedCard | null;
}

export function PublishDialog({ cardRef, onClose, remixedFrom, remixedFromName, initialTags, editCard }: PublishDialogProps) {
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();
  const isUpdate = !!editCard;
  const getSnapshot = useCardStore((s) => s.getSnapshot);
  const artNeeded = useCardStore((s) => s.artNeeded);
  const cardName = useCardStore((s) => s.cardName);
  const [creatorName, setCreatorName] = useState(() =>
    editCard?.creatorName || readLocalStorage('openzoo-creator-name') || '');
  const [selectedTags, setSelectedTags] = useState<CardTag[]>(() => {
    const tags = [...(editCard ? editCard.tags : (initialTags || []))];
    if (artNeeded && !tags.includes('Art Needed')) tags.push('Art Needed');
    if (!artNeeded) return tags.filter(t => t !== 'Art Needed');
    return tags;
  });
  const [publishing, setPublishing] = useState(false);
  const publishingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [publishedId, setPublishedId] = useState<string | null>(null);

  async function handlePublish() {
    if (!cardRef.current || publishingRef.current) return;
    publishingRef.current = true;
    setPublishing(true);
    setError(null);

    try {
      const cardEl = cardRef.current;
      const { thumbnailDataUrl, thumbCanvas, client } = await withExportState(cardEl, useCardStore.getState().holo, async () => {
        const renderStartedAt = performance.now();
        const rawDataUrl = await renderThumbnailPng(cardEl);
        const renderMs = Math.round(performance.now() - renderStartedAt);
        const thumbStartedAt = performance.now();
        const { thumbnailDataUrl, thumbCanvas, health } = await new Promise<{
          thumbnailDataUrl: string; thumbCanvas: HTMLCanvasElement; health: ZoneHealth | null;
        }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            let drawn: ReturnType<typeof thumbnailCanvas>;
            try { drawn = thumbnailCanvas(img); } catch (err) { reject(err); return; }
            const { canvas: c, ctx } = drawn;
            let health: ZoneHealth | null = null;
            try {
              const rect = exportZoneRect(cardEl, COPYRIGHT_SELECTOR, img.naturalWidth);
              if (rect && rect.w > 1 && rect.h > 1) {
                health = measureZoneHealth(ctx.getImageData(rect.x, rect.y, rect.w, rect.h));
              }
            } catch {
              health = null; // never let diagnostics fail a publish
            }
            resolve({ thumbnailDataUrl: thumbnailJpeg(c), thumbCanvas: c, health });
          };
          img.onerror = reject;
          img.src = rawDataUrl;
        });

        const client = collectClientDiagnostics(cardEl);
        if (health) client.health = health;
        client.timing = { renderMs, thumbMs: Math.round(performance.now() - thumbStartedAt) };
        return { thumbnailDataUrl, thumbCanvas, client };
      });
      let gridThumbDataUrl: string | null = null;
      try { gridThumbDataUrl = gridThumbnail(thumbCanvas); } catch { gridThumbDataUrl = null; }

      const snapshot = getSnapshot();
      const holo3dStartedAt = performance.now();
      const holo3d = isHoloActive(snapshot.holo)
        ? buildHolo3dImages(cardEl, snapshot.holo, snapshot.borderless ?? false)
          .then((images) => {
            if (client.timing) client.timing.holo3dMs = Math.round(performance.now() - holo3dStartedAt);
            return images;
          }, (err: unknown) => {
            console.warn('Holo 3D images failed; publishing without them:', err);
            return null;
          })
        : null;

      const cardId = await publishCard(snapshot, thumbnailDataUrl, {
        creatorName: creatorName.trim(),
        tags: selectedTags,
        remixedFrom: remixedFrom || null,
        remixedFromName: remixedFromName || '',
        existingCard: editCard ?? undefined,
        client,
        holo3d,
        gridThumbDataUrl,
      });

      const prevSource = useCardStore.getState().sourceCard;
      if (prevSource && prevSource.id === cardId) {
        useCardStore.getState().setSourceCard({
          ...prevSource,
          ...snapshot,
          creatorName: creatorName.trim(),
          tags: selectedTags,
          updatedAt: new Date(),
        });
      }

      if (!import.meta.env.DEV) {
        fetch('/api/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId }),
        }).catch(() => {});
      }

      const trimmed = creatorName.trim();
      if (trimmed) writeLocalStorage('openzoo-creator-name', trimmed);

      setPublishedId(cardId);
      setSuccess(true);
    } catch (err) {
      console.error('Publish failed:', err);
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to ${isUpdate ? 'update' : 'publish'}: ${msg}`);
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  }

  function closeAfterSuccess() {
    setSearchParams({}, { replace: true });
    useCardStore.getState().resetCard();
    onClose();
  }

  useEscape(() => {
    if (success) closeAfterSuccess();
  });

  if (success) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center"
        onClick={(e) => { if (e.target === e.currentTarget) closeAfterSuccess(); }}
      >
        <CardBackBackdrop opacity={0.09} />
        <div className={PUBLISH_DIALOG_CLASS}>
          <div className="flex items-center justify-end pt-3 px-3.5">
            <button
              onClick={closeAfterSuccess}
              className={`w-7.5 h-7.5 flex items-center justify-center ${MODAL_CLOSE_CLASS}`}
              aria-label="Close"
            >
              &times;
            </button>
          </div>
          <div className="px-8.5 pt-1.5 pb-8.5 text-center">
            <h3 className="text-gold-gradient font-title font-normal text-[28px] m-0 mb-3">{isUpdate ? 'Updated' : 'Published'}</h3>
            <p className="text-[15px] text-gray-400 m-0 mb-6">
              {displayCardName(cardName) || 'Your card'} {isUpdate ? 'has been updated in the gallery.' : 'has been published to the gallery.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => navigate(publishedId ? `/gallery/${publishedId}` : '/gallery')}
                className="btn-primary px-6 py-3 text-[13px]"
              >
                View in Gallery
              </button>
              <button
                onClick={closeAfterSuccess}
                className="btn-tertiary font-title uppercase tracking-[.07em] px-6 py-3 text-[13px]"
              >
                Make another
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PublishDialogFrame
      title={isUpdate ? 'Update your Card' : 'Add to the Gallery'}
      busy={publishing}
      onClose={onClose}
      footer={
        <button onClick={handlePublish} disabled={publishing} className="btn-primary px-7.5 py-3 text-[13px]">
          {publishing ? (
            <>
              <svg className="inline-block w-4 h-4 mr-1.5 -mt-0.5 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              {isUpdate ? 'Updating...' : 'Publishing...'}
            </>
          ) : isUpdate ? 'Update' : 'Publish'}
        </button>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label className={FORM_LABEL_CLASS}>
          Created by (optional)
        </label>
        <input
          type="text"
          value={creatorName}
          onChange={(e) => setCreatorName(e.target.value)}
          placeholder="Nickname"
          maxLength={40}
          className={FORM_INPUT_CLASS}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className={FORM_LABEL_CLASS}>
          Tags (optional)
        </label>
        <div className="flex flex-wrap gap-1.75">
          {CARD_TAGS.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTags((prev) =>
                  active ? prev.filter((t) => t !== tag) : [...prev, tag]
                )}
                className={`text-[13px] px-3 py-1.25 cursor-pointer ${
                  active
                    ? 'chip-selected'
                    : 'border border-navy-600 text-gray-400 hover:border-gold-500 hover:text-white transition-colors'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="text-red-400 text-sm">{error}</div>
      )}
    </PublishDialogFrame>
  );
}
