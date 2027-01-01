import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ENGINE_META } from '@/constants';
import { drawDemoScene } from '@/engine/demoScene';
import { buildCaptureFilename, codecToExt, codecToMime } from '@/engine/exporters';
import { computeAspectCrop, computeCaptureDimensions, renderFrame } from '@/engine/pipeline';
import {
  applyCameraTorch,
  applyCameraZoom,
  classifyCameraError,
  getCameraCapabilities,
  openCameraStream,
  stopStream,
  triggerTapFocus,
  type FacingMode,
} from '@/platform/camera';
import { copyText } from '@/platform/clipboard';
import { triggerHaptic } from '@/platform/haptics';
import { canvasToBlob, saveBlob } from '@/platform/saveMedia';
import { useAppStore } from '@/store/useAppStore';
import type { AspectMode, CaptureItem, GridOverlay, TimerSeconds } from '@/types';
import {
  IconCopy,
  IconFlip,
  IconFreeze,
  IconGallery,
  IconSettings,
  IconStudio,
  IconTorch,
  IconVideo,
} from '../ui/PixelIcons';

const TIMER_CYCLE: TimerSeconds[] = [0, 3, 5, 10];
const ASPECT_CYCLE: AspectMode[] = ['full', '4:3', '1:1', '16:9'];
const GRID_CYCLE: GridOverlay[] = ['none', 'thirds', 'crosshair'];

function computeFrameBox(
  availW: number,
  availH: number,
  aspect: AspectMode,
): { width: number; height: number } {
  const safeW = Math.max(120, availW);
  const safeH = Math.max(120, availH);
  if (aspect === 'full') {
    return { width: safeW, height: safeH };
  }
  const ratio = aspect === '1:1' ? 1 : aspect === '4:3' ? 4 / 3 : 16 / 9;
  const containerRatio = safeW / safeH;
  if (containerRatio > ratio) {
    return { width: Math.round(safeH * ratio), height: Math.round(safeH) };
  }
  return { width: Math.round(safeW), height: Math.round(safeW / ratio) };
}

export function CameraView() {
  const settings = useAppStore((s) => s.settings);
  const stats = useAppStore((s) => s.stats);
  const drawerOpen = useAppStore((s) => s.drawerOpen);
  const gallery = useAppStore((s) => s.gallery);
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
  const [screenTorchActive, setScreenTorchActive] = useState(false);
  const [hwTorchOn, setHwTorchOn] = useState(false);
  const [hasHwTorch, setHasHwTorch] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [frameBox, setFrameBox] = useState({ width: 640, height: 480 });
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number; key: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const freezeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const ratioFrameRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef(settings);
  const demoRef = useRef(useDemoFeed);
  const facingRef = useRef(facing);
  const frozenRef = useRef(frozen);
  const digitalZoomRef = useRef(1);
  const lastSizeRef = useRef({ w: 960, h: 640 });
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapRef = useRef(0);
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStartedRef = useRef(0);
  const countdownTimerRef = useRef<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    demoRef.current = useDemoFeed;
  }, [useDemoFeed]);

  useEffect(() => {
    facingRef.current = facing;
  }, [facing]);

  useEffect(() => {
    frozenRef.current = frozen;
  }, [frozen]);

  // Apply hardware + residual digital zoom seamlessly whenever zoom changes
  useEffect(() => {
    let active = true;
    const syncZoom = async () => {
      const clamped = Math.max(1, Math.min(settings.maxZoom, settings.cameraZoom));
      if (!useDemoFeed && streamRef.current) {
        const residual = await applyCameraZoom(streamRef.current, clamped);
        if (active) digitalZoomRef.current = residual;
      } else {
        digitalZoomRef.current = clamped;
      }
    };
    void syncZoom();
    return () => {
      active = false;
    };
  }, [settings.cameraZoom, settings.maxZoom, useDemoFeed]);

  const startCamera = useCallback(
    async (mode: FacingMode) => {
      stopStream(streamRef.current);
      streamRef.current = null;
      setHwTorchOn(false);
      setHasHwTorch(false);
      try {
        const stream = await openCameraStream(mode);
        streamRef.current = stream;
        const vid = videoRef.current;
        if (vid) {
          vid.srcObject = stream;
          await vid.play().catch(() => {});
        }
        const caps = getCameraCapabilities(stream);
        setHasHwTorch(caps.hasTorch);
        const residual = await applyCameraZoom(
          stream,
          Math.max(1, Math.min(settingsRef.current.maxZoom, settingsRef.current.cameraZoom)),
        );
        digitalZoomRef.current = residual;
        setCameraNotice(null);
        setUseDemoFeed(false);
      } catch (err) {
        const info = classifyCameraError(err);
        setCameraNotice(info.message);
        digitalZoomRef.current = settingsRef.current.cameraZoom;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing]);

  // Compute auto-adjusting aspect-ratio border frame inside available viewfinder space
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const recalc = () => {
      const style = window.getComputedStyle(el);
      const padL = parseFloat(style.paddingLeft) || 0;
      const padR = parseFloat(style.paddingRight) || 0;
      const padT = parseFloat(style.paddingTop) || 0;
      const padB = parseFloat(style.paddingBottom) || 0;
      const availW = el.clientWidth - padL - padR;
      const availH = el.clientHeight - padT - padB;
      const box = computeFrameBox(availW, availH, settings.aspect);
      setFrameBox(box);

      const q = settingsRef.current.renderQuality;
      const maxDim = q === 'fast' ? 760 : q === 'hd' ? 1440 : 1120;
      const dpr = Math.min(window.devicePixelRatio || 1, q === 'hd' ? 2 : 1.5);
      let rw = Math.max(240, Math.round(box.width * dpr));
      let rh = Math.max(240, Math.round(box.height * dpr));
      const scale = Math.min(1, maxDim / Math.max(rw, rh));
      rw = Math.round(rw * scale);
      rh = Math.round(rh * scale);
      lastSizeRef.current = { w: rw, h: rh };
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [settings.aspect, settings.renderQuality, drawerOpen]);

  // Real-time render loop supporting live camera, demo calibration scene, and frozen frame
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

        if (frozenRef.current && freezeCanvasRef.current && freezeCanvasRef.current.width > 0) {
          src = freezeCanvasRef.current;
          sw = freezeCanvasRef.current.width;
          sh = freezeCanvasRef.current.height;
          mirrorFrame = false;
        } else if (hasLiveVideo && video) {
          src = video;
          sw = video.videoWidth;
          sh = video.videoHeight;
          mirrorFrame = curSettings.mirror && facingRef.current === 'user';
        } else {
          const demoCanvas = demoCanvasRef.current!;
          const dctx = demoCanvas.getContext('2d');
          const ratio = lastSizeRef.current.w / Math.max(1, lastSizeRef.current.h);
          const dw = ratio >= 1 ? 640 : 480;
          const dh = Math.round(dw / ratio);
          if (demoCanvas.width !== dw || demoCanvas.height !== dh) {
            demoCanvas.width = dw;
            demoCanvas.height = dh;
          }
          if (dctx) drawDemoScene(dctx, dw, dh, now / 1000);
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
            zoom: digitalZoomRef.current,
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

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  const toggleFreeze = useCallback(() => {
    if (frozenRef.current) {
      setFrozen(false);
      showToast('LIVE RESUMED');
      return;
    }
    const video = videoRef.current;
    const hasLiveVideo =
      !demoRef.current && video && video.readyState >= 2 && video.videoWidth > 0;
    const src = hasLiveVideo && video ? video : demoCanvasRef.current;
    if (!src) return;
    const sw = hasLiveVideo && video ? video.videoWidth : demoCanvasRef.current!.width;
    const sh = hasLiveVideo && video ? video.videoHeight : demoCanvasRef.current!.height;

    const snap = document.createElement('canvas');
    snap.width = sw;
    snap.height = sh;
    const sctx = snap.getContext('2d');
    if (!sctx) return;
    if (hasLiveVideo && settingsRef.current.mirror && facingRef.current === 'user') {
      sctx.translate(sw, 0);
      sctx.scale(-1, 1);
    }
    sctx.drawImage(src, 0, 0, sw, sh);
    freezeCanvasRef.current = snap;
    setFrozen(true);
    triggerHaptic(settingsRef.current.haptics, 10);
    showToast('FRAME FROZEN');
  }, [showToast]);

  const toggleTorch = useCallback(async () => {
    if (!useDemoFeed && facingRef.current === 'environment' && hasHwTorch) {
      const next = !hwTorchOn;
      const ok = await applyCameraTorch(streamRef.current, next);
      if (ok) {
        setHwTorchOn(next);
        showToast(next ? 'TORCH ON' : 'TORCH OFF');
        return;
      }
    }
    const nextFlash = !settingsRef.current.screenFlash;
    updateSettings({ screenFlash: nextFlash });
    showToast(nextFlash ? 'FLASH ON' : 'FLASH OFF');
  }, [hasHwTorch, hwTorchOn, showToast, updateSettings, useDemoFeed]);

  const performSnap = useCallback(async () => {
    const cur = settingsRef.current;
    const video = videoRef.current;
    const hasLiveVideo =
      !demoRef.current && video && video.readyState >= 2 && video.videoWidth > 0;

    let src: CanvasImageSource | null = null;
    let sw = 0;
    let sh = 0;
    let mirror = false;

    if (frozenRef.current && freezeCanvasRef.current) {
      src = freezeCanvasRef.current;
      sw = freezeCanvasRef.current.width;
      sh = freezeCanvasRef.current.height;
    } else if (hasLiveVideo && video) {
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

    if (cur.screenFlash && !demoRef.current && facingRef.current === 'user' && !frozenRef.current) {
      setScreenTorchActive(true);
      await new Promise((r) => window.setTimeout(r, 120));
    }

    const dims = computeCaptureDimensions(lastSizeRef.current.w, lastSizeRef.current.h, cur.captureScale);
    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    if (!octx) return;

    const scaledSettings = { ...cur, cellSize: Math.max(4, cur.cellSize * dims.effectiveScale) };
    const result = renderFrame(octx, src, sw, sh, dims.width, dims.height, scaledSettings, {
      timeSec: performance.now() / 1000,
      includeText: cur.engine === 'ascii' || cur.engine === 'braille' || cur.engine === 'matrix',
      applyEffects: true,
      mirror,
      zoom: digitalZoomRef.current,
    });

    setScreenTorchActive(false);
    if (cur.screenFlash) {
      setFlashing(true);
      window.setTimeout(() => setFlashing(false), 230);
    }
    triggerHaptic(cur.haptics, 16);

    // Save exact aspect-cropped & zoomed raw frame so Studio matches viewfinder framing precisely
    let rawDataUrl: string | undefined;
    try {
      const crop = computeAspectCrop(sw, sh, dims.width, dims.height, cur.aspect, digitalZoomRef.current);
      const rawScale = Math.min(1, 1280 / Math.max(crop.sw, crop.sh));
      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = Math.max(64, Math.round(crop.sw * rawScale));
      rawCanvas.height = Math.max(64, Math.round(crop.sh * rawScale));
      const rctx = rawCanvas.getContext('2d');
      if (rctx) {
        if (mirror) {
          rctx.translate(rawCanvas.width, 0);
          rctx.scale(-1, 1);
        }
        rctx.drawImage(src, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, rawCanvas.width, rawCanvas.height);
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
    const src =
      frozenRef.current && freezeCanvasRef.current
        ? freezeCanvasRef.current
        : hasLiveVideo && video
          ? video
          : demoCanvasRef.current;
    if (!src) return;
    const sw =
      frozenRef.current && freezeCanvasRef.current
        ? freezeCanvasRef.current.width
        : hasLiveVideo && video
          ? video.videoWidth
          : demoCanvasRef.current!.width;
    const sh =
      frozenRef.current && freezeCanvasRef.current
        ? freezeCanvasRef.current.height
        : hasLiveVideo && video
          ? video.videoHeight
          : demoCanvasRef.current!.height;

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
        mirror: Boolean(!frozenRef.current && hasLiveVideo && cur.mirror && facingRef.current === 'user'),
        zoom: digitalZoomRef.current,
        drawStamp: false,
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

  // Two-finger pinch-to-zoom + swipe engine + tap-to-focus + double-tap reset zoom
  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        startDist: Math.hypot(dx, dy),
        startZoom: settingsRef.current.cameraZoom,
      };
      swipeStartRef.current = null;
    }
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = dist / Math.max(10, pinchRef.current.startDist);
      const nextZoom = Number(
        Math.max(1, Math.min(settingsRef.current.maxZoom, pinchRef.current.startZoom * scale)).toFixed(2),
      );
      updateSettings({ cameraZoom: nextZoom });
    }
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchRef.current = null;
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinchRef.current) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinchRef.current) {
      swipeStartRef.current = null;
      return;
    }
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      const idx = ENGINE_META.findIndex((m) => m.id === settings.engine);
      const nextIdx =
        dx < 0
          ? (idx + 1) % ENGINE_META.length
          : (idx - 1 + ENGINE_META.length) % ENGINE_META.length;
      const next = ENGINE_META[nextIdx];
      updateSettings({ engine: next.id });
      triggerHaptic(settings.haptics, 8);
      showToast(`ENGINE :: ${next.label}`);
      return;
    }

    if (Math.hypot(dx, dy) < 12 && ratioFrameRef.current) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        updateSettings({ cameraZoom: 1 });
        showToast('ZOOM 1.0×');
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      const rect = ratioFrameRef.current.getBoundingClientRect();
      const fx = e.clientX - rect.left;
      const fy = e.clientY - rect.top;
      if (fx >= 0 && fy >= 0 && fx <= rect.width && fy <= rect.height) {
        setFocusPoint({ x: fx, y: fy, key: now });
        void triggerTapFocus(streamRef.current);
        if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
        focusTimerRef.current = window.setTimeout(() => setFocusPoint(null), 950);
      }
    }
  };

  const cycleTimer = () => {
    const idx = TIMER_CYCLE.indexOf(settings.timerSeconds);
    const next = TIMER_CYCLE[(idx + 1) % TIMER_CYCLE.length];
    updateSettings({ timerSeconds: next });
    showToast(next === 0 ? 'TIMER OFF' : `TIMER ${next}S`);
  };

  const cycleAspect = () => {
    const idx = ASPECT_CYCLE.indexOf(settings.aspect);
    const next = ASPECT_CYCLE[(idx + 1) % ASPECT_CYCLE.length];
    updateSettings({ aspect: next });
    showToast(`RATIO :: ${next.toUpperCase()}`);
  };

  const cycleGrid = () => {
    const idx = GRID_CYCLE.indexOf(settings.gridOverlay);
    const next = GRID_CYCLE[(idx + 1) % GRID_CYCLE.length];
    updateSettings({ gridOverlay: next });
    showToast(`GRID :: ${next.toUpperCase()}`);
  };

  const flipCamera = () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
    }
    setFrozen(false);
    setUseDemoFeed(false);
    setFacing((f) => (f === 'user' ? 'environment' : 'user'));
    triggerHaptic(settings.haptics, 10);
    showToast(facing === 'user' ? 'REAR CAMERA' : 'FRONT CAMERA');
  };

  const toggleDemo = () => {
    setFrozen(false);
    if (useDemoFeed) {
      setUseDemoFeed(false);
      void startCamera(facing);
      showToast('CONNECTING CAMERA');
    } else {
      stopStream(streamRef.current);
      streamRef.current = null;
      setUseDemoFeed(true);
      setCameraNotice('DEMO CALIBRATION');
      showToast('DEMO FEED ON');
    }
  };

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

  const zoomSteps = useMemo(() => {
    if (settings.maxZoom >= 8) return [1, 2, 4, 8];
    if (settings.maxZoom >= 5) return [1, 2, 3, 5];
    return [1, 1.5, 2, 3];
  }, [settings.maxZoom]);

  const latestCapture = gallery[0] ?? null;
  const isPixelEngine =
    settings.engine === 'dither' ||
    settings.engine === 'thermal' ||
    (settings.engine === 'voxel' && !settings.voxel3D);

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
          <button
            type="button"
            className={`px-btn px-btn--icon ${hwTorchOn || settings.screenFlash ? 'px-btn--active' : ''}`}
            onClick={() => void toggleTorch()}
            aria-label="Toggle flash or torch"
            title="Flash / Torch"
          >
            <IconTorch size={17} />
          </button>
          <button
            type="button"
            className={`px-btn px-btn--sm ${settings.timerSeconds > 0 ? 'px-btn--active' : ''}`}
            onClick={cycleTimer}
            aria-label="Cycle shutter timer"
            title="Shutter timer"
          >
            {settings.timerSeconds === 0 ? '0S' : `${settings.timerSeconds}S`}
          </button>
        </div>

        <div className="topbar__right">
          <button
            type="button"
            className="px-btn px-btn--sm"
            onClick={cycleAspect}
            aria-label="Cycle aspect ratio"
            title="Aspect ratio border frame"
          >
            {settings.aspect.toUpperCase()}
          </button>
          <button
            type="button"
            className={`px-btn px-btn--sm ${settings.gridOverlay !== 'none' ? 'px-btn--active' : ''}`}
            onClick={cycleGrid}
            aria-label="Cycle grid overlay"
            title="Composition grid (G)"
          >
            {settings.gridOverlay === 'none'
              ? 'GRD'
              : settings.gridOverlay === 'thirds'
                ? '3×3'
                : '+'}
          </button>
          <button
            type="button"
            className="px-btn px-btn--icon desktop-only-btn"
            onClick={() => useAppStore.getState().setHelpOpen(true)}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
          >
            ?
          </button>
          <button
            type="button"
            className={`px-btn px-btn--icon ${drawerOpen ? 'px-btn--active' : ''}`}
            onClick={() => setDrawerOpen(!drawerOpen)}
            aria-label="Toggle controls"
            aria-expanded={drawerOpen}
          >
            <IconSettings size={17} />
          </button>
        </div>
      </header>

      {recording ? (
        <div className="feed-banner feed-banner--rec">
          ● REC {String(Math.floor(recSeconds / 60)).padStart(2, '0')}:
          {String(Math.floor(recSeconds % 60)).padStart(2, '0')}
        </div>
      ) : frozen ? (
        <div className="feed-banner feed-banner--frz">
          <span>❄ FRAME FROZEN</span>
          <button
            type="button"
            className="px-btn px-btn--sm"
            style={{ minHeight: 28, padding: '0 8px', fontSize: 9 }}
            onClick={toggleFreeze}
          >
            RESUME
          </button>
        </div>
      ) : (
        useDemoFeed && (
          <div className="feed-banner">
            <span>{cameraNotice ? 'DEMO' : 'DEMO'}</span>
            <button
              type="button"
              className="px-btn px-btn--sm"
              style={{ minHeight: 28, padding: '0 8px', fontSize: 9 }}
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
        className={`stage-viewport ${drawerOpen ? 'stage-viewport--drawer-open' : ''}`}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <div
          ref={ratioFrameRef}
          className={`ratio-frame ${recording ? 'ratio-frame--rec' : ''}`}
          style={{ width: frameBox.width, height: frameBox.height }}
        >
          <canvas
            ref={canvasRef}
            className="stage-canvas"
            data-pixelated={isPixelEngine ? 'true' : 'false'}
          />
          {settings.gridOverlay !== 'none' && (
            <div className={`grid-overlay grid-overlay--${settings.gridOverlay}`} />
          )}
          <span className="ratio-frame__badge">
            {settings.aspect.toUpperCase()} · <strong>{settings.cameraZoom.toFixed(1)}×</strong>
          </span>
          <span className="reticle__corner reticle__corner--tl" />
          <span className="reticle__corner reticle__corner--tr" />
          <span className="reticle__corner reticle__corner--bl" />
          <span className="reticle__corner reticle__corner--br" />
          {focusPoint && (
            <span
              key={focusPoint.key}
              className="focus-ring"
              style={{ left: focusPoint.x, top: focusPoint.y }}
            />
          )}
        </div>
      </div>

      <nav className="camera-dock" aria-label="Camera controls">
        <div className="utility-strip">
          <div className="zoom-strip" role="group" aria-label="Camera zoom">
            {zoomSteps.map((z) => (
              <button
                key={z}
                type="button"
                className={`zoom-pill ${Math.abs(settings.cameraZoom - z) < 0.08 ? 'zoom-pill--active' : ''}`}
                onClick={() => {
                  updateSettings({ cameraZoom: z });
                  triggerHaptic(settings.haptics, 6);
                }}
              >
                {z}×
              </button>
            ))}
          </div>

          <div className="zoom-strip">
            <button
              type="button"
              className={`zoom-pill ${frozen ? 'zoom-pill--active' : ''}`}
              onClick={toggleFreeze}
              title="Freeze current frame to tune settings"
              aria-label="Freeze frame"
            >
              <IconFreeze size={12} /> FRZ
            </button>
            <button
              type="button"
              className={`zoom-pill ${useDemoFeed ? 'zoom-pill--active' : ''}`}
              onClick={toggleDemo}
              title="Toggle demo calibration feed"
            >
              {useDemoFeed ? 'DEMO' : 'LIVE'}
            </button>
            <button
              type="button"
              className="zoom-pill"
              onClick={handleCopyAscii}
              aria-label="Copy frame as ASCII text"
              title="Copy frame as text"
            >
              <IconCopy size={12} />
            </button>
          </div>
        </div>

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
              className="px-btn--thumb"
              onClick={() => setGalleryOpen(true)}
              aria-label="Open captures gallery"
              title={`Gallery (${gallery.length})`}
            >
              {latestCapture ? (
                latestCapture.kind === 'image' ? (
                  <img src={latestCapture.dataUrl} alt="Latest capture" />
                ) : (
                  <video src={latestCapture.dataUrl} muted playsInline />
                )
              ) : (
                <IconGallery size={18} style={{ color: 'var(--text-secondary)' }} />
              )}
            </button>
            <button
              type="button"
              className="px-btn px-btn--dock"
              onClick={() => setRoute('studio')}
              aria-label="Open Studio editor"
              title="Open photo & video Studio (S)"
            >
              <IconStudio size={18} />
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
              className={`px-btn px-btn--dock ${recording ? 'px-btn--danger' : ''}`}
              onClick={toggleRecording}
              title={recording ? 'Stop video recording' : 'Record video clip'}
              aria-label={recording ? 'Stop video recording' : 'Record video clip'}
            >
              <IconVideo size={19} />
            </button>
            <button
              type="button"
              className="px-btn px-btn--dock"
              onClick={flipCamera}
              title="Switch camera (F)"
              aria-label="Switch front or rear camera"
            >
              <IconFlip size={19} />
            </button>
          </div>
        </div>
      </nav>

      {countdown !== null && (
        <div className="countdown-overlay" aria-live="assertive">
          <span className="countdown-digit">{countdown}</span>
        </div>
      )}

      {screenTorchActive && <div className="screen-torch" />}
      {flashing && <div className="shutter-flash" />}
    </main>
  );
}
