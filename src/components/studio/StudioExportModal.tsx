import { useRef, useState } from 'react';
import {
  buildAsciiHtmlDocument,
  buildCaptureFilename,
  codecToExt,
  codecToMime,
  formatBytes,
} from '@/engine/exporters';
import { renderFrame } from '@/engine/pipeline';
import { copyImageBlob, copyText } from '@/platform/clipboard';
import { canvasToBlob, saveBlob, saveTextFile } from '@/platform/saveMedia';
import { useAppStore } from '@/store/useAppStore';
import { useStudioStore } from '@/store/useStudioStore';
import type { OutputCodec, StudioSource } from '@/types';
import { IconClose, IconDownload } from '../ui/PixelIcons';
import { PixelSlider } from '../ui/Primitives';

interface StudioExportModalProps {
  source: StudioSource;
  mediaEl: HTMLImageElement | HTMLVideoElement | null;
  activeSettings?: import('@/types').RenderSettings;
}

export function StudioExportModal({ source, mediaEl, activeSettings }: StudioExportModalProps) {
  const open = useStudioStore((s) => s.exportOpen);
  const setOpen = useStudioStore((s) => s.setExportOpen);
  const globalSettings = useAppStore((s) => s.settings);
  const settings = activeSettings ?? globalSettings;
  const showToast = useAppStore((s) => s.showToast);

  const [codec, setCodec] = useState<OutputCodec>(settings.codec);
  const [scale, setScale] = useState<number>(Math.min(4, settings.captureScale));
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoRes, setVideoRes] = useState<'source' | '720p' | '1080p'>('720p');
  const [videoFps, setVideoFps] = useState<24 | 30>(30);
  const cancelRef = useRef(false);

  if (!open) return null;

  const targetW = Math.min(4096, Math.round(source.width * scale));
  const targetH = Math.min(4096, Math.round(source.height * scale));
  const highResWarning = scale > 8 || targetW * targetH > 12_000_000;

  const renderAtScale = (desiredScale: number, includeText = false) => {
    if (!mediaEl) throw new Error('Source media not ready');
    const srcW =
      mediaEl instanceof HTMLImageElement
        ? mediaEl.naturalWidth || source.width
        : mediaEl.videoWidth || source.width;
    const srcH =
      mediaEl instanceof HTMLImageElement
        ? mediaEl.naturalHeight || source.height
        : mediaEl.videoHeight || source.height;
    const maxEdge = 4096;
    const rawW = srcW * desiredScale;
    const rawH = srcH * desiredScale;
    const ratio = Math.min(1, maxEdge / Math.max(rawW, rawH));
    const w = Math.round(rawW * ratio);
    const h = Math.round(rawH * ratio);

    const off = document.createElement('canvas');
    const ctx = off.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');

    const scaled = {
      ...settings,
      cellSize: Math.max(4, settings.cellSize * desiredScale * ratio),
    };
    const out = renderFrame(ctx, mediaEl, srcW, srcH, w, h, scaled, {
      timeSec: 0,
      includeText,
      applyEffects: true,
      mirror: false,
    });
    return { off, out };
  };

  const handlePhotoExport = async () => {
    setBusy(true);
    try {
      const { off, out } = renderAtScale(scale, false);
      const mime = codecToMime(codec);
      const blob = await canvasToBlob(off, mime, codec === 'png' ? 1 : 0.92);
      const filename = buildCaptureFilename(settings.engine, codecToExt(codec));
      await saveBlob(blob, filename);
      showToast(`EXPORTED ${out.width}×${out.height} (${formatBytes(blob.size)})`);
      setOpen(false);
    } catch {
      showToast('EXPORT FAILED', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleTextExport = async (mode: 'copy' | 'txt' | 'html') => {
    setBusy(true);
    try {
      const { out } = renderAtScale(1, true);
      if (!out.text) {
        showToast('SWITCH TO ASCII / BRAILLE / MATRIX FOR TEXT', 'warn');
        return;
      }
      if (mode === 'copy') {
        const ok = await copyText(out.text);
        showToast(ok ? `COPIED ${out.text.length} CHARS` : 'COPY FAILED', ok ? 'ok' : 'err');
      } else if (mode === 'txt') {
        await saveTextFile(out.text, buildCaptureFilename(settings.engine, 'txt'));
        showToast('SAVED .TXT');
      } else {
        const html = buildAsciiHtmlDocument(
          out.text,
          settings.foreground,
          settings.background,
          `ASCII-CLICK — ${source.name}`,
        );
        await saveTextFile(
          html,
          buildCaptureFilename(settings.engine, 'html'),
          'text/html;charset=utf-8',
        );
        showToast('SAVED .HTML');
      }
    } catch {
      showToast('TEXT EXPORT FAILED', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyImg = async () => {
    setBusy(true);
    try {
      const { off } = renderAtScale(Math.min(2, scale), false);
      const blob = await canvasToBlob(off, 'image/png', 1);
      const ok = await copyImageBlob(blob);
      showToast(ok ? 'IMAGE COPIED' : 'CLIPBOARD UNAVAILABLE', ok ? 'ok' : 'warn');
    } catch {
      showToast('COPY FAILED', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleVideoExport = async () => {
    if (source.kind !== 'video' || !(mediaEl instanceof HTMLVideoElement)) return;
    if (typeof MediaRecorder === 'undefined') {
      showToast('VIDEO EXPORT UNSUPPORTED IN THIS BROWSER', 'warn');
      return;
    }

    setBusy(true);
    setProgress(0);
    cancelRef.current = false;

    const maxH = videoRes === '1080p' ? 1080 : videoRes === '720p' ? 720 : source.height;
    const ratio = Math.min(1, maxH / Math.max(1, source.height));
    const w = Math.max(2, Math.round((source.width * ratio) / 2) * 2);
    const h = Math.max(2, Math.round((source.height * ratio) / 2) * 2);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const octx = outCanvas.getContext('2d');
    if (!octx) {
      setBusy(false);
      return;
    }

    const candidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const mimeType = candidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? '';
    const stream = outCanvas.captureStream(videoFps);
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 })
      : new MediaRecorder(stream);

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise<void>((resolve) => {
      recorder.onstop = async () => {
        if (!cancelRef.current && chunks.length > 0) {
          const finalType = recorder.mimeType || mimeType || 'video/webm';
          const ext = finalType.includes('mp4') ? 'mp4' : 'webm';
          const blob = new Blob(chunks, { type: finalType });
          await saveBlob(blob, buildCaptureFilename(settings.engine, ext));
          showToast(`VIDEO EXPORTED (${formatBytes(blob.size)})`);
        }
        resolve();
      };
    });

    const prevLoop = mediaEl.loop;
    const prevMuted = mediaEl.muted;
    mediaEl.loop = false;
    mediaEl.muted = true;
    mediaEl.currentTime = 0;

    recorder.start(200);
    await mediaEl.play().catch(() => {});

    let rafId = 0;
    const pump = () => {
      if (cancelRef.current || mediaEl.ended) {
        cancelAnimationFrame(rafId);
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      renderFrame(octx, mediaEl, source.width, source.height, w, h, settings, {
        timeSec: mediaEl.currentTime,
        includeText: false,
        applyEffects: true,
        mirror: false,
      });
      if (mediaEl.duration > 0) {
        setProgress(Math.min(100, Math.round((mediaEl.currentTime / mediaEl.duration) * 100)));
      }
      rafId = requestAnimationFrame(pump);
    };
    rafId = requestAnimationFrame(pump);

    await donePromise;
    mediaEl.pause();
    mediaEl.loop = prevLoop;
    mediaEl.muted = prevMuted;
    setBusy(false);
    setProgress(0);
    setOpen(false);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Export studio media"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) setOpen(false);
      }}
    >
      <div className="modal-card" style={{ maxWidth: 480 }}>
        <div className="modal-card__head">
          <span className="modal-card__title">EXPORT // {source.kind.toUpperCase()}</span>
          <button
            type="button"
            className="px-btn px-btn--sm px-btn--icon"
            disabled={busy}
            onClick={() => setOpen(false)}
            aria-label="Close export modal"
          >
            <IconClose size={12} />
          </button>
        </div>

        <div className="modal-card__body">
          {source.kind === 'image' ? (
            <>
              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>IMAGE FORMAT</span>
                </div>
                <div className="chip-grid chip-grid--3">
                  {(['png', 'jpeg', 'webp'] as OutputCodec[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`px-btn px-btn--sm ${codec === c ? 'px-btn--active' : ''}`}
                      onClick={() => setCodec(c)}
                    >
                      {c.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ctrl-section">
                <PixelSlider
                  id="export-scale"
                  label="EXPORT SCALE"
                  min={1}
                  max={16}
                  value={scale}
                  displayValue={`${scale}× (${targetW}×${targetH})`}
                  onChange={setScale}
                />
                {highResWarning && (
                  <p style={{ fontSize: 10, color: 'var(--warn)' }}>
                    ⚠ High scale capped safely at 4096px max edge to protect device memory.
                  </p>
                )}
              </div>

              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>TEXT & CLIPBOARD</span>
                </div>
                <div className="chip-grid chip-grid--4">
                  <button
                    type="button"
                    className="px-btn px-btn--sm"
                    disabled={busy}
                    onClick={() => void handleTextExport('copy')}
                  >
                    COPY TXT
                  </button>
                  <button
                    type="button"
                    className="px-btn px-btn--sm"
                    disabled={busy}
                    onClick={() => void handleTextExport('txt')}
                  >
                    .TXT
                  </button>
                  <button
                    type="button"
                    className="px-btn px-btn--sm"
                    disabled={busy}
                    onClick={() => void handleTextExport('html')}
                  >
                    .HTML
                  </button>
                  <button
                    type="button"
                    className="px-btn px-btn--sm"
                    disabled={busy}
                    onClick={() => void handleCopyImg()}
                  >
                    COPY IMG
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>RESOLUTION</span>
                </div>
                <div className="chip-grid chip-grid--3">
                  {(['source', '720p', '1080p'] as const).map((res) => (
                    <button
                      key={res}
                      type="button"
                      className={`px-btn px-btn--sm ${videoRes === res ? 'px-btn--active' : ''}`}
                      onClick={() => setVideoRes(res)}
                    >
                      {res.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>FRAME RATE</span>
                </div>
                <div className="chip-grid">
                  {([24, 30] as const).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      className={`px-btn px-btn--sm ${videoFps === fps ? 'px-btn--active' : ''}`}
                      onClick={() => setVideoFps(fps)}
                    >
                      {fps} FPS
                    </button>
                  ))}
                </div>
              </div>

              {busy && (
                <div className="ctrl-section">
                  <div className="ctrl-label">
                    <span>RENDERING CLIP</span>
                    <span className="ctrl-label__val">{progress}%</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-bar__fill" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-card__foot">
          <button
            type="button"
            className="px-btn"
            onClick={() => {
              if (busy) cancelRef.current = true;
              else setOpen(false);
            }}
          >
            CANCEL
          </button>
          <button
            type="button"
            className="px-btn px-btn--accent"
            disabled={busy}
            onClick={source.kind === 'image' ? handlePhotoExport : handleVideoExport}
          >
            <IconDownload size={12} /> {busy ? 'WORKING...' : `EXPORT ${source.kind === 'image' ? codec.toUpperCase() : 'VIDEO'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
