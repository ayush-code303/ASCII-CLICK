import { useState } from 'react';
import {
  buildAsciiHtmlDocument,
  buildCaptureFilename,
  formatBytes,
} from '@/engine/exporters';
import { copyImageBlob, copyText } from '@/platform/clipboard';
import { saveBlob, saveTextFile, shareMedia } from '@/platform/saveMedia';
import { useAppStore } from '@/store/useAppStore';
import { useStudioStore } from '@/store/useStudioStore';
import { IconClose, IconCopy, IconDownload, IconStudio } from '../ui/PixelIcons';

export function CaptureReviewModal() {
  const item = useAppStore((s) => s.reviewCapture);
  const setReviewCapture = useAppStore((s) => s.setReviewCapture);
  const setRoute = useAppStore((s) => s.setRoute);
  const showToast = useAppStore((s) => s.showToast);
  const setSource = useStudioStore((s) => s.setSource);

  const [showText, setShowText] = useState(false);

  if (!item) return null;

  const handleSave = async () => {
    try {
      const blob = item.blob ?? (await (await fetch(item.dataUrl)).blob());
      const path = await saveBlob(blob, item.filename);
      showToast(`SAVED ${path.split('/').pop() ?? item.filename}`);
    } catch {
      showToast('SAVE FAILED', 'err');
    }
  };

  const handleCopyText = async () => {
    if (!item.asciiText) return;
    const ok = await copyText(item.asciiText);
    showToast(ok ? `COPIED ${item.asciiText.length} CHARS` : 'COPY FAILED', ok ? 'ok' : 'err');
  };

  const handleCopyImage = async () => {
    if (item.kind !== 'image') return;
    try {
      const blob = item.blob ?? (await (await fetch(item.dataUrl)).blob());
      const ok = await copyImageBlob(blob);
      showToast(ok ? 'IMAGE COPIED' : 'CLIPBOARD UNAVAILABLE', ok ? 'ok' : 'warn');
    } catch {
      showToast('COPY FAILED', 'err');
    }
  };

  const handleExportTxt = async () => {
    if (!item.asciiText) return;
    const name = buildCaptureFilename(item.engine, 'txt', item.createdAt);
    await saveTextFile(item.asciiText, name);
    showToast('EXPORTED TXT');
  };

  const handleExportHtml = async () => {
    if (!item.asciiText) return;
    const html = buildAsciiHtmlDocument(
      item.asciiText,
      item.settingsSnapshot.foreground,
      item.settingsSnapshot.background,
      `ASCII-CLICK ${item.engine.toUpperCase()}`,
    );
    const name = buildCaptureFilename(item.engine, 'html', item.createdAt);
    await saveTextFile(html, name, 'text/html;charset=utf-8');
    showToast('EXPORTED HTML');
  };

  const handleShare = async () => {
    try {
      const blob = item.blob ?? (await (await fetch(item.dataUrl)).blob());
      const shared = await shareMedia(blob, item.filename);
      if (!shared) {
        await handleSave();
      }
    } catch {
      showToast('SHARE CANCELLED', 'warn');
    }
  };

  const handleOpenStudio = () => {
    // Prefer clean raw source frame so Studio avoids double-processing ASCII on ASCII
    const sourceUrl = item.rawDataUrl ?? item.dataUrl;
    setSource({
      id: item.id,
      kind: item.kind,
      name: item.filename,
      url: sourceUrl,
      width: item.width,
      height: item.height,
      durationSec: item.durationSec,
      sizeBytes: item.sizeBytes,
    });
    setShowText(false);
    setReviewCapture(null);
    setRoute('studio');
    showToast(item.rawDataUrl ? 'LOADED RAW FRAME' : 'LOADED IN STUDIO');
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Capture review"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setShowText(false);
          setReviewCapture(null);
        }
      }}
    >
      <div className="modal-card">
        <div className="modal-card__head">
          <span className="modal-card__title">
            REVIEW // {item.kind.toUpperCase()} [{item.engine.toUpperCase()}]
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            {item.asciiText && (
              <button
                type="button"
                className={`px-btn px-btn--sm ${showText ? 'px-btn--active' : ''}`}
                onClick={() => setShowText((v) => !v)}
              >
                {showText ? 'VIEW IMG' : 'VIEW TXT'}
              </button>
            )}
            <button
              type="button"
              className="px-btn px-btn--sm px-btn--icon"
              aria-label="Close review"
              onClick={() => {
                setShowText(false);
                setReviewCapture(null);
              }}
            >
              <IconClose size={12} />
            </button>
          </div>
        </div>

        <div className="modal-card__body">
          {showText && item.asciiText ? (
            <pre className="ascii-text-preview">{item.asciiText}</pre>
          ) : (
            <div className="review-media-box">
              {item.kind === 'image' ? (
                <img src={item.dataUrl} alt={`Captured ${item.engine} artwork`} />
              ) : (
                <video src={item.dataUrl} controls playsInline loop />
              )}
            </div>
          )}

          <div className="review-meta">
            <span>{item.width}×{item.height}</span>
            <span>{formatBytes(item.sizeBytes)}</span>
            <span>{item.mimeType.split('/')[1]?.toUpperCase() ?? 'MEDIA'}</span>
            {item.durationSec !== undefined && (
              <span>{item.durationSec.toFixed(1)}S</span>
            )}
            {item.asciiText && (
              <span>{item.asciiText.length.toLocaleString()} CHARS</span>
            )}
            {item.rawDataUrl && <span>RAW READY</span>}
          </div>

          {item.asciiText && (
            <div className="chip-grid chip-grid--4">
              <button type="button" className="px-btn px-btn--sm" onClick={handleCopyText}>
                <IconCopy size={11} /> TXT
              </button>
              <button type="button" className="px-btn px-btn--sm" onClick={handleExportTxt}>
                .TXT
              </button>
              <button type="button" className="px-btn px-btn--sm" onClick={handleExportHtml}>
                .HTML
              </button>
              <button type="button" className="px-btn px-btn--sm" onClick={handleCopyImage}>
                COPY IMG
              </button>
            </div>
          )}
        </div>

        <div className="modal-card__foot">
          <button
            type="button"
            className="px-btn px-btn--danger"
            onClick={() => {
              setShowText(false);
              setReviewCapture(null);
              showToast('DISCARDED');
            }}
          >
            DISCARD
          </button>
          <button type="button" className="px-btn" onClick={handleOpenStudio}>
            <IconStudio size={12} /> STUDIO
          </button>
          <button type="button" className="px-btn" onClick={handleShare}>
            SHARE
          </button>
          <button type="button" className="px-btn px-btn--accent" onClick={handleSave}>
            <IconDownload size={12} /> SAVE
          </button>
        </div>
      </div>
    </div>
  );
}
