const MAX_DATA_URL_LENGTH = 1_800_000;

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Reads an uploaded image and returns a browser-storable data URL.
 * Raster images are resized so the saved value stays small enough for localStorage.
 */
export async function fileToImageDataUrl(file, { maxSize = 1600, quality = 0.85 } = {}) {
  if (!file?.type?.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, WebP, GIF or SVG).');
  }

  // SVG and GIF are kept as-is: resizing them through a canvas would lose quality/animation.
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    const dataUrl = await readAsDataUrl(file);
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error('That file is too large. Please upload an SVG/GIF under 1.3 MB.');
    }
    return dataUrl;
  }

  const source = await readAsDataUrl(file);
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that image.'));
    img.src = source;
  });

  const scale = Math.min(1, maxSize / image.naturalWidth, maxSize / image.naturalHeight);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, width, height);

  // WebP keeps transparency and compresses much better than PNG/JPEG.
  // Browsers without canvas WebP support return a PNG instead.
  const dataUrl = canvas.toDataURL('image/webp', quality);

  if (dataUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error('That image is too large after resizing. Try a smaller file or paste an image URL instead.');
  }
  return dataUrl;
}
