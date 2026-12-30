import { useCallback, useEffect, useRef, useState } from 'react';
import { ENGINE_META } from '@/constants';
import { drawDemoScene } from '@/engine/demoScene';
import { buildCaptureFilename, codecToExt, codecToMime } from '@/engine/exporters';
import { renderFrame } from '@/engine/pipeline';
import {
  classifyCameraError,
  openCameraStream,
  stopStream,
  type FacingMode,
} from '@/platform/camera';
import { copyText } from '@/platform/clipboard';
import { triggerHaptic } from '@/platform/haptics';
import { canvasToBlob, saveBlob } from '@/platform/saveMedia';
import { useAppStore } from '@/store/useAppStore';
import type { CaptureItem, TimerSeconds } from '@/types';
import {
  IconCopy,
  IconFlip,
  IconGallery,
  IconSettings,
  IconStudio,
  IconVideo,
} from '../ui/PixelIcons';

const TIMER_CYCLE: TimerSeconds[] = [0, 3, 5, 10];

export function CameraView() {
  const settings = useAppStore((s) => s.settings);
  const stats = useAppStore((s) => s.stats);
  const drawerOpen = useAppStore((s) => s.drawerOpen);
  const galleryCount = useAppStore((s) => s.gallery.length);
  const useDemoFeed = useAppStore((s) => s.useDemoFeed);

  const setStats = useAppStore((s) => s.setStats);
  const setRoute = useAppStore((s) => s.setRoute);
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const setGalleryOpen = useAppStore((s) => s.setGalleryOpen);
  const setReviewCapture = useAppStore((s) => s.setReviewCapture);
  const addCaptureToGallery = useAppStore((s) => s.addCaptureToGallery);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const showToast = useAppStore((s) => s.showToast);
  const setUseDemoFeed = useAppStore((s) => s.setUseDemoFeed);

  const [facing, setFacing] = useState<FacingMode>('user');
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flashing, setFlashing] = useState(false);
  const [torchActive, setTorchActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef(settings);
  const demoRef = useRef(useDemoFeed);
  const facingRef = useRef(facing);
  const lastSizeRef = useRef({ w: 960, h: 640 });
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStartedRef = useRef(0);
  const countdownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    demoRef.current = useDemoFeed;
  }, [useDemoFeed]);

  useEffect(() => {
    facingRef.current = facing;
  }, [facing]);

  // Camera lifecycle
  const startCamera = useCallback(
    async (mode: FacingMode) => {
      stopStream(streamRef.current);
      streamRef.current = null;
      try {
        const stream = await openCameraStream(mode);
        streamRef.current = stream;
        const vid = videoRef.current;
        if (vid) {
          vid.srcObject = stream;
          await vid.play().catch(() => {});
        }
        setCameraNotice(null);
        setUseDemoFeed(false);
      } catch (err) {
        const info = classifyCameraError(err);
        setCameraNotice(info.message);
        setUseDemoFeed(true);
      }
    },
    [setUseDemoFeed],
  );

  useEffect(() => {
    if (!useDemoFeed) {
      void startCamera(facing);
    }
    return () => {
      stopStream(streamRef.current);
      streamRef.current = null;
    };
    // Only re-open camera when facing flips or user explicitly leaves demo mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing]);

  // Resize observer keeps canvas crisp and responsive to quality mode
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const q = settingsRef.current.renderQuality;
      const maxDim = q === 'fast' ? 760 : q === 'hd' ? 1440 : 1120;
      const dpr = Math.min(window.devicePixelRatio || 1, q === 'hd' ? 2 : 1.5);
      let w = Math.max(320, Math.round(rect.width * dpr));
      let h = Math.max(240, Math.round(rect.height * dpr));
      const scale = Math.min(1, maxDim / Math.max(w, h));
      w = Math.round(w * scale);
      h = Math.round(h * scale);
      lastSizeRef.current = { w, h };
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [settings.renderQuality]);

  // Main real-time render loop
  useEffect(() => {
    let rafId = 0;
    let frameCount = 0;
    let lastFpsStamp = performance.now();
    let avgMs = 0;

    if (!demoCanvasRef.current) {
      demoCanvasRef.current = document.createElement('canvas');
      demoCanvasRef.current.width = 640;
      demoCanvasRef.current.height = 480;
    }

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const curSettings = settingsRef.current;
      const video = videoRef.current;
      const hasLiveVideo =
        !demoRef.current &&
        video !== null &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0;

      if (ctx) {
        let src: CanvasImageSource;
        let sw: number;
        let sh: number;
        let mirrorFrame = false;

        if (hasLiveVideo && video) {
          src = video;
          sw = video.videoWidth;
          sh = video.videoHeight;
          mirrorFrame = curSettings.mirror && facingRef.current === 'user';
        } else {
          const demoCanvas = demoCanvasRef.current!;
          const dctx = demoCanvas.getContext('2d');
          const aspect = lastSizeRef.current.w / Math.max(1, lastSizeRef.current.h);
          const dw = aspect >= 1 ? 640 : 480;
          const dh = Math.round(dw / aspect);
          if (demoCanvas.width !== dw || demoCanvas.height !== dh) {
            demoCanvas.width = dw;
            demoCanvas.height = dh;
          }
          if (dctx) {
            drawDemoScene(dctx, dw, dh, now / 1000);
          }
          src = demoCanvas;
          sw = dw;
          sh = dh;
        }

        const out = renderFrame(
          ctx,
          src,
          sw,
          sh,
          lastSizeRef.current.w,
          lastSizeRef.current.h,
          curSettings,
          {
            timeSec: now / 1000,
            includeText: false,
            applyEffects: true,
            mirror: mirrorFrame,
          },
        );

        frameCount++;
        avgMs = avgMs === 0 ? out.renderMs : avgMs * 0.85 + out.renderMs * 0.15;

        if (now - lastFpsStamp >= 500) {
          const fps = Math.round((frameCount * 1000) / (now - lastFpsStamp));
          setStats({
            fps,
            renderMs: Number(avgMs.toFixed(1)),
            cols: out.cols,
            rows: out.rows,
            width: out.width,
            height: out.height,
            backend: 'main',
          });
          frameCount = 0;
          lastFpsStamp = now;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [setStats]);

  // Recording elapsed timer
  useEffect(() => {
    if (!recording) {
      setRecSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setRecSeconds((Date.now() - recStartedRef.current) / 1000);
    }, 200);
    return () => window.clearInterval(id);
  }, [recording]);

  // Cleanup countdown & recorder on unmount
  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  const performSnap = useCallback(async () => {
    const cur = settingsRef.current;
    const video = videoRef.current;
    const hasLiveVideo =
      !demoRef.current && video && video.readyState >= 2 && video.videoWidth > 0;

    let src: CanvasImageSource | null = null;
    let sw = 0;
    let sh = 0;
    let mirror = false;

    if (hasLiveVideo && video) {
      src = video;
      sw = video.videoWidth;
      sh = video.videoHeight;
      mirror = cur.mirror && facingRef.current === 'user';
    } else if (demoCanvasRef.current) {
      src = demoCanvasRef.current;
      sw = demoCanvasRef.current.width;
      sh = demoCanvasRef.current.height;
    }
    if (!src) return;

    // Brief front-camera screen flash simulation
    if (cur.screenFlash && !demoRef.current && facingRef.current === 'user') {
      setTorchActive(true);
      await new Promise((r) => window.setTimeout(r, 120));
    }

    const scale = Math.max(1, Math.min(8, cur.captureScale));
    const maxEdge = 3200;
    let outW = lastSizeRef.current.w * scale;
    let outH = lastSizeRef.current.h * scale;
    const clampScale = Math.min(1, maxEdge / Math.max(outW, outH));
    outW = Math.round(outW * clampScale);
    outH = Math.round(outH * clampScale);

    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    if (!octx) return;

    const scaledSettings = { ...cur, cellSize: Math.max(4, cur.cellSize * scale * clampScale) };
    const result = renderFrame(octx, src, sw, sh, outW, outH, scaledSettings, {
      timeSec: performance.now() / 1000,
      includeText: cur.engine === 'ascii' || cur.engine === 'braille' || cur.engine === 'matrix',
      applyEffects: true,
      mirror,
    });

    setTorchActive(false);
    if (cur.screenFlash) {
      setFlashing(true);
      window.setTimeout(() => setFlashing(false), 230);
    }
    triggerHaptic(cur.haptics, 16);

    // Capture clean un-processed source frame for clean re-editing in Studio
    let rawDataUrl: string | undefined;
    try {
      const rawCanvas = document.createElement('canvas');
      const rawScale = Math.min(1, 1280 / Math.max(sw, sh));
      rawCanvas.width = Math.max(64, Math.round(sw * rawScale));
      rawCanvas.height = Math.max(64, Math.round(sh * rawScale));
      const rctx = rawCanvas.getContext('2d');
      if (rctx) {
        if (mirror) {
          rctx.translate(rawCanvas.width, 0);
          rctx.scale(-1, 1);
        }
        rctx.drawImage(src, 0, 0, rawCanvas.width, rawCanvas.height);
        const rawBlob = await canvasToBlob(rawCanvas, 'image/jpeg', 0.92);
        rawDataUrl = URL.createObjectURL(rawBlob);
      }
    } catch {
      rawDataUrl = undefined;
    }

    const mimeType = codecToMime(cur.codec);
    const blob = await canvasToBlob(off, mimeType, cur.codec === 'png' ? 1 : 0.92);
    const dataUrl = URL.createObjectURL(blob);
    const filename = buildCaptureFilename(cur.engine, codecToExt(cur.codec));

    const capture: CaptureItem = {
      id: `cap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'image',
      createdAt: Date.now(),
      engine: cur.engine,
      mimeType: blob.type || mimeType,
      width: result.width,
      height: result.height,
      sizeBytes: blob.size,
      dataUrl,
      rawDataUrl,
      asciiText: result.text || undefined,
      blob,
      filename,
      settingsSnapshot: structuredClone(cur),
    };

    addCaptureToGallery(capture);

    if (cur.autoSave) {
      await saveBlob(blob, filename).catch(() => {});
      showToast(`SAVED ${cur.codec.toUpperCase()} (${result.width}×${result.height})`);
    } else {
      setReviewCapture(capture);
    }
  }, [addCaptureToGallery, setReviewCapture, showToast]);

  const handleShutter = useCallback(() => {
    if (countdown !== null) {
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
      setCountdown(null);
      showToast('TIMER CANCELLED', 'warn');
      return;
    }

    const wait = settingsRef.current.timerSeconds;
    if (wait <= 0) {
      void performSnap();
      return;
    }

    let remaining = wait;
    setCountdown(remaining);
    triggerHaptic(settingsRef.current.haptics, 10);

    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
        setCountdown(null);
        void performSnap();
      } else {
        setCountdown(remaining);
        triggerHaptic(settingsRef.current.haptics, 8);
      }
    }, 1000);
  }, [countdown, performSnap, showToast]);

  const handleCopyAscii = useCallback(async () => {
    const cur = settingsRef.current;
    const video = videoRef.current;
    const hasLiveVideo =
      !demoRef.current && video && video.readyState >= 2 && video.videoWidth > 0;
    const src = hasLiveVideo && video ? video : demoCanvasRef.current;
    if (!src) return;
    const sw = hasLiveVideo && video ? video.videoWidth : demoCanvasRef.current!.width;
    const sh = hasLiveVideo && video ? video.videoHeight : demoCanvasRef.current!.height;

    const tmp = document.createElement('canvas');
    const tctx = tmp.getContext('2d');
    if (!tctx) return;

    const textEngine = cur.engine === 'braille' || cur.engine === 'matrix' ? cur.engine : 'ascii';
    const res = renderFrame(
      tctx,
      src,
      sw,
      sh,
      640,
      400,
      { ...cur, engine: textEngine, cellSize: Math.max(8, cur.cellSize) },
      {
        timeSec: performance.now() / 1000,
        includeText: true,
        applyEffects: false,
        mirror: Boolean(hasLiveVideo && cur.mirror && facingRef.current === 'user'),
      },
    );

    const ok = await copyText(res.text);
    triggerHaptic(cur.haptics, 10);
    showToast(ok ? `COPIED ${res.cols}×${res.rows} TEXT` : 'COPY FAILED', ok ? 'ok' : 'err');
  }, [showToast]);

  const toggleRecording = useCallback(() => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      showToast('VIDEO RECORDING UNSUPPORTED', 'warn');
      return;
    }

    const stream = canvas.captureStream(30);
    const candidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const mimeType = candidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? '';

    try {
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 })
        : new MediaRecorder(stream);

      recChunksRef.current = [];
      recStartedRef.current = Date.now();
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalType = recorder.mimeType || mimeType || 'video/webm';
        const ext = finalType.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(recChunksRef.current, { type: finalType });
        const url = URL.createObjectURL(blob);
        const dur = (Date.now() - recStartedRef.current) / 1000;
        const filename = buildCaptureFilename(settingsRef.current.engine, ext);
        const item: CaptureItem = {
          id: `vid-${Date.now()}`,
          kind: 'video',
          createdAt: Date.now(),
          engine: settingsRef.current.engine,
          mimeType: finalType,
          width: canvas.width,
          height: canvas.height,
          sizeBytes: blob.size,
          dataUrl: url,
          blob,
          durationSec: dur,
          filename,
          settingsSnapshot: structuredClone(settingsRef.current),
        };
        addCaptureToGallery(item);
        setReviewCapture(item);
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      triggerHaptic(settingsRef.current.haptics, [15, 30, 15]);
      showToast('RECORDING STARTED');
    } catch {
      showToast('RECORD FAILED', 'err');
    }
  }, [addCaptureToGallery, recording, setReviewCapture, showToast]);

  // Swipe left/right on viewfinder to switch engines smoothly
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const idx = ENGINE_META.findIndex((m) => m.id === settings.engine);
      const nextIdx =
        dx < 0
          ? (idx + 1) % ENGINE_META.length
          : (idx - 1 + ENGINE_META.length) % ENGINE_META.length;
      const next = ENGINE_META[nextIdx];
      updateSettings({ engine: next.id });
      triggerHaptic(settings.haptics, 8);
      showToast(`ENGINE :: ${next.label}`);
    }
  };

  const cycleTimer = () => {
    const idx = TIMER_CYCLE.indexOf(settings.timerSeconds);
    const next = TIMER_CYCLE[(idx + 1) % TIMER_CYCLE.length];
    updateSettings({ timerSeconds: next });
    showToast(next === 0 ? 'TIMER OFF' : `TIMER ${next}S`);
  };

  const flipCamera = () => {
    setUseDemoFeed(false);
    setFacing((f) => (f === 'user' ? 'environment' : 'user'));
    triggerHaptic(settings.haptics, 10);
    showToast(facing === 'user' ? 'REAR CAMERA' : 'FRONT CAMERA');
  };

  const toggleDemo = () => {
    if (useDemoFeed) {
      setUseDemoFeed(false);
      void startCamera(facing);
      showToast('CONNECTING CAMERA');
    } else {
      stopStream(streamRef.current);
      streamRef.current = null;
      setUseDemoFeed(true);
      setCameraNotice('DEMO CALIBRATION FEED');
      showToast('DEMO FEED ON');
    }
  };

  // Spacebar shutter shortcut when no dialog is focused
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (useAppStore.getState().reviewCapture || useAppStore.getState().galleryOpen) return;
      e.preventDefault();
      if (recording) toggleRecording();
      else handleShutter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleShutter, recording, toggleRecording]);

  const isPixelEngine =
    settings.engine === 'dither' || (settings.engine === 'voxel' && !settings.voxel3D);

  return (
    <main className="app-shell">
      <video ref={videoRef} playsInline muted autoPlay className="sr-only" />

      <header className="topbar">
        <div className="topbar__left">
          <div className="brand-mark">
            <span className={`brand-dot ${recording ? 'brand-dot--rec' : ''}`} />
            <span>ASCII-CLICK</span>
          </div>
          <div className="telemetry-strip" aria-live="off">
            <span>
              <strong>{stats.fps}</strong> FPS
            </span>
            <span>
              <strong>{stats.renderMs.toFixed(1)}</strong>MS
            </span>
            <span>
              {stats.cols}×{stats.rows}
            </span>
          </div>
        </div>

        <div className="topbar__right">
          <button
            type="button"
            className="px-btn px-btn--sm px-btn--icon desktop-only-btn"
            onClick={() => useAppStore.getState().setHelpOpen(true)}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
          >
            ?
          </button>
          <button
            type="button"
            className="px-btn px-btn--sm"
            onClick={() => setRoute('studio')}
            title="Open photo & video Studio (S)"
          >
            <IconStudio size={12} /> STUDIO
          </button>
          <button
            type="button"
            className="px-btn px-btn--sm"
            onClick={() => setGalleryOpen(true)}
            aria-label="Open captures gallery"
          >
            <IconGallery size={12} /> {galleryCount}
          </button>
          <button
            type="button"
            className={`px-btn px-btn--sm px-btn--icon ${drawerOpen ? 'px-btn--active' : ''}`}
            onClick={() => setDrawerOpen(!drawerOpen)}
            aria-label="Toggle controls"
            aria-expanded={drawerOpen}
          >
            <IconSettings size={13} />
          </button>
        </div>
      </header>

      {recording ? (
        <div className="feed-banner feed-banner--rec">
          ● REC {String(Math.floor(recSeconds / 60)).padStart(2, '0')}:
          {String(Math.floor(recSeconds % 60)).padStart(2, '0')}
        </div>
      ) : (
        useDemoFeed && (
          <div className="feed-banner">
            <span>{cameraNotice ? 'DEMO FEED' : 'DEMO'}</span>
            <button
              type="button"
              className="px-btn px-btn--sm"
              style={{ height: 24, padding: '0 8px', fontSize: 8 }}
              onClick={() => {
                setUseDemoFeed(false);
                void startCamera(facing);
              }}
            >
              RETRY CAM
            </button>
          </div>
        )
      )}

      <div
        ref={viewportRef}
        className="stage-viewport"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <canvas
          ref={canvasRef}
          className="stage-canvas"
          data-pixelated={isPixelEngine ? 'true' : 'false'}
        />
        {settings.gridOverlay !== 'none' && (
          <div className={`grid-overlay grid-overlay--${settings.gridOverlay}`} />
        )}
        <div className={`reticle ${drawerOpen ? 'reticle--drawer-open' : ''}`}>
          <span className="reticle__corner reticle__corner--tl" />
          <span className="reticle__corner reticle__corner--tr" />
          <span className="reticle__corner reticle__corner--bl" />
          <span className="reticle__corner reticle__corner--br" />
        </div>
      </div>

      <nav className="camera-dock" aria-label="Camera controls">
        <div className="engine-strip" role="radiogroup" aria-label="Render engine">
          {ENGINE_META.map((eng) => (
            <button
              key={eng.id}
              type="button"
              role="radio"
              aria-checked={settings.engine === eng.id}
              className={`engine-chip ${settings.engine === eng.id ? 'engine-chip--active' : ''}`}
              onClick={() => {
                updateSettings({ engine: eng.id });
                triggerHaptic(settings.haptics, 8);
                showToast(`ENGINE :: ${eng.label}`);
              }}
              title={`${eng.desc} (${eng.key})`}
            >
              {eng.label}
            </button>
          ))}
        </div>

        <div className="dock-controls">
          <div className="dock-group dock-group--left">
            <button
              type="button"
              className={`px-btn px-btn--sm ${useDemoFeed ? 'px-btn--active' : ''}`}
              onClick={toggleDemo}
              title="Toggle demo calibration feed"
            >
              {useDemoFeed ? 'DEMO' : 'LIVE'}
            </button>
            <button
              type="button"
              className="px-btn px-btn--sm px-btn--icon"
              onClick={handleCopyAscii}
              title="Copy current frame as text"
              aria-label="Copy frame as ASCII text"
            >
              <IconCopy size={12} />
            </button>
            <button
              type="button"
              className={`px-btn px-btn--sm ${settings.timerSeconds > 0 ? 'px-btn--active' : ''}`}
              onClick={cycleTimer}
              title="Shutter countdown timer"
              aria-label="Cycle shutter timer"
            >
              {settings.timerSeconds === 0 ? '0S' : `${settings.timerSeconds}S`}
            </button>
          </div>

          <button
            type="button"
            className={`shutter-btn ${recording ? 'shutter-btn--recording' : ''}`}
            onClick={recording ? toggleRecording : handleShutter}
            aria-label={recording ? 'Stop recording' : 'Capture snapshot'}
          >
            <span className="shutter-btn__core">
              {recording ? 'STOP' : countdown !== null ? countdown : 'SNAP'}
            </span>
          </button>

          <div className="dock-group dock-group--right">
            <button
              type="button"
              className={`px-btn px-btn--sm px-btn--icon ${recording ? 'px-btn--danger' : ''}`}
              onClick={toggleRecording}
              title={recording ? 'Stop video recording' : 'Record video clip'}
              aria-label={recording ? 'Stop video recording' : 'Record video clip'}
            >
              <IconVideo size={13} />
            </button>
            <button
              type="button"
              className="px-btn px-btn--sm px-btn--icon"
              onClick={flipCamera}
              title="Switch camera (F)"
              aria-label="Switch front or rear camera"
            >
              <IconFlip size={13} />
            </button>
          </div>
        </div>
      </nav>

      {countdown !== null && (
        <div className="countdown-overlay" aria-live="assertive">
          <span className="countdown-digit">{countdown}</span>
        </div>
      )}

      {torchActive && <div className="screen-torch" />}
      {flashing && <div className="shutter-flash" />}
    </main>
  );
}
