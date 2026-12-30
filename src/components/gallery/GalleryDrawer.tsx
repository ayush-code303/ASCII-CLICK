import { useAppStore } from '@/store/useAppStore';
import { IconClose } from '../ui/PixelIcons';

export function GalleryDrawer() {
  const open = useAppStore((s) => s.galleryOpen);
  const setOpen = useAppStore((s) => s.setGalleryOpen);
  const gallery = useAppStore((s) => s.gallery);
  const setReviewCapture = useAppStore((s) => s.setReviewCapture);
  const removeCapture = useAppStore((s) => s.removeCaptureFromGallery);
  const clearGallery = useAppStore((s) => s.clearGallery);
  const showToast = useAppStore((s) => s.showToast);

  if (!open) return null;

  return (
    <>
      <div className="drawer-backdrop" onClick={() => setOpen(false)} />
      <aside className="control-drawer" aria-label="Session captures gallery">
        <div className="control-drawer__head">
          <span className="control-drawer__title">
            CAPTURES [{gallery.length}]
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            {gallery.length > 0 && (
              <button
                type="button"
                className="px-btn px-btn--sm px-btn--danger"
                onClick={() => {
                  clearGallery();
                  showToast('GALLERY CLEARED');
                }}
              >
                CLEAR
              </button>
            )}
            <button
              type="button"
              className="px-btn px-btn--sm px-btn--icon"
              aria-label="Close gallery"
              onClick={() => setOpen(false)}
            >
              <IconClose size={12} />
            </button>
          </div>
        </div>

        <div className="control-drawer__body">
          {gallery.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 12px', color: 'var(--text-muted)' }}>
              <pre style={{ fontSize: 11, marginBottom: 10, color: 'var(--accent)' }}>
{`┌────────────┐
│  [ EMPTY ] │
└────────────┘`}
              </pre>
              <p className="pixel" style={{ fontSize: 9 }}>
                SNAP A FRAME OR RECORD CLIP
              </p>
            </div>
          ) : (
            <div className="gallery-grid">
              {gallery.map((item) => (
                <div key={item.id} className="gallery-tile">
                  <button
                    type="button"
                    style={{ width: '100%', height: '100%', display: 'block' }}
                    onClick={() => {
                      setOpen(false);
                      setReviewCapture(item);
                    }}
                    aria-label={`Inspect ${item.engine} capture`}
                  >
                    {item.kind === 'image' ? (
                      <img src={item.dataUrl} alt={item.filename} />
                    ) : (
                      <video src={item.dataUrl} muted playsInline />
                    )}
                    <span className="gallery-tile__tag">
                      <span>{item.engine.slice(0, 3).toUpperCase()}</span>
                      <span>{item.kind === 'video' ? 'VID' : 'IMG'}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.filename}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeCapture(item.id);
                    }}
                    style={{
                      position: 'absolute',
                      top: 3,
                      right: 3,
                      width: 20,
                      height: 20,
                      background: 'rgba(8,9,7,0.88)',
                      border: '1px solid var(--border-mid)',
                      color: 'var(--danger)',
                      fontSize: 10,
                      lineHeight: '18px',
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
