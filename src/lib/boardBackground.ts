import React from 'react';

export function isImageBackground(bg?: string): boolean {
  if (!bg) return false;
  const trimmed = bg.trim();
  return (
    trimmed.startsWith('url(') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/')
  );
}

export function getBoardBackgroundStyle(bg?: string): React.CSSProperties {
  const value = bg?.trim();
  if (!value) {
    return { background: 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)' };
  }

  if (isImageBackground(value)) {
    const cssUrl = value.startsWith('url(') ? value : `url("${value}")`;
    return {
      backgroundImage: cssUrl,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    };
  }

  return { background: value };
}

/**
 * Compresses an image file selected from the user's device into a lightweight JPEG data URL
 * wrapped in CSS `url("...")` so it fits reliably in localStorage and cloud persistence.
 */
export function compressDeviceImageToCssUrl(
  file: File,
  maxWidth = 1440,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selecciona un archivo de imagen válido (JPG, PNG, WebP).'));
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('La imagen supera los 15 MB. Elige una imagen más ligera.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== 'string') {
        reject(new Error('Formato de imagen no compatible.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('No se pudo procesar la imagen seleccionada.'));
      img.onload = () => {
        try {
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const targetWidth = Math.max(1, Math.round(img.width * scale));
          const targetHeight = Math.max(1, Math.round(img.height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(`url("${dataUrl}")`);
            return;
          }

          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(`url("${compressed}")`);
        } catch {
          resolve(`url("${dataUrl}")`);
        }
      };
      img.src = dataUrl;
    };

    reader.readAsDataURL(file);
  });
}
