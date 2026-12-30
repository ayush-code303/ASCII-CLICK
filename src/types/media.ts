import type { EngineId, OutputCodec, RenderSettings } from './render';

export type MediaKind = 'image' | 'video';

export interface CaptureItem {
  id: string;
  kind: MediaKind;
  createdAt: number;
  engine: EngineId;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  dataUrl: string;
  /** Clean un-rendered source frame for clean re-editing in Studio. */
  rawDataUrl?: string;
  asciiText?: string;
  blob?: Blob;
  durationSec?: number;
  filename: string;
  settingsSnapshot: RenderSettings;
}

export interface StudioSource {
  id: string;
  kind: MediaKind;
  name: string;
  url: string;
  width: number;
  height: number;
  durationSec?: number;
  sizeBytes?: number;
  isDemo?: boolean;
}

export interface PhotoExportOptions {
  codec: OutputCodec;
  scale: number;
  quality: number;
}

export interface VideoExportOptions {
  format: 'webm' | 'mp4';
  resolution: 'source' | '720p' | '1080p';
  fps: 24 | 30;
  includeAudio: boolean;
}
