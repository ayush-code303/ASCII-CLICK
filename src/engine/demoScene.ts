/**
 * Procedural high-contrast animated retro studio test scene.
 * Used when no physical camera is attached (e.g., desktop headless preview,
 * denied permission, or user clicks DEMO), providing rich depth gradients,
 * silhouettes, crisp diagonal edges, and smooth lighting for all 7 engines.
 */
export function drawDemoScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
): void {
  // Deep calibrated background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0c1012');
  bg.addColorStop(0.5, '#192126');
  bg.addColorStop(1, '#07090a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Perspective horizon grid for clean edge-detection contrast
  const horizonY = height * 0.68;
  ctx.strokeStyle = 'rgba(130, 175, 195, 0.35)';
  ctx.lineWidth = Math.max(1, width * 0.0022);
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(width * 0.5 + i * width * 0.03, horizonY);
    ctx.lineTo(width * 0.5 + i * width * 0.24, height);
    ctx.stroke();
  }
  const scroll = (timeSec * 0.38) % 1;
  for (let i = 0; i < 8; i++) {
    const t = (i + scroll) / 8;
    const py = horizonY + Math.pow(t, 1.9) * (height - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);
    ctx.stroke();
  }

  // Sweeping key light position
  const cx = width * 0.5;
  const cy = height * 0.43;
  const radius = Math.min(width, height) * 0.27;
  const lx = Math.cos(timeSec * 0.9) * 0.55;
  const ly = Math.sin(timeSec * 0.65) * 0.38 - 0.25;

  // Ambient aura halo
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, radius * 1.9);
  halo.addColorStop(0, 'rgba(220, 250, 235, 0.42)');
  halo.addColorStop(0.5, 'rgba(90, 180, 155, 0.14)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Shaded primary sphere (great for ASCII ramps, Halftone & Dither!)
  const sg = ctx.createRadialGradient(
    cx + radius * lx,
    cy + radius * ly,
    radius * 0.06,
    cx,
    cy,
    radius,
  );
  sg.addColorStop(0, '#ffffff');
  sg.addColorStop(0.28, '#d4fbe8');
  sg.addColorStop(0.55, '#59c9a5');
  sg.addColorStop(0.82, '#1f4d5e');
  sg.addColorStop(1, '#080e12');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Tilted orbital ring behind/front
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32 + Math.sin(timeSec * 0.5) * 0.08);
  ctx.strokeStyle = 'rgba(255, 196, 92, 0.92)';
  ctx.lineWidth = Math.max(3, radius * 0.075);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.48, radius * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Bright orbiting moon dot
  const mx = Math.cos(timeSec * 1.4) * radius * 1.48;
  const my = Math.sin(timeSec * 1.4) * radius * 0.34;
  ctx.fillStyle = '#fff5d6';
  ctx.beginPath();
  ctx.arc(mx, my, radius * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rotating wireframe meridian lines on sphere for Sobel edge clarity
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = Math.max(1.2, radius * 0.015);
  for (let i = 0; i < 6; i++) {
    const phase = (timeSec * 0.5 + i * (Math.PI / 6)) % Math.PI;
    const rx = Math.abs(Math.cos(phase)) * radius;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), radius, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = -2; i <= 2; i++) {
    const yOff = i * radius * 0.34;
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy + yOff);
    ctx.lineTo(cx + radius, cy + yOff);
    ctx.stroke();
  }
  ctx.restore();

  // High-contrast geometric calibration pillars
  const pillarW = width * 0.065;
  const pillarH = height * 0.38;
  const leftGrad = ctx.createLinearGradient(0, cy - pillarH * 0.5, 0, cy + pillarH * 0.5);
  leftGrad.addColorStop(0, '#ff8f4a');
  leftGrad.addColorStop(1, '#2a1814');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(width * 0.1, cy - pillarH * 0.35, pillarW, pillarH);

  const rightGrad = ctx.createLinearGradient(0, cy - pillarH * 0.5, 0, cy + pillarH * 0.5);
  rightGrad.addColorStop(0, '#62ecff');
  rightGrad.addColorStop(1, '#0d2633');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(width * 0.835, cy - pillarH * 0.35, pillarW, pillarH);

  // Clean horizontal calibration bar at bottom
  const barY = height * 0.86;
  const barW = width * 0.54;
  const barX = (width - barW) * 0.5;
  const steps = 10;
  for (let i = 0; i < steps; i++) {
    const g = Math.round((i / (steps - 1)) * 255);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(barX + (barW / steps) * i, barY, barW / steps + 1, height * 0.036);
  }
}
