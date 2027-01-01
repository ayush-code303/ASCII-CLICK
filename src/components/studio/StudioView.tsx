import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, STUDIO_PRESETS } from '@/constants';
import { drawDemoScene } from '@/engine/demoScene';
import { renderFrame } from '@/engine/pipeline';
import { useAppStore } from '@/store/useAppStore';
import { useStudioStore } from '@/store/useStudioStore';
import type { ControlTab, EffectsSettings, RenderSettings, StudioSource } from '@/types';
import { ControlsContent } from '../controls/ControlDrawer';
import {
  IconDownload,
  IconPause,
  IconPlay,
  IconRedo,
  IconUndo,
  IconZoomIn,
  IconZoomOut,
} from '../ui/PixelIcons';
import { StudioExportModal } from './StudioExportModal';

type PresetFilter = 'ALL' | 'CRT' | 'PRINT' | 'DIGITAL';

export function StudioView() {
  const camSettings = useAppStore((s) => s.settings);
  const applyCamSettings = useAppStore((s) => s.updateSettings);
  const setRoute = useAppStore((s) => s.setRoute);
  const showToast = useAppStore((s) => s.showToast);

  // Studio edits an isolated copy so experimenting here never unexpectedly alters Camera
  const [settings, setSettings] = useState<RenderSettings>(() => structuredClone(camSettings));
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const updateStudioSettings = useCallback((patch: Partial<RenderSettings>) => {
    setSettings((cur) => ({
      ...cur,
      ...patch,
      effects: patch.effects ? { ...cur.effects, ...patch.effects } : cur.effects,
    }));
  }, []);

  const updateStudioEffect = useCallback(
    <K extends keyof EffectsSettings>(key: K, patch: Partial<EffectsSettings[K]>) => {
      setSettings((cur) => ({
        ...cur,
        effects: {
          ...cur.effects,
          [key]: { ...cur.effects[key], ...patch },
        },
      }));
    },
    [],
  );

  const resetStudioSettings = useCallback(() => {
    setSettings(structuredClone(DEFAULT_SETTINGS));
    showToast('STUDIO RESET');
  }, [showToast]);

  const source = useStudioStore((s) => s.source);
  const zoom = useStudioStore((s) => s.zoom);
  const panX = useStudioStore((s) => s.panX);
  const panY = useStudioStore((s) => s.panY);
  const comparing = useStudioStore((s) => s.comparing);
  const splitWipe = useStudioStore((s) => s.splitWipe);
  const splitRatio = useStudioStore((s) => s.splitRatio);
  const historyPast = useStudioStore((s) => s.historyPast);
  const historyFuture = useStudioStore((s) => s.historyFuture);

  const setSource = useStudioStore((s) => s.setSource);
  const setZoom = useStudioStore((s) => s.setZoom);
  const setPan = useStudioStore((s) => s.setPan);
  const resetView = useStudioStore((s) => s.resetView);
  const setComparing = useStudioStore((s) => s.setComparing);
  const setSplitWipe = useStudioStore((s) => s.setSplitWipe);
  const setSplitRatio = useStudioStore((s) => s.setSplitRatio);
  const setExportOpen = useStudioStore((s) => s.setExportOpen);
  const recordSnapshot = useStudioStore((s) => s.recordSnapshot);
  const popUndo = useStudioStore((s) => s.popUndo);
  const popRedo = useStudioStore((s) => s.popRedo);

  const [tab, setTab] = useState<ControlTab>('engine');
  const [presetCat, setPresetCat] = useState<PresetFilter>('ALL');
  const [dragOver, setDragOver] = useState(false);
  const [mediaVersion, setMediaVersion] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const panStateRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const splitDragRef = useRef(false);
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);

  const loadFile = useCallback(
    (file: File) => {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      if (!isVideo && !isImage) {
        showToast('UNSUPPORTED FILE TYPE', 'warn');
        return;
      }

      const url = URL.createObjectURL(file);
      if (isImage) {
        const img = new Image();
        img.onload = () => {
          const maxEdge = 1600;
          const ratio = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.round(img.naturalWidth * ratio);
          const h = Math.round(img.naturalHeight * ratio);
          imageRef.current = img;
          const src: StudioSource = {
            id: `img-${Date.now()}`,
            kind: 'image',
            name: file.name,
            url,
            width: w,
            height: h,
            sizeBytes: file.size,
          };
          setSource(src);
          setMediaVersion((v) => v + 1);
          showToast(`LOADED ${w}×${h}`);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          showToast('FAILED TO READ IMAGE', 'err');
        };
        img.src = url;
      } else {
        const src: StudioSource = {
          id: `vid-${Date.now()}`,
          kind: 'video',
          name: file.name,
          url,
          width: 1280,
          height: 720,
          sizeBytes: file.size,
        };
        setSource(src);
        setMediaVersion((v) => v + 1);
        showToast('VIDEO READY');
      }
    },
    [setSource, showToast],
  );

  useEffect(() => {
    if (source?.kind === 'image' && (!imageRef.current || imageRef.current.src !== source.url)) {
      const img = new Image();
      img.onload = () => {
        imageRef.current = img;
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          if (source.width !== img.naturalWidth || source.height !== img.naturalHeight) {
            setSource({ ...source, width: img.naturalWidth, height: img.naturalHeight });
          }
        }
        setMediaVersion((v) => v + 1);
      };
      img.src = source.url;
    }
  }, [setSource, source]);

  const loadDemoArtwork = () => {
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 640;
    const ctx = c.getContext('2d');
    if (ctx) drawDemoScene(ctx, 960, 640, 1.4);
    c.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        imageRef.current = img;
        setSource({
          id: `demo-${Date.now()}`,
          kind: 'image',
          name: 'demo-calibration.png',
          url,
          width: 960,
          height: 640,
          sizeBytes: blob.size,
          isDemo: true,
        });
        setMediaVersion((v) => v + 1);
        showToast('LOADED DEMO SCENE');
      };
      img.src = url;
    }, 'image/png');
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            loadFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFile]);

  // Undo / Redo / Space playback shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          const next = popRedo(settingsRef.current);
          if (next) {
            setSettings(next);
            showToast('REDO');
          }
        } else {
          const prev = popUndo(settingsRef.current);
          if (prev) {
            setSettings(prev);
            showToast('UNDO');
          }
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        const next = popRedo(settingsRef.current);
        if (next) {
          setSettings(next);
          showToast('REDO');
        }
      } else if (e.code === 'Space' && source?.kind === 'video' && videoRef.current) {
        e.preventDefault();
        if (videoRef.current.paused) void videoRef.current.play();
        else videoRef.current.pause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popRedo, popUndo, showToast, source?.kind]);

  const paintFrame = useCallback(
    (timeSec = 0) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx || !source) return;

      const mediaEl = source.kind === 'image' ? imageRef.current : videoRef.current;
      if (!mediaEl) return;
      if (source.kind === 'image' && !(mediaEl as HTMLImageElement).complete) return;
      if (source.kind === 'video' && (mediaEl as HTMLVideoElement).readyState < 2) return;

      const srcW =
        mediaEl instanceof HTMLImageElement
          ? mediaEl.naturalWidth || source.width
          : mediaEl.videoWidth || source.width;
      const srcH =
        mediaEl instanceof HTMLImageElement
          ? mediaEl.naturalHeight || source.height
          : mediaEl.videoHeight || source.height;

      const maxEdge = 1120;
      const ratio = Math.min(1, maxEdge / Math.max(srcW, srcH));
      const w = Math.max(64, Math.round(srcW * ratio));
      const h = Math.max(64, Math.round(srcH * ratio));

      if (comparing) {
        if (canvas!.width !== w || canvas!.height !== h) {
          canvas!.width = w;
          canvas!.height = h;
        }
        ctx.drawImage(mediaEl, 0, 0, w, h);
        return;
      }

      renderFrame(ctx, mediaEl, srcW, srcH, w, h, settings, {
        timeSec,
        includeText: false,
        applyEffects: true,
        mirror: false,
      });

      if (splitWipe) {
        const cutX = Math.round(w * splitRatio);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, cutX, h);
        ctx.clip();
        ctx.drawImage(mediaEl, 0, 0, w, h);
        ctx.restore();
      }
    },
    [comparing, settings, source, splitRatio, splitWipe],
  );

  useEffect(() => {
    if (!source) return;
    if (source.kind === 'image') {
      if (settings.engine === 'matrix') {
        let raf = 0;
        const loopAnim = (now: number) => {
          paintFrame(now / 1000);
          raf = requestAnimationFrame(loopAnim);
        };
        raf = requestAnimationFrame(loopAnim);
        return () => cancelAnimationFrame(raf);
      }
      paintFrame(0);
    }
  }, [mediaVersion, paintFrame, settings.engine, source]);

  useEffect(() => {
    if (source?.kind !== 'video') return;
    let raf = 0;
    const pump = () => {
      const vid = videoRef.current;
      paintFrame(vid ? vid.currentTime : 0);
      raf = requestAnimationFrame(pump);
    };
    raf = requestAnimationFrame(pump);
    return () => cancelAnimationFrame(raf);
  }, [mediaVersion, paintFrame, source?.kind]);

  const handleBeforeChange = () => {
    recordSnapshot(structuredClone(settingsRef.current));
  };

  const filteredPresets =
    presetCat === 'ALL'
      ? STUDIO_PRESETS
      : STUDIO_PRESETS.filter((p) => p.category === presetCat);

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (splitDragRef.current) return;
    panStateRef.current = { x: e.clientX, y: e.clientY, ox: panX, oy: panY };
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (splitDragRef.current && wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect();
      setSplitRatio((e.clientX - rect.left) / Math.max(1, rect.width));
      return;
    }
    const p = panStateRef.current;
    if (!p) return;
    const limit = Math.max(80, Math.round(480 * zoom));
    const nx = Math.max(-limit, Math.min(limit, p.ox + (e.clientX - p.x)));
    const ny = Math.max(-limit, Math.min(limit, p.oy + (e.clientY - p.y)));
    setPan(nx, ny);
  };

  const onCanvasPointerUp = () => {
    panStateRef.current = null;
    splitDragRef.current = false;
  };

  const isPixelEngine =
    settings.engine === 'dither' || (settings.engine === 'voxel' && !settings.voxel3D);

  return (
    <div className="studio-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadFile(f);
          e.target.value = '';
        }}
      />

      <header className="studio-header">
        <div className="topbar__left">
          <button
            type="button"
            className="px-btn px-btn--sm"
            onClick={() => setRoute('camera')}
          >
            ← CAM
          </button>
          <span className="pixel" style={{ fontSize: 10, color: 'var(--accent)' }}>
            STUDIO
          </span>
        </div>

        <div className="topbar__right">
          <button
            type="button"
            className="px-btn px-btn--sm px-btn--icon"
            disabled={historyPast.length === 0}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            onClick={() => {
              const prev = popUndo(settingsRef.current);
              if (prev) setSettings(prev);
            }}
          >
            <IconUndo size={12} />
          </button>
          <button
            type="button"
            className="px-btn px-btn--sm px-btn--icon"
            disabled={historyFuture.length === 0}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            onClick={() => {
              const next = popRedo(settingsRef.current);
              if (next) setSettings(next);
            }}
          >
            <IconRedo size={12} />
          </button>
          <button
            type="button"
            className="px-btn px-btn--sm"
            onClick={() => {
              applyCamSettings(structuredClone(settings));
              showToast('APPLIED TO CAMERA');
            }}
            title="Copy current Studio look back to Camera"
          >
            → CAM
          </button>
          <button
            type="button"
            className="px-btn px-btn--sm"
            onClick={() => fileInputRef.current?.click()}
          >
            OPEN
          </button>
          <button
            type="button"
            className="px-btn px-btn--sm px-btn--accent"
            disabled={!source}
            onClick={() => setExportOpen(true)}
          >
            <IconDownload size={12} /> EXPORT
          </button>
        </div>
      </header>

      <div className="studio-main">
        <section className="studio-stage">
          {source?.kind === 'video' && (
            <video
              ref={videoRef}
              src={source.url}
              playsInline
              loop={loop}
              muted={muted}
              className="sr-only"
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                setDuration(v.duration || 0);
                setSource({
                  ...source,
                  width: v.videoWidth || source.width,
                  height: v.videoHeight || source.height,
                  durationSec: v.duration || undefined,
                });
                setMediaVersion((n) => n + 1);
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
          )}

          {!source ? (
            <div
              className={`studio-empty ${dragOver ? 'studio-empty--drag' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files[0];
                if (f) loadFile(f);
              }}
            >
              <pre className="studio-empty__art">
{`┌──────────────────────┐
│  [ DROP PHOTO/VID ]  │
│    OR CTRL/CMD+V     │
└──────────────────────┘`}
              </pre>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Edit images and videos with all 9 real-time ASCII &amp; pixel engines.
                Everything stays 100% local on your device.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                <button
                  type="button"
                  className="px-btn px-btn--accent"
                  onClick={() => fileInputRef.current?.click()}
                >
                  CHOOSE FILE
                </button>
                <button type="button" className="px-btn" onClick={loadDemoArtwork}>
                  LOAD DEMO SCENE
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="studio-stage-hud">
                <button
                  type="button"
                  className={`px-btn px-btn--sm ${splitWipe ? 'px-btn--active' : ''}`}
                  onClick={() => setSplitWipe(!splitWipe)}
                  title="Toggle split wipe before/after"
                >
                  SPLIT
                </button>
                <button
                  type="button"
                  className={`px-btn px-btn--sm ${comparing ? 'px-btn--accent' : ''}`}
                  onPointerDown={() => setComparing(true)}
                  onPointerUp={() => setComparing(false)}
                  onPointerLeave={() => setComparing(false)}
                  title="Hold to compare original"
                >
                  CMP
                </button>
                <button
                  type="button"
                  className="px-btn px-btn--sm px-btn--icon"
                  aria-label="Zoom out"
                  onClick={() => setZoom(zoom - 0.25)}
                >
                  <IconZoomOut size={14} />
                </button>
                <button
                  type="button"
                  className="px-btn px-btn--sm"
                  onClick={resetView}
                  title="Reset zoom and pan"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  className="px-btn px-btn--sm px-btn--icon"
                  aria-label="Zoom in"
                  onClick={() => setZoom(zoom + 0.25)}
                >
                  <IconZoomIn size={14} />
                </button>
              </div>

              <div
                ref={wrapRef}
                className="studio-canvas-wrap"
                onTouchStart={(e) => {
                  if (e.touches.length === 2) {
                    const dx = e.touches[0].clientX - e.touches[1].clientX;
                    const dy = e.touches[0].clientY - e.touches[1].clientY;
                    pinchRef.current = { startDist: Math.hypot(dx, dy), startZoom: zoom };
                    panStateRef.current = null;
                  }
                }}
                onTouchMove={(e) => {
                  if (e.touches.length === 2 && pinchRef.current) {
                    const dx = e.touches[0].clientX - e.touches[1].clientX;
                    const dy = e.touches[0].clientY - e.touches[1].clientY;
                    const scale = Math.hypot(dx, dy) / Math.max(10, pinchRef.current.startDist);
                    setZoom(pinchRef.current.startZoom * scale);
                  }
                }}
                onTouchEnd={(e) => {
                  if (e.touches.length < 2) pinchRef.current = null;
                }}
                onWheel={(e) => {
                  e.preventDefault();
                  setZoom(zoom + (e.deltaY < 0 ? 0.2 : -0.2));
                }}
                onDoubleClick={resetView}
                onPointerDown={onCanvasPointerDown}
                onPointerMove={onCanvasPointerMove}
                onPointerUp={onCanvasPointerUp}
                onPointerLeave={onCanvasPointerUp}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files[0];
                  if (f) loadFile(f);
                }}
              >
                <canvas
                  ref={canvasRef}
                  className="stage-canvas"
                  data-pixelated={isPixelEngine ? 'true' : 'false'}
                  style={{
                    transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
                    maxWidth: '100%',
                    maxHeight: '100%',
                    width: 'auto',
                    height: 'auto',
                  }}
                />
                {splitWipe && (
                  <div
                    className="split-handle"
                    style={{ left: `${splitRatio * 100}%` }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      splitDragRef.current = true;
                    }}
                  />
                )}
              </div>

              {source.kind === 'video' && (
                <div className="studio-transport">
                  <button
                    type="button"
                    className="px-btn px-btn--sm px-btn--icon"
                    aria-label={playing ? 'Pause video' : 'Play video'}
                    onClick={() => {
                      const v = videoRef.current;
                      if (!v) return;
                      if (v.paused) void v.play();
                      else v.pause();
                    }}
                  >
                    {playing ? <IconPause size={12} /> : <IconPlay size={12} />}
                  </button>
                  <input
                    type="range"
                    className="px-slider"
                    aria-label="Video timeline scrubber"
                    min={0}
                    max={Math.max(0.1, duration)}
                    step={0.04}
                    value={currentTime}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      setCurrentTime(t);
                      if (videoRef.current) videoRef.current.currentTime = t;
                    }}
                  />
                  <span className="mono" style={{ fontSize: 10, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                    {currentTime.toFixed(1)}/{duration.toFixed(1)}s
                  </span>
                  <button
                    type="button"
                    className={`px-btn px-btn--sm ${loop ? 'px-btn--active' : ''}`}
                    onClick={() => setLoop(!loop)}
                  >
                    LOOP
                  </button>
                  <button
                    type="button"
                    className={`px-btn px-btn--sm ${muted ? 'px-btn--active' : ''}`}
                    onClick={() => setMuted(!muted)}
                  >
                    {muted ? 'MUTE' : 'SND'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <aside className="studio-sidebar" aria-label="Studio inspector">
          <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-dim)', background: 'var(--bg-well)' }}>
            <div className="chip-grid chip-grid--4" style={{ marginBottom: 6 }}>
              {(['ALL', 'CRT', 'PRINT', 'DIGITAL'] as PresetFilter[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`px-btn px-btn--sm ${presetCat === cat ? 'px-btn--active' : ''}`}
                  onClick={() => setPresetCat(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 }}>
              {filteredPresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="preset-card"
                  style={{ flex: '0 0 auto', minWidth: 108 }}
                  onClick={() => {
                    handleBeforeChange();
                    updateStudioSettings(p.patch);
                    showToast(`PRESET :: ${p.name.toUpperCase()}`);
                  }}
                >
                  <span className="preset-card__cat">{p.category}</span>
                  <span className="preset-card__name">{p.name}</span>
                </button>
              ))}
            </div>
          </div>

          <ControlsContent
            activeTab={tab}
            setActiveTab={setTab}
            onBeforeChange={handleBeforeChange}
            showPresets={false}
            settingsOverride={settings}
            onUpdateOverride={updateStudioSettings}
            onEffectOverride={updateStudioEffect}
            onResetOverride={resetStudioSettings}
          />
        </aside>
      </div>

      {source && (
        <StudioExportModal
          source={source}
          mediaEl={source.kind === 'image' ? imageRef.current : videoRef.current}
          activeSettings={settings}
        />
      )}
    </div>
  );
}
