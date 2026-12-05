export function renderBackgroundPattern(ctx, width, height, bg, originX = 0, originY = 0) {
  const { color, pattern = 'none', gap = 24 } = bg || {};

  ctx.save();
  ctx.fillStyle = color || '#ffffff';
  ctx.fillRect(originX, originY, width, height);

  if (pattern === 'none' || !pattern) {
    ctx.restore();
    return;
  }

  const isDarkBg = isColorDark(color || '#ffffff');
  const strokeStyle = isDarkBg ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)';

  ctx.strokeStyle = strokeStyle;
  ctx.fillStyle = strokeStyle;
  ctx.lineWidth = 1;

  const startX = Math.floor(originX / gap) * gap;
  const endX = originX + width;
  const startY = Math.floor(originY / gap) * gap;
  const endY = originY + height;

  if (pattern === 'lines') {
    ctx.beginPath();
    for (let y = startY; y <= endY; y += gap) {
      ctx.moveTo(originX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
  } else if (pattern === 'grid') {
    ctx.beginPath();
    for (let x = startX; x <= endX; x += gap) {
      ctx.moveTo(x, originY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += gap) {
      ctx.moveTo(originX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
  } else if (pattern === 'dots') {
    for (let x = startX; x <= endX; x += gap) {
      for (let y = startY; y <= endY; y += gap) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

export function isColorDark(hex) {
  if (!hex || !hex.startsWith('#')) return false;
  const c = hex.slice(1);
  const rgb = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16);
  const r = (rgb >> 16) & 0xff;
  const g = (rgb >> 8) & 0xff;
  const b = rgb & 0xff;
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness < 128;
}
