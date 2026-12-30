export type FacingMode = 'user' | 'environment';

export interface CameraErrorInfo {
  code: 'unsupported' | 'denied' | 'missing' | 'busy' | 'unknown';
  message: string;
}

export function classifyCameraError(err: unknown): CameraErrorInfo {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return { code: 'denied', message: 'CAMERA PERMISSION DENIED — DEMO FEED ACTIVE' };
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return { code: 'missing', message: 'NO CAMERA DETECTED — DEMO FEED ACTIVE' };
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return { code: 'busy', message: 'CAMERA BUSY — DEMO FEED ACTIVE' };
  }
  return { code: 'unknown', message: 'CAMERA UNAVAILABLE — DEMO FEED ACTIVE' };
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

export function stopStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}
