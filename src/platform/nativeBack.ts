import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

type BackHandler = () => boolean;

const handlers: BackHandler[] = [];
let initialized = false;

/**
 * Push a LIFO back-button handler. Return true if the handler consumed the event.
 */
export function registerBackHandler(handler: BackHandler): () => void {
  handlers.push(handler);
  return () => {
    const idx = handlers.indexOf(handler);
    if (idx >= 0) handlers.splice(idx, 1);
  };
}

export function initNativeBackButton(): void {
  if (initialized || !Capacitor.isNativePlatform()) return;
  initialized = true;

  void CapApp.addListener('backButton', ({ canGoBack }) => {
    for (let i = handlers.length - 1; i >= 0; i--) {
      if (handlers[i]()) return;
    }
    if (!canGoBack) {
      void CapApp.exitApp();
    } else {
      window.history.back();
    }
  });
}
