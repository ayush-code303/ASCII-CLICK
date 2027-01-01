import { CHARSETS, ENGINE_META, PALETTES, STUDIO_PRESETS } from '@/constants';
import { computeCaptureDimensions } from '@/engine/pipeline';
import { useAppStore } from '@/store/useAppStore';
import type {
  AspectMode,
  ControlTab,
  DitherAlgorithm,
  EffectsSettings,
  GridOverlay,
  HalftoneShape,
  OutputCodec,
  RenderSettings,
} from '@/types';
import { IconClose } from '../ui/PixelIcons';
import { PixelSlider, PixelToggle } from '../ui/Primitives';

interface ControlsContentProps {
  activeTab: ControlTab;
  setActiveTab: (tab: ControlTab) => void;
  onBeforeChange?: () => void;
  showPresets?: boolean;
  settingsOverride?: RenderSettings;
  onUpdateOverride?: (patch: Partial<RenderSettings>) => void;
  onEffectOverride?: <K extends keyof EffectsSettings>(
    key: K,
    patch: Partial<EffectsSettings[K]>,
  ) => void;
  onResetOverride?: () => void;
}

const FX_LABELS: ReadonlyArray<{ key: keyof EffectsSettings; label: string }> = [
  { key: 'glow', label: 'PHOSPHOR GLOW' },
  { key: 'bloom', label: 'BLOOM' },
  { key: 'halation', label: 'HALATION' },
  { key: 'chromatic', label: 'RGB CHROMATIC' },
  { key: 'scanlines', label: 'SCANLINES' },
  { key: 'vignette', label: 'VIGNETTE' },
  { key: 'grain', label: 'FILM GRAIN' },
  { key: 'crtFrame', label: 'CRT BEZEL' },
];

export function ControlsContent({
  activeTab,
  setActiveTab,
  onBeforeChange,
  showPresets = true,
  settingsOverride,
  onUpdateOverride,
  onEffectOverride,
  onResetOverride,
}: ControlsContentProps) {
  const storeSettings = useAppStore((s) => s.settings);
  const storeUpdateSettings = useAppStore((s) => s.updateSettings);
  const storeUpdateEffect = useAppStore((s) => s.updateEffect);
  const storeResetSettings = useAppStore((s) => s.resetSettings);
  const showToast = useAppStore((s) => s.showToast);

  const settings = settingsOverride ?? storeSettings;
  const updateSettings = onUpdateOverride ?? storeUpdateSettings;
  const updateEffect = onEffectOverride ?? storeUpdateEffect;
  const resetSettings = onResetOverride ?? storeResetSettings;

  const patch = (next: Partial<RenderSettings>, toast?: string) => {
    onBeforeChange?.();
    updateSettings(next);
    if (toast) showToast(toast);
  };

  const swapColors = () => {
    patch({
      foreground: settings.background,
      background: settings.foreground,
      paletteId: 'custom',
    }, 'FG/BG SWAPPED');
  };

  const randomizePalette = () => {
    const hue = Math.floor(Math.random() * 360);
    const hslToHex = (h: number, s: number, l: number) => {
      const a = s * Math.min(l, 1 - l);
      const f = (n: number) => {
        const k = (n + h / 30) % 12;
        const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
        return Math.round(255 * color).toString(16).padStart(2, '0');
      };
      return `#${f(0)}${f(8)}${f(4)}`;
    };
    patch({
      foreground: hslToHex(hue, 0.9, 0.68),
      background: hslToHex((hue + 20) % 360, 0.35, 0.05),
      paletteId: 'custom',
      colorMode: false,
    }, 'RANDOM PHOSPHOR');
  };

  return (
    <>
      <div className="control-drawer__tabs" role="tablist" aria-label="Control categories">
        {(['engine', 'tone', 'fx', 'output'] as ControlTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={`drawer-tab ${activeTab === tab ? 'drawer-tab--active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="control-drawer__body">
        {activeTab === 'engine' && (
          <>
            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>RENDER ENGINE</span>
                <span className="ctrl-label__val">{settings.engine.toUpperCase()}</span>
              </div>
              <div className="chip-grid">
                {ENGINE_META.map((eng, idx) => (
                  <button
                    key={eng.id}
                    type="button"
                    style={
                      ENGINE_META.length % 2 === 1 && idx === ENGINE_META.length - 1
                        ? { gridColumn: '1 / -1' }
                        : undefined
                    }
                    className={`px-btn px-btn--sm ${settings.engine === eng.id ? 'px-btn--accent' : ''}`}
                    onClick={() => patch({ engine: eng.id }, `ENGINE :: ${eng.label}`)}
                  >
                    {eng.key}. {eng.label}
                  </button>
                ))}
              </div>
            </div>

            {settings.engine === 'ascii' && (
              <>
                <div className="ctrl-section">
                  <div className="ctrl-label">
                    <span>CHARSET ({CHARSETS.length + 1})</span>
                    <span className="ctrl-label__val">{settings.charsetId.toUpperCase()}</span>
                  </div>
                  <div className="chip-grid chip-grid--3">
                    {CHARSETS.map((cs) => (
                      <button
                        key={cs.id}
                        type="button"
                        className={`px-btn px-btn--sm ${settings.charsetId === cs.id ? 'px-btn--active' : ''}`}
                        onClick={() => patch({ charsetId: cs.id })}
                        title={cs.ramp}
                      >
                        {cs.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`px-btn px-btn--sm ${settings.charsetId === 'custom' ? 'px-btn--active' : ''}`}
                      onClick={() => patch({ charsetId: 'custom' })}
                    >
                      CUSTOM
                    </button>
                  </div>
                  {settings.charsetId === 'custom' && (
                    <input
                      type="text"
                      className="px-input"
                      aria-label="Custom ASCII character ramp"
                      placeholder=" .:-=+*#%@"
                      value={settings.customCharset}
                      onChange={(e) => patch({ customCharset: e.target.value })}
                    />
                  )}
                </div>

                <div className="ctrl-section">
                  <PixelToggle
                    label="SOBEL EDGE CONTOURS"
                    checked={settings.sobelEdges}
                    onChange={(sobelEdges) => patch({ sobelEdges })}
                  />
                  {settings.sobelEdges && (
                    <PixelSlider
                      id="sobel-thresh"
                      label="EDGE THRESHOLD"
                      min={18}
                      max={180}
                      value={settings.sobelThreshold}
                      onGestureStart={onBeforeChange}
                      onChange={(sobelThreshold) => updateSettings({ sobelThreshold })}
                    />
                  )}
                </div>
              </>
            )}

            {settings.engine === 'braille' && (
              <div className="ctrl-section">
                <PixelSlider
                  id="braille-thresh"
                  label="DOT THRESHOLD"
                  min={20}
                  max={235}
                  value={settings.brailleThreshold}
                  onGestureStart={onBeforeChange}
                  onChange={(brailleThreshold) => updateSettings({ brailleThreshold })}
                />
              </div>
            )}

            {settings.engine === 'dither' && (
              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>ALGORITHM</span>
                </div>
                <div className="chip-grid">
                  {(
                    [
                      ['bayer4', 'BAYER 4×4'],
                      ['bayer8', 'BAYER 8×8'],
                      ['floyd-steinberg', 'FLOYD-ST.'],
                      ['atkinson', 'ATKINSON'],
                    ] as Array<[DitherAlgorithm, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`px-btn px-btn--sm ${settings.ditherAlgorithm === id ? 'px-btn--active' : ''}`}
                      onClick={() => patch({ ditherAlgorithm: id })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <PixelSlider
                  id="dither-levels"
                  label="TONE LEVELS"
                  min={2}
                  max={8}
                  value={settings.ditherLevels}
                  onGestureStart={onBeforeChange}
                  onChange={(ditherLevels) => updateSettings({ ditherLevels })}
                />
              </div>
            )}

            {settings.engine === 'halftone' && (
              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>DOT SHAPE</span>
                </div>
                <div className="chip-grid chip-grid--3">
                  {(['circle', 'square', 'diamond'] as HalftoneShape[]).map((shape) => (
                    <button
                      key={shape}
                      type="button"
                      className={`px-btn px-btn--sm ${settings.halftoneShape === shape ? 'px-btn--active' : ''}`}
                      onClick={() => patch({ halftoneShape: shape })}
                    >
                      {shape.toUpperCase()}
                    </button>
                  ))}
                </div>
                <PixelSlider
                  id="halftone-angle"
                  label="SCREEN ANGLE"
                  min={0}
                  max={90}
                  step={5}
                  value={settings.halftoneAngle}
                  displayValue={`${settings.halftoneAngle}°`}
                  onGestureStart={onBeforeChange}
                  onChange={(halftoneAngle) => updateSettings({ halftoneAngle })}
                />
              </div>
            )}

            {settings.engine === 'voxel' && (
              <div className="ctrl-section">
                <PixelToggle
                  label="3D EXTRUDED BLOCKS"
                  checked={settings.voxel3D}
                  onChange={(voxel3D) => patch({ voxel3D })}
                />
              </div>
            )}

            {settings.engine === 'lines' && (
              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>ORIENTATION</span>
                </div>
                <div className="chip-grid">
                  <button
                    type="button"
                    className={`px-btn px-btn--sm ${settings.lineOrientation === 'horizontal' ? 'px-btn--active' : ''}`}
                    onClick={() => patch({ lineOrientation: 'horizontal' })}
                  >
                    HORIZONTAL
                  </button>
                  <button
                    type="button"
                    className={`px-btn px-btn--sm ${settings.lineOrientation === 'vertical' ? 'px-btn--active' : ''}`}
                    onClick={() => patch({ lineOrientation: 'vertical' })}
                  >
                    VERTICAL
                  </button>
                </div>
              </div>
            )}

            {settings.engine === 'matrix' && (
              <div className="ctrl-section">
                <PixelSlider
                  id="matrix-density"
                  label="RAIN DENSITY"
                  min={20}
                  max={100}
                  value={settings.matrixDensity}
                  displayValue={`${settings.matrixDensity}%`}
                  onGestureStart={onBeforeChange}
                  onChange={(matrixDensity) => updateSettings({ matrixDensity })}
                />
              </div>
            )}

            {settings.engine === 'thermal' && (
              <div className="ctrl-section">
                <PixelToggle
                  label="HOTSPOT RETICLE & °C BAR"
                  checked={settings.thermalHud}
                  onChange={(thermalHud) => patch({ thermalHud })}
                />
              </div>
            )}

            {settings.engine === 'stipple' && (
              <div className="ctrl-section">
                <PixelSlider
                  id="stipple-density"
                  label="INK DOT DENSITY"
                  min={25}
                  max={100}
                  value={settings.stippleDensity}
                  displayValue={`${settings.stippleDensity}%`}
                  onGestureStart={onBeforeChange}
                  onChange={(stippleDensity) => updateSettings({ stippleDensity })}
                />
              </div>
            )}

            {showPresets && (
              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>QUICK PRESETS</span>
                  <span className="ctrl-label__val">{STUDIO_PRESETS.length}</span>
                </div>
                <div className="chip-grid">
                  {STUDIO_PRESETS.slice(0, 6).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="preset-card"
                      onClick={() => patch(preset.patch, `PRESET :: ${preset.name.toUpperCase()}`)}
                    >
                      <span className="preset-card__cat">{preset.category}</span>
                      <span className="preset-card__name">{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'tone' && (
          <>
            <div className="ctrl-section">
              <PixelSlider
                id="cell-size"
                label="CELL SIZE"
                min={4}
                max={26}
                value={settings.cellSize}
                displayValue={`${settings.cellSize}px`}
                onGestureStart={onBeforeChange}
                onChange={(cellSize) => updateSettings({ cellSize })}
              />
              <PixelSlider
                id="contrast"
                label="CONTRAST"
                min={0.5}
                max={3.0}
                step={0.05}
                value={settings.contrast}
                displayValue={`${settings.contrast.toFixed(2)}×`}
                onGestureStart={onBeforeChange}
                onChange={(contrast) => updateSettings({ contrast })}
              />
              <PixelSlider
                id="brightness"
                label="BRIGHTNESS"
                min={-100}
                max={100}
                value={settings.brightness}
                displayValue={`${settings.brightness >= 0 ? '+' : ''}${settings.brightness}`}
                onGestureStart={onBeforeChange}
                onChange={(brightness) => updateSettings({ brightness })}
              />
              <PixelSlider
                id="gamma"
                label="GAMMA"
                min={0.5}
                max={2.2}
                step={0.05}
                value={settings.gamma}
                displayValue={settings.gamma.toFixed(2)}
                onGestureStart={onBeforeChange}
                onChange={(gamma) => updateSettings({ gamma })}
              />
            </div>

            <div className="ctrl-section">
              <PixelToggle
                label="SOURCE COLOR MODE"
                checked={settings.colorMode}
                onChange={(colorMode) => patch({ colorMode })}
              />
              <PixelToggle
                label="INVERT LUMINANCE"
                checked={settings.invert}
                onChange={(invert) => patch({ invert })}
              />
            </div>

            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>PHOSPHOR PALETTES</span>
              </div>
              <div className="palette-grid">
                {PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    className={`palette-swatch ${settings.paletteId === pal.id ? 'palette-swatch--active' : ''}`}
                    onClick={() =>
                      patch(
                        {
                          paletteId: pal.id,
                          foreground: pal.fg,
                          background: pal.bg,
                        },
                        `PALETTE :: ${pal.label}`,
                      )
                    }
                    title={pal.label}
                  >
                    <span className="palette-swatch__preview">
                      <span style={{ background: pal.bg }} />
                      <span style={{ background: pal.fg }} />
                    </span>
                    <span>{pal.code}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="ctrl-section">
              <div className="color-row">
                <div>
                  <div className="ctrl-label" style={{ marginBottom: 4 }}>
                    <span>FG</span>
                  </div>
                  <div className="color-picker-box">
                    <input
                      type="color"
                      aria-label="Foreground color"
                      value={settings.foreground}
                      onChange={(e) =>
                        patch({ foreground: e.target.value, paletteId: 'custom' })
                      }
                    />
                    <input
                      type="text"
                      aria-label="Foreground hex"
                      value={settings.foreground}
                      onChange={(e) =>
                        updateSettings({ foreground: e.target.value, paletteId: 'custom' })
                      }
                    />
                  </div>
                </div>

                <div>
                  <div className="ctrl-label" style={{ marginBottom: 4 }}>
                    <span>BG</span>
                  </div>
                  <div className="color-picker-box">
                    <input
                      type="color"
                      aria-label="Background color"
                      value={settings.background}
                      onChange={(e) =>
                        patch({ background: e.target.value, paletteId: 'custom' })
                      }
                    />
                    <input
                      type="text"
                      aria-label="Background hex"
                      value={settings.background}
                      onChange={(e) =>
                        updateSettings({ background: e.target.value, paletteId: 'custom' })
                      }
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className="px-btn px-btn--sm"
                  style={{ height: 32 }}
                  onClick={swapColors}
                  title="Swap foreground and background"
                >
                  ⇄
                </button>
              </div>
              <button type="button" className="px-btn px-btn--sm" onClick={randomizePalette}>
                RANDOM PHOSPHOR
              </button>
            </div>
          </>
        )}

        {activeTab === 'fx' && (
          <div className="ctrl-section">
            {FX_LABELS.map(({ key, label }) => {
              const fx = settings.effects[key];
              return (
                <div key={key} className={`fx-item ${fx.enabled ? 'fx-item--on' : ''}`}>
                  <div className="fx-item__head">
                    <span className="px-toggle__label">{label}</span>
                    <button
                      type="button"
                      className={`px-btn px-btn--sm ${fx.enabled ? 'px-btn--accent' : ''}`}
                      onClick={() => {
                        onBeforeChange?.();
                        updateEffect(key, { enabled: !fx.enabled });
                      }}
                    >
                      {fx.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  {fx.enabled && (
                    <PixelSlider
                      id={`fx-${key}`}
                      label="INTENSITY"
                      min={0}
                      max={100}
                      value={fx.amount}
                      displayValue={`${fx.amount}%`}
                      onGestureStart={onBeforeChange}
                      onChange={(amount) => updateEffect(key, { amount })}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'output' && (
          <>
            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>RENDER QUALITY</span>
              </div>
              <div className="chip-grid chip-grid--3">
                {(['fast', 'balanced', 'hd'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    className={`px-btn px-btn--sm ${settings.renderQuality === q ? 'px-btn--active' : ''}`}
                    onClick={() => patch({ renderQuality: q }, `QUALITY :: ${q.toUpperCase()}`)}
                  >
                    {q === 'balanced' ? 'AUTO' : q.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>ASPECT CROP</span>
              </div>
              <div className="chip-grid chip-grid--4">
                {(['full', '1:1', '4:3', '16:9'] as AspectMode[]).map((asp) => (
                  <button
                    key={asp}
                    type="button"
                    className={`px-btn px-btn--sm ${settings.aspect === asp ? 'px-btn--active' : ''}`}
                    onClick={() => patch({ aspect: asp })}
                  >
                    {asp.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>MAX ZOOM RANGE</span>
              </div>
              <div className="chip-grid chip-grid--3">
                {([3, 5, 8] as const).map((mz) => (
                  <button
                    key={mz}
                    type="button"
                    className={`px-btn px-btn--sm ${settings.maxZoom === mz ? 'px-btn--active' : ''}`}
                    onClick={() =>
                      patch({
                        maxZoom: mz,
                        cameraZoom: Math.min(mz, settings.cameraZoom),
                      }, `MAX ZOOM :: ${mz}×`)
                    }
                  >
                    {mz}×
                  </button>
                ))}
              </div>
              <PixelSlider
                id="camera-zoom"
                label="CAMERA ZOOM"
                min={1}
                max={settings.maxZoom}
                step={0.1}
                value={Math.min(settings.maxZoom, settings.cameraZoom)}
                displayValue={`${Math.min(settings.maxZoom, settings.cameraZoom).toFixed(1)}×`}
                onGestureStart={onBeforeChange}
                onChange={(cameraZoom) => updateSettings({ cameraZoom })}
              />
            </div>

            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>CAPTURE FORMAT</span>
              </div>
              <div className="chip-grid chip-grid--3">
                {(['png', 'jpeg', 'webp'] as OutputCodec[]).map((codec) => (
                  <button
                    key={codec}
                    type="button"
                    className={`px-btn px-btn--sm ${settings.codec === codec ? 'px-btn--active' : ''}`}
                    onClick={() => patch({ codec })}
                  >
                    {codec.toUpperCase()}
                  </button>
                ))}
              </div>
              {(() => {
                const stats = useAppStore.getState().stats;
                const dims = computeCaptureDimensions(
                  stats.width || 1080,
                  stats.height || 1440,
                  settings.captureScale,
                );
                return (
                  <>
                    <PixelSlider
                      id="capture-scale"
                      label="CAPTURE SCALE"
                      min={1}
                      max={4}
                      step={0.5}
                      value={Math.min(4, settings.captureScale)}
                      displayValue={`${dims.effectiveScale.toFixed(1)}× · ${dims.width}×${dims.height}`}
                      onGestureStart={onBeforeChange}
                      onChange={(captureScale) => updateSettings({ captureScale })}
                    />
                    {dims.capped && (
                      <p style={{ fontSize: 10, color: 'var(--warn)' }}>
                        Capped safely at 4096 px max edge for device memory.
                      </p>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>VIEWFINDER GRID</span>
              </div>
              <div className="chip-grid chip-grid--3">
                {(['none', 'thirds', 'crosshair'] as GridOverlay[]).map((grid) => (
                  <button
                    key={grid}
                    type="button"
                    className={`px-btn px-btn--sm ${settings.gridOverlay === grid ? 'px-btn--active' : ''}`}
                    onClick={() => patch({ gridOverlay: grid })}
                  >
                    {grid.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="ctrl-section">
              <PixelToggle
                label="RETRO DATE STAMP"
                checked={settings.dateStamp}
                onChange={(dateStamp) => patch({ dateStamp })}
              />
              <PixelToggle
                label="MIRROR FRONT CAM"
                checked={settings.mirror}
                onChange={(mirror) => patch({ mirror })}
              />
              <PixelToggle
                label="AUTO-SAVE ON SNAP"
                checked={settings.autoSave}
                onChange={(autoSave) => patch({ autoSave })}
              />
              <PixelToggle
                label="HAPTIC FEEDBACK"
                checked={settings.haptics}
                onChange={(haptics) => patch({ haptics })}
              />
              <PixelToggle
                label="SHUTTER FLASH"
                checked={settings.screenFlash}
                onChange={(screenFlash) => patch({ screenFlash })}
              />
            </div>

            <button
              type="button"
              className="px-btn px-btn--danger px-btn--block"
              onClick={resetSettings}
            >
              RESET ALL DEFAULTS
            </button>
          </>
        )}
      </div>
    </>
  );
}

export function ControlDrawer() {
  const drawerOpen = useAppStore((s) => s.drawerOpen);
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  if (!drawerOpen) return null;

  return (
    <>
      <div
        className="drawer-backdrop drawer-backdrop--desktop-pass"
        onClick={() => setDrawerOpen(false)}
      />
      <aside className="control-drawer" aria-label="Camera controls">
        <div className="control-drawer__head">
          <span className="control-drawer__title">SYS.CTRL</span>
          <button
            type="button"
            className="px-btn px-btn--sm px-btn--icon"
            aria-label="Close controls"
            onClick={() => setDrawerOpen(false)}
          >
            <IconClose size={12} />
          </button>
        </div>
        <ControlsContent activeTab={activeTab} setActiveTab={setActiveTab} />
      </aside>
    </>
  );
}
