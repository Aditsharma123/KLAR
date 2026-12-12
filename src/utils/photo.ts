export interface CompressedPhoto {
  dataUrl: string;
  kb: number;
}

export function compressImageSource(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  maxDim = 480,
  quality = 0.78
): CompressedPhoto {
  const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
  const targetW = Math.max(1, Math.round(sourceWidth * scale));
  const targetH = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable.");
  }
  ctx.drawImage(source, 0, 0, targetW, targetH);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const approxBytes = Math.round((dataUrl.length * 3) / 4);
  const kb = Math.max(1, Math.round(approxBytes / 1024));
  return { dataUrl, kb };
}

export function compressImageFile(
  file: File,
  maxDim = 480,
  quality = 0.78
): Promise<CompressedPhoto> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        try {
          resolve(
            compressImageSource(img, img.naturalWidth, img.naturalHeight, maxDim, quality)
          );
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}
