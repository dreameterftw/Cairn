const SIDE = 512;
const LIKELY_BLURRED = 40;

/** Variance of the Laplacian over grey pixels. Low values mean few sharp edges. */
export function laplacianVariance(grey: Float32Array, width: number, height: number): number {
  let sum = 0;
  let squares = 0;
  let n = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const v = grey[i - 1] + grey[i + 1] + grey[i - width] + grey[i + width] - 4 * grey[i];
      sum += v;
      squares += v * v;
      n++;
    }
  }
  return n ? squares / n - (sum / n) ** 2 : 0;
}

/** Sharpness of an image or a live camera frame. */
export function sharpness(image: CanvasImageSource, width: number, height: number, side = SIDE): number | null {
  const scale = Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const grey = new Float32Array(canvas.width * canvas.height);
  for (let i = 0; i < grey.length; i++) grey[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  return laplacianVariance(grey, canvas.width, canvas.height);
}

export const isBlurred = (score: number | null) => score !== null && score < LIKELY_BLURRED;

/** Quick check on the phone before uploading. The server's result is the one that counts. */
export async function looksBlurred(file: Blob): Promise<boolean> {
  try {
    const image = await createImageBitmap(file);
    return isBlurred(sharpness(image, image.width, image.height));
  } catch {
    return false;
  }
}
