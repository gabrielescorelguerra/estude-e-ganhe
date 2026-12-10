const KEY = 'estude-e-ganhe/zen-bg';

export const loadBg = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const clearBg = () => { try { localStorage.removeItem(KEY); } catch { /* sem armazenamento */ } };

/** reduz a imagem (lado maior 1920 px, JPEG) para caber no armazenamento do aparelho */
export async function fileToBg(file: File): Promise<string | null> {
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 1920 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    for (const q of [0.82, 0.65, 0.5]) {
      const data = c.toDataURL('image/jpeg', q);
      try { localStorage.setItem(KEY, data); return data; } catch { /* tenta com mais compressão */ }
    }
    return null;
  } catch { return null; }
}
