/**
 * Apple Liquid Glass Edge Refraction Map Generator
 * - Builds a delicate rounded-rect SDF quartic bezel map so the perimeter refracts softly
 *   while the interior stays completely flat (rgb 128,128,128) and crisp.
 */
(function initLiquidGlassEdge() {
  "use strict";

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function roundedRectSDF(px, py, halfW, halfH, radius) {
    const qx = Math.abs(px) - (halfW - radius);
    const qy = Math.abs(py) - (halfH - radius);
    const outX = Math.max(qx, 0);
    const outY = Math.max(qy, 0);
    return Math.hypot(outX, outY) + Math.min(Math.max(qx, qy), 0) - radius;
  }

  function generateEdgeRefractionMap(width, height, radius, bezelRatio) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;

    const halfW = width / 2;
    const halfH = height / 2;
    const bezelWidth = Math.min(width, height) * bezelRatio;
    const eps = 1.0;

    for (let y = 0; y < height; y++) {
      const py = y + 0.5 - halfH;
      for (let x = 0; x < width; x++) {
        const px = x + 0.5 - halfW;
        const d = roundedRectSDF(px, py, halfW, halfH, radius);
        const idx = (y * width + x) * 4;

        if (d < -bezelWidth || d > 0) {
          data[idx] = 128;
          data[idx + 1] = 128;
          data[idx + 2] = 128;
          data[idx + 3] = 255;
          continue;
        }

        const t = clamp(-d / bezelWidth, 0.02, 1);
        const oneMinusT = 1 - t;
        const quarticCore = Math.max(1 - Math.pow(oneMinusT, 4), 1e-4);
        const slope = Math.pow(oneMinusT, 3) * Math.pow(quarticCore, -0.75);
        const strength = clamp(slope / 3.4, 0, 1);

        const dx =
          roundedRectSDF(px + eps, py, halfW, halfH, radius) -
          roundedRectSDF(px - eps, py, halfW, halfH, radius);
        const dy =
          roundedRectSDF(px, py + eps, halfW, halfH, radius) -
          roundedRectSDF(px, py - eps, halfW, halfH, radius);
        const len = Math.hypot(dx, dy) || 1;

        data[idx] = Math.round(128 + (dx / len) * strength * 127);
        data[idx + 1] = Math.round(128 + (dy / len) * strength * 127);
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL("image/png");
  }

  document.addEventListener("DOMContentLoaded", () => {
    const edgeMap = document.getElementById("liquid-edge-map");
    if (edgeMap) {
      edgeMap.setAttribute("href", generateEdgeRefractionMap(280, 280, 28, 0.11));
    }
  });
})();
