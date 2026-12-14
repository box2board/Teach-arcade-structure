// Active clocks count elapsed seconds. Only physical motion sheds long stalls.
export function frameDelta(previous, now) {
  const elapsed = previous === null ? 0 : Math.max(0, (now - previous) / 1000);
  const motion = Math.min(elapsed, 0.2);
  const steps = Math.max(1, Math.ceil(motion / 0.025));
  return { elapsed, motion, steps, step: motion / steps };
}

export function highlightTarget(ctx, target) {
  ctx.strokeStyle = '#ffdd8f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y + 8, 19, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
}
