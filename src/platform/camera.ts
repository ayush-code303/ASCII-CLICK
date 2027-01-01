export type FacingMode = 'user' | 'environment';

export interface CameraErrorInfo {
  code: 'unsupported' | 'denied' | 'missing' | 'busy' | 'unknown';
  message: string;
}

export interface CameraCapabilities {
  zoomMin: number;
  zoomMax: number;
  hasHardwareZoom: boolean;
  hasTorch: boolean;
  hasFocusMode: boolean;
}

export function classifyCameraError(err: unknown): CameraErrorInfo {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return { code: 'denied', message: 'CAMERA PERMISSION DENIED' };
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return { code: 'missing', message: 'NO CAMERA DETECTED' };
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return { code: 'busy', message: 'CAMERA BUSY' };
  }
  return { code: 'unknown', message: 'CAMERA UNAVAILABLE' };
}

export async function openCameraStream(facingMode: FacingMode): Promise<MediaStream> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new DOMException('MediaDevices unavailable', 'NotFoundError');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
  } catch {
    return navigator.mediaDevices.getUserMedia({
      audio: false,
      video: true,
    });
  }
}

export function getCameraCapabilities(stream: MediaStream | null): CameraCapabilities {
  const track = stream?.getVideoTracks()[0];
  if (!track || typeof track.getCapabilities !== 'function') {
    return { zoomMin: 1, zoomMax: 1, hasHardwareZoom: false, hasTorch: false, hasFocusMode: false };
  }
  const caps = track.getCapabilities() as MediaTrackCapabilities & {
    zoom?: { min?: number; max?: number };
    torch?: boolean;
    focusMode?: string[];
  };
  const zoomMin = caps.zoom?.min ?? 1;
  const zoomMax = caps.zoom?.max ?? 1;
  return {
    zoomMin,
    zoomMax,
    hasHardwareZoom: Boolean(caps.zoom && zoomMax > zoomMin),
    hasTorch: Boolean(caps.torch),
    hasFocusMode: Array.isArray(caps.focusMode) && caps.focusMode.length > 0,
  };
}

/**
 * Apply hardware camera zoom when supported; returns the residual digital zoom
 * factor that the rendering pipeline should apply via crop.
 */
export async function applyCameraZoom(
  stream: MediaStream | null,
  desiredZoom: number,
): Promise<number> {
  const track = stream?.getVideoTracks()[0];
  const caps = getCameraCapabilities(stream);
  if (!track || !caps.hasHardwareZoom) {
    return Math.max(1, desiredZoom);
  }
  const hwZoom = Math.min(caps.zoomMax, Math.max(caps.zoomMin, desiredZoom));
  try {
    await track.applyConstraints({
      advanced: [{ zoom: hwZoom } as MediaTrackConstraintSet],
    });
    return Math.max(1, desiredZoom / Math.max(1, hwZoom));
  } catch {
    return Math.max(1, desiredZoom);
  }
}

export async function applyCameraTorch(stream: MediaStream | null, enabled: boolean): Promise<boolean> {
  const track = stream?.getVideoTracks()[0];
  const caps = getCameraCapabilities(stream);
  if (!track || !caps.hasTorch) return false;
  try {
    await track.applyConstraints({
      advanced: [{ torch: enabled } as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}

export async function triggerTapFocus(stream: MediaStream | null): Promise<void> {
  const track = stream?.getVideoTracks()[0];
  const caps = getCameraCapabilities(stream);
  if (!track || !caps.hasFocusMode) return;
  try {
    await track.applyConstraints({
      advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
    });
  } catch {
    // Optional best-effort focus refresh
  }
}

export function stopStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}
