import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      } else {
        reject(new Error('Failed to encode file data'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('File read error'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Save a Blob either to the Android device storage via Capacitor Filesystem
 * or via standard browser download link on desktop/mobile web.
 */
export async function saveBlob(blob: Blob, filename: string): Promise<string> {
  if (isNativePlatform()) {
    const base64 = await blobToBase64(blob);
    const dir = blob.type.startsWith('video/')
      ? 'Movies/ASCII-CLICK'
      : blob.type.startsWith('image/')
        ? 'Pictures/ASCII-CLICK'
        : 'Documents/ASCII-CLICK';

    try {
      await Filesystem.writeFile({
        path: `${dir}/${filename}`,
        data: base64,
        directory: Directory.ExternalStorage,
        recursive: true,
      });
      return `${dir}/${filename}`;
    } catch {
      await Filesystem.writeFile({
        path: `ASCII-CLICK/${filename}`,
        data: base64,
        directory: Directory.Documents,
        recursive: true,
      });
      return `Documents/ASCII-CLICK/${filename}`;
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}

export async function saveTextFile(text: string, filename: string, mime = 'text/plain;charset=utf-8'): Promise<string> {
  const blob = new Blob([text], { type: mime });
  return saveBlob(blob, filename);
}

export async function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode canvas image'));
      },
      mimeType,
      quality,
    );
  });
}

export async function shareMedia(blob: Blob, filename: string, title = 'ASCII-CLICK Capture'): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.share) return false;
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && !navigator.canShare({ files: [file] })) {
    return false;
  }
  await navigator.share({ title, files: [file] });
  return true;
}
