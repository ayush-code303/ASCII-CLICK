import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'currentColor',
  shapeRendering: 'crispEdges' as const,
  'aria-hidden': true,
});

export function IconSettings({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="2" y="3" width="12" height="2" />
      <rect x="5" y="2" width="2" height="4" />
      <rect x="2" y="7" width="12" height="2" />
      <rect x="10" y="6" width="2" height="4" />
      <rect x="2" y="11" width="12" height="2" />
      <rect x="4" y="10" width="2" height="4" />
    </svg>
  );
}

export function IconFlip({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="3" y="3" width="8" height="2" />
      <rect x="9" y="1" width="2" height="2" />
      <rect x="11" y="3" width="2" height="2" />
      <rect x="9" y="5" width="2" height="2" />
      <rect x="5" y="11" width="8" height="2" />
      <rect x="5" y="9" width="2" height="2" />
      <rect x="3" y="11" width="2" height="2" />
      <rect x="5" y="13" width="2" height="2" />
    </svg>
  );
}

export function IconStudio({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="2" y="2" width="5" height="5" />
      <rect x="9" y="2" width="5" height="5" />
      <rect x="2" y="9" width="5" height="5" />
      <rect x="10" y="10" width="3" height="3" />
    </svg>
  );
}

export function IconGallery({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="1" y="2" width="14" height="2" />
      <rect x="1" y="12" width="14" height="2" />
      <rect x="1" y="2" width="2" height="12" />
      <rect x="13" y="2" width="2" height="12" />
      <rect x="4" y="5" width="2" height="2" />
      <rect x="8" y="8" width="2" height="2" />
      <rect x="6" y="9" width="2" height="2" />
      <rect x="10" y="7" width="2" height="3" />
    </svg>
  );
}

export function IconCopy({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="2" y="2" width="8" height="2" />
      <rect x="2" y="2" width="2" height="8" />
      <rect x="6" y="6" width="8" height="2" />
      <rect x="6" y="12" width="8" height="2" />
      <rect x="6" y="6" width="2" height="8" />
      <rect x="12" y="6" width="2" height="8" />
    </svg>
  );
}

export function IconClose({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="2" y="2" width="2" height="2" />
      <rect x="4" y="4" width="2" height="2" />
      <rect x="6" y="6" width="4" height="4" />
      <rect x="10" y="4" width="2" height="2" />
      <rect x="12" y="2" width="2" height="2" />
      <rect x="4" y="10" width="2" height="2" />
      <rect x="2" y="12" width="2" height="2" />
      <rect x="10" y="10" width="2" height="2" />
      <rect x="12" y="12" width="2" height="2" />
    </svg>
  );
}

export function IconVideo({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="1" y="4" width="9" height="8" />
      <rect x="11" y="6" width="2" height="4" />
      <rect x="13" y="5" width="2" height="6" />
    </svg>
  );
}

export function IconDownload({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="7" y="2" width="2" height="7" />
      <rect x="5" y="7" width="6" height="2" />
      <rect x="6" y="9" width="4" height="2" />
      <rect x="2" y="12" width="12" height="2" />
    </svg>
  );
}

export function IconUndo({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="4" y="4" width="2" height="2" />
      <rect x="2" y="6" width="10" height="2" />
      <rect x="4" y="8" width="2" height="2" />
      <rect x="11" y="8" width="2" height="4" />
      <rect x="7" y="11" width="6" height="2" />
    </svg>
  );
}

export function IconRedo({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="10" y="4" width="2" height="2" />
      <rect x="4" y="6" width="10" height="2" />
      <rect x="10" y="8" width="2" height="2" />
      <rect x="3" y="8" width="2" height="4" />
      <rect x="3" y="11" width="6" height="2" />
    </svg>
  );
}

export function IconPlay({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="4" y="2" width="2" height="12" />
      <rect x="6" y="4" width="2" height="8" />
      <rect x="8" y="5" width="2" height="6" />
      <rect x="10" y="6" width="2" height="4" />
      <rect x="12" y="7" width="1" height="2" />
    </svg>
  );
}

export function IconPause({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="4" y="3" width="3" height="10" />
      <rect x="9" y="3" width="3" height="10" />
    </svg>
  );
}

export function IconFreeze({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="7" y="1" width="2" height="14" />
      <rect x="1" y="7" width="14" height="2" />
      <rect x="3" y="3" width="2" height="2" />
      <rect x="11" y="3" width="2" height="2" />
      <rect x="3" y="11" width="2" height="2" />
      <rect x="11" y="11" width="2" height="2" />
    </svg>
  );
}

export function IconTorch({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="8" y="1" width="4" height="2" />
      <rect x="6" y="3" width="4" height="3" />
      <rect x="4" y="6" width="8" height="2" />
      <rect x="6" y="8" width="4" height="3" />
      <rect x="4" y="11" width="4" height="4" />
    </svg>
  );
}

export function IconZoomIn({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="7" y="3" width="2" height="10" />
      <rect x="3" y="7" width="10" height="2" />
    </svg>
  );
}

export function IconZoomOut({ size = 14, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="3" y="7" width="10" height="2" />
    </svg>
  );
}
