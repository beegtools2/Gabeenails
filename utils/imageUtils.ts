import heic2any from 'heic2any';

/** Inline SVG placeholder (no network, no broken icon) for missing product images. */
export const IMAGE_FALLBACK_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FBF6EF"/>
      <stop offset="100%" stop-color="#EFE3D2"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#g)"/>
  <circle cx="400" cy="360" r="74" fill="none" stroke="#C8A96A" stroke-width="3" opacity="0.9"/>
  <path d="M400 318c-18 0-32 12-36 30-8 2-14 8-16 16-4 14 4 28 18 32l10 3h48l10-3c14-4 22-18 18-32-2-8-8-14-16-16-4-18-18-30-36-30z" fill="none" stroke="#C8A96A" stroke-width="3" stroke-linejoin="round"/>
  <path d="M382 350h36M400 332v36" stroke="#C8A96A" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
  <text x="400" y="500" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="28" fill="#8C6B3F" letter-spacing="4">GABEE NAILS</text>
  <text x="400" y="534" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#A88A63" letter-spacing="2">Imagen no disponible</text>
</svg>`
  );

const AISTUDIO_REAL_FILES = [
  '2K NAILS.jpeg',
  '2x1.jpeg',
  '2X1RU.jpeg',
  'ACEITE.jpg',
  'ACRI.jpeg',
  'ACRILICAS.jpeg',
  'BEECOINS.png',
  'BTS NAILS.jpeg',
  'BTS PURPLE NAILS.jpeg',
  'BUILDER GEL.jpeg',
  'CONCAVA.png',
  'CONVEXA.png',
  'CREMAS.jpg',
  'Curso Press on Master.jpg',
  'ESMALTADOENGEL.jpeg',
  'ESMALTADOGEL.jpeg',
  'ESPONJAS.jpg',
  'EVANESCENCE NAILS.jpeg',
  'FAIRY MAGICAL NAILS.jpeg',
  'Fondo_Abeja2_aea45fa5.jpeg',
  'Francesamoño.jpg',
  'gatobeja_transparent.png',
  'Inicio_5d3704_dd6e8988.png',
  'Logo Gabeenails Original sin fondo.png',
  'Logo original.png',
  'logoabejita.png',
  'Logo_Abejita_Sin_Circulo_Gold.PNG',
  'Logo_Abejita_Sin_Circulo_Original.png',
  'LUXURY NAILS.jpeg',
  'Mariposaa.jpg',
  'MASDEMI.jpg',
  'MONKEY NAILS.jpeg',
  'M_TODO_DE_LA_CINTA_93ee9fef.png',
  'M_TODO_DE_LA_MONEDA_fc5fdd97.png',
  'page_beneficios_01.png',
  'page_beneficios_02.png',
  'page_beneficios_03.png',
  'page_TyC_01.PNG',
  'page_TyC_02.PNG',
  'page_TyC_03.PNG',
  'page_TyC_04.PNG',
  'PLANA.png',
  'POLYGEL.jpeg',
  'PRESS ON NAILS.jpeg',
  'PROMO INVIERNO.jpg',
  'RETIRO.jpeg',
  'RUBBER.jpg',
  'RUBBER2.jpg',
  'SKY BLUE FLOWERS.jpeg',
  'SOFTGEL.jpeg',
  'SOFTGEL1.jpeg',
  'yape.jpg',
  'ca574cfa-671c-4b72-b5e3-bc9316501650.jpg',
  'catbee_avatar.png',
] as const;

const AISTUDIO_BY_LOWER = new Map(AISTUDIO_REAL_FILES.map((name) => [name.toLowerCase(), name]));

const BROKEN_IMAGE_URL_MAP: Record<string, string> = {
  '/src/assets/images/nail_chrome_cateye_1792392507727.jpg': '/assets/aistudio/LUXURY NAILS.jpeg',
  '/src/assets/images/nail_floral_botanical_1792392507089.jpg': '/assets/aistudio/SKY BLUE FLOWERS.jpeg',
  '/src/assets/images/nail_celestial_stars_1792392507735.jpg': '/assets/aistudio/2K NAILS.jpeg',
  '/assets/aistudio/PO_2_4dd05dab.JPG': '/assets/aistudio/PRESS ON NAILS.jpeg',
  '/assets/aistudio/PO_3_401fe5ea.JPG': '/assets/aistudio/PRESS ON NAILS.jpeg',
  '/assets/aistudio/PO_glazed_rose.jpg': '/assets/aistudio/PRESS ON NAILS.jpeg',
  '/assets/aistudio/PO_1_f5e6a392.JPG': '/assets/aistudio/PRESS ON NAILS.jpeg',
  '/assets/aistudio/PRESS ON NAILS.jpeg': '/assets/aistudio/PRESS ON NAILS.jpeg',
  // Unsplash externos usados antes en defaults (pueden fallar en producción / no deseados)
  'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=800&q=80': '/assets/aistudio/ESMALTADOGEL.jpeg',
  'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=600&q=80': '/assets/aistudio/ESMALTADOGEL.jpeg',
  'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80': '/assets/aistudio/RETIRO.jpeg',
  'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=800&q=80': '/assets/aistudio/FAIRY MAGICAL NAILS.jpeg',
  'https://images.unsplash.com/photo-1519014816548-bf785122c2a2?auto=format&fit=crop&w=800&q=80': '/assets/aistudio/SKY BLUE FLOWERS.jpeg',
};

const AISTUDIO_ALIAS_BY_LOWER: Record<string, string> = {
  '2x111.jpeg': '2x1.jpeg',
  '2x111.jpg': '2x1.jpeg',
  '2x1 gel.jpeg': '2x1.jpeg',
  '2x1 gel.jpg': '2x1.jpeg',
  '2x1 gel.png': '2x1.jpeg',
  '2x1 rubber.jpeg': '2X1RU.jpeg',
  '2x1 rubber.jpg': '2X1RU.jpeg',
  '2x1 rubber.png': '2X1RU.jpeg',
  '2x1ru.jpg': '2X1RU.jpeg',
  '2x1ru.png': '2X1RU.jpeg',
  'rubber.jpeg': 'RUBBER.jpg',
  'rubber.png': 'RUBBER.jpg',
  'acrilicas.jpg': 'ACRILICAS.jpeg',
  'acrilicas.png': 'ACRILICAS.jpeg',
  'acrílicas.jpeg': 'ACRILICAS.jpeg',
  'acrílicas.jpg': 'ACRILICAS.jpeg',
  'polygel.jpg': 'POLYGEL.jpeg',
  'polygel.png': 'POLYGEL.jpeg',
  'softgel.jpg': 'SOFTGEL.jpeg',
  'softgel.png': 'SOFTGEL.jpeg',
  'builder gel.jpg': 'BUILDER GEL.jpeg',
  'buildergel.jpeg': 'BUILDER GEL.jpeg',
  'esmaltado en gel.jpeg': 'ESMALTADOGEL.jpeg',
  'esmaltado en gel.jpg': 'ESMALTADOGEL.jpeg',
  'esmaltadoengel.jpg': 'ESMALTADOGEL.jpeg',
  'retiro.jpg': 'RETIRO.jpeg',
  'aceite de cuticula.jpg': 'ACEITE.jpg',
  'aceite de cuticula.jpeg': 'ACEITE.jpg',
  'aceite_cuticula.jpg': 'ACEITE.jpg',
  'aceite_cuticula.jpeg': 'ACEITE.jpg',
  'luxury.jpeg': 'LUXURY NAILS.jpeg',
  'luxury.jpg': 'LUXURY NAILS.jpeg',
  'luxury nails.jpg': 'LUXURY NAILS.jpeg',
};

function normalizeAistudioPath(path: string): string {
  const m = path.match(/^\/assets\/aistudio\/(.+)$/i);
  if (!m) return path;
  const rawName = decodeURIComponent(m[1]).trim();
  const lower = rawName.toLowerCase();
  const alias = AISTUDIO_ALIAS_BY_LOWER[lower];
  if (alias) return `/assets/aistudio/${alias}`;
  const canonical = AISTUDIO_BY_LOWER.get(lower);
  if (canonical) return `/assets/aistudio/${canonical}`;
  // Fallback: try trimming extra spaces and normalizing common variants
  const compact = rawName.replace(/\s+/g, ' ').trim().toLowerCase();
  const aliasCompact = AISTUDIO_ALIAS_BY_LOWER[compact];
  if (aliasCompact) return `/assets/aistudio/${aliasCompact}`;
  const canonicalCompact = AISTUDIO_BY_LOWER.get(compact);
  if (canonicalCompact) return `/assets/aistudio/${canonicalCompact}`;

  // Sin coincidencia segura: conservar ruta original.
  return path;
}

export function getFallbackImageByName(nameOrId: string = ''): string {
  const t = String(nameOrId || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!t) return '';
  if (t.includes('2x1') && t.includes('rubber')) return '/assets/aistudio/2X1RU.jpeg';
  if (t.includes('2x1') && (t.includes('gel') || t.includes('esmalt'))) return '/assets/aistudio/2x1.jpeg';
  if (t.includes('2x1')) return '/assets/aistudio/2x1.jpeg';
  if (t.includes('rubber')) return '/assets/aistudio/RUBBER.jpg';
  if (t.includes('acril')) return '/assets/aistudio/ACRILICAS.jpeg';
  if (t.includes('polygel')) return '/assets/aistudio/POLYGEL.jpeg';
  if (t.includes('softgel') || t.includes('soft gel')) return '/assets/aistudio/SOFTGEL.jpeg';
  if (t.includes('builder')) return '/assets/aistudio/BUILDER GEL.jpeg';
  if (t.includes('esmaltado')) return '/assets/aistudio/ESMALTADOENGEL.jpeg';
  if (t.includes('retiro')) return '/assets/aistudio/RETIRO.jpeg';
  if (t.includes('aceite')) return '/assets/aistudio/ACEITE.jpg';
  if (t.includes('cuticula')) return '/assets/aistudio/ACEITE.jpg';
  if (t.includes('luxury')) return '/assets/aistudio/LUXURY NAILS.jpeg';
  if (t.includes('press')) return '/assets/aistudio/PRESS ON NAILS.jpeg';
  return '';
}

const AISTUDIO_ASSET_VERSION = 'v=20260412';

function withAistudioVersion(path: string): string {
  if (!path || /^(data:|blob:)/i.test(path)) return path;
  if (/^https?:\/\//i.test(path)) return path;
  if (!/\/assets\/aistudio\//i.test(path)) return path;
  if (/[?&](v=)/i.test(path)) return path;
  return path + (path.includes('?') ? '&' : '?') + AISTUDIO_ASSET_VERSION;
}

export function resolveImageUrl(url: unknown, fallbackName: string = ''): string {
  if (typeof url !== 'string') {
    return withAistudioVersion(getFallbackImageByName(fallbackName));
  }
  const trimmed = url.trim();
  if (!trimmed) return withAistudioVersion(getFallbackImageByName(fallbackName));
  const mapped = BROKEN_IMAGE_URL_MAP[trimmed] || BROKEN_IMAGE_URL_MAP[trimmed.replace(/\\/g, '/')] || trimmed;
  if (/^(data:|blob:|https?:\/\/)/i.test(mapped)) return mapped;
  const withSlash = mapped.startsWith('/') ? mapped : `/${mapped.replace(/^\.?\//, '')}`;
  const normalized = normalizeAistudioPath(withSlash);
  // Si la ruta local normalizada apunta a un archivo conocido, �sala.
  // Si no existe coincidencia conocida, conserva la ruta original (puede ser v�lida) en vez de vaciarla.
  return withAistudioVersion(normalized || getFallbackImageByName(fallbackName) || trimmed);
}

export function handleImageError(
  e: { currentTarget: HTMLImageElement },
  fallback: string = IMAGE_FALLBACK_DATA_URI
) {
  const img = e.currentTarget;
  if (!img || img.dataset.fallbackApplied === 'true') return;
  img.dataset.fallbackApplied = 'true';
  img.onerror = null;
  img.src = fallback;
}

export async function compressImage(file: File, maxWidth = 1200, quality = 0.8): Promise<string> {
  let targetFile: Blob | File = file;

  // Detectar y convertir formatos HEIC / HEIF de iOS (iPhones/iPads)
  const isHeic =
    file.type.toLowerCase().includes('heic') ||
    file.type.toLowerCase().includes('heif') ||
    file.name.toLowerCase().endsWith('.heic') ||
    file.name.toLowerCase().endsWith('.heif');

  // Detectar GIF animado para preservar sus fotogramas sin aplanar
  const isGif =
    file.type.toLowerCase().includes('gif') ||
    file.name.toLowerCase().endsWith('.gif');

  if (isGif) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        resolve(e.target?.result as string);
      };
      reader.onerror = () => reject(new Error('Error al procesar el archivo GIF animado.'));
      reader.readAsDataURL(file);
    });
  }

  if (isHeic) {
    try {
      const convertedBlob = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.82,
      });
      targetFile = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
    } catch (err) {
      console.warn('Advertencia al convertir archivo HEIC con heic2any:', err);
    }
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        const maxDimension = Math.max(320, maxWidth);
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const result = e.target?.result;
          if (typeof result === 'string' && result.startsWith('data:image')) {
            resolve(result);
          } else {
            reject(new Error('No se pudo inicializar el contexto de imagen.'));
          }
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl && dataUrl.startsWith('data:image')) {
          resolve(dataUrl);
        } else {
          reject(new Error('La imagen generada está vacía.'));
        }
      };
      img.onerror = () => {
        reject(new Error('No se pudo decodificar el archivo de imagen. Es posible que el formato no sea compatible.'));
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = () => {
      reject(new Error('Error al leer el archivo en el navegador.'));
    };
    reader.readAsDataURL(targetFile);
  });
}
