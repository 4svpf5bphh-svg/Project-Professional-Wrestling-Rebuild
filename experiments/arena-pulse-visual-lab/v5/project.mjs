// Invert the unit square -> Blender TL, TR, BR, BL homography once.
// Sample centres in the destination. Each texel is written once, regardless of DPR.
export function inverse([[x, y], [a, b], [c, d], [e, f]]) {
  const dx = x - a + c - e,
    dy = y - b + d - f,
    det = (a - c) * (f - d) - (e - c) * (b - d);
  const g = (dx * (f - d) - dy * (e - c)) / det,
    h = ((a - c) * dy - (b - d) * dx) / det;
  const u = a * (1 + g) - x,
    v = e * (1 + h) - x,
    s = b * (1 + g) - y,
    t = f * (1 + h) - y;
  return [
    t - y * h,
    x * h - v,
    v * y - x * t,
    y * g - s,
    u - x * g,
    x * s - u * y,
    s * h - t * g,
    v * g - u * h,
    u * t - s * v,
  ];
}
export function project(ctx, texture, quad, material) {
  const [a, b, c, d, e, f, g, h, i] = inverse(quad);
  const xs = quad.map((p) => p[0]),
    ys = quad.map((p) => p[1]);
  const left = Math.max(0, Math.floor(Math.min(...xs))),
    top = Math.max(0, Math.floor(Math.min(...ys)));
  const w = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs))) - left,
    H = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys))) - top;
  const pixels = ctx.getImageData(left, top, w, H),
    out = pixels.data;
  const { width, height } = texture,
    src = texture.getContext("2d").getImageData(0, 0, width, height).data;
  for (let row = 0; row < H; row++) {
    const y = top + row + 0.5;
    for (let col = 0; col < w; col++) {
      const x = left + col + 0.5,
        k = (row * w + col) * 4,
        z = g * x + h * y + i;
      const u = (x * a + b * y + c) / z,
        v = (x * d + e * y + f) / z;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      const tx = u * (width - 1),
        ty = v * (height - 1),
        X = tx | 0,
        Y = ty | 0,
        fx = tx - X,
        fy = ty - Y;
      const j = 4 * (X + width * Y),
        m = j + width * 4;
      // Modulate print with the lit skirt folds, preserve the mat's existing light.
      const gain =
        material === "cloth" ? Math.min(1.05, 0.76 + out[k + 1] * 0.008) : 1;
      for (let n = 0; n < 3; n++) {
        const ink =
          (src[j + n] * (1 - fx) + src[j + 4 + n] * fx) * (1 - fy) +
          (src[m + n] * (1 - fx) + src[m + 4 + n] * fx) * fy;
        out[k + n] =
          material === "canvas"
            ? out[k + n] * (0.54 + (0.46 * ink) / 255)
            : material === "cloth"
              ? ink * gain + out[k + n] * 0.44
              : ink * 0.91 + out[k + n] * 0.09;
      }
    }
  }
  ctx.putImageData(pixels, left, top);
  texture.width = 1;
}
