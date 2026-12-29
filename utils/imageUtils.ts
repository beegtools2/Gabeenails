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

// Lista canónica REAL de public/assets/aistudio (nombres/extensiones exactos, case-sensitive).
const AISTUDIO_REAL_FILES = [
  "2KNAILS.jpeg",
  "2x1.jpeg",
  "ACEITE.jpg",
  "ACRILICAS.jpeg",
  "BEECOINS.png",
  "BTS.jpeg",
  "btspurple.jpeg",
  "buildergel.jpeg",
  "catbee_avatar.png",
  "CONCAVA.png",
  "CONVEXA.png",
  "CREMAS.jpg",
  "cursopresson.jpg",
  "ESMALTADOENGEL.jpeg",
  "ESMALTADOGEL.jpeg",
  "ESPONJAS.jpg",
  "EVANESCENCE.jpeg",
  "fairymagical.jpeg",
  "Fondo_Abeja2_aea45fa5.jpeg",
  "gatobeja_transparent.png",
  "Inicio_5d3704_dd6e8988.png",
  "Logo Gabeenails Original sin fondo.png",
  "Logo original.png",
  "Logo_Abejita_Sin_Circulo_Gold.PNG",
  "Logo_Abejita_Sin_Circulo_Original.png",
  "logoabejita.png",
  "LUXURY.jpeg",
  "M_TODO_DE_LA_CINTA_93ee9fef.png",
  "M_TODO_DE_LA_MONEDA_fc5fdd97.png",
  "Mariposaa.jpg",
  "MASDEMI.jpg",
  "MONKEY.jpeg",
  "page_beneficios_01.png",
  "page_beneficios_02.png",
  "page_beneficios_03.png",
  "page_TyC_01.PNG",
  "page_TyC_02.PNG",
  "page_TyC_03.PNG",
  "page_TyC_04.PNG",
  "PLANA.png",
  "POLYGEL.jpeg",
  "pressonnails.jpeg",
  "promoverano.jpg",
  "RETIRO.jpeg",
  "RUBBER.jpg",
  "RUBBER2.jpg",
  "SKYBLUE.jpeg",
  "SOFTGEL.jpeg",
  "SOFTGEL1.jpeg",
  "yape.jpg",
  "pedicureengel.jpeg",
] as const;

const AISTUDIO_BY_LOWER = new Map(AISTUDIO_REAL_FILES.map((name) => [name.toLowerCase(), name]));

// Sin remapeos cruzados: cada imagen debe resolver a su propia ruta configurada.
// Si una imagen falta o falla al cargar, los componentes usan IMAGE_FALLBACK_DATA_URI (neutro).
const BROKEN_IMAGE_URL_MAP: Record<string, string> = {};

const AISTUDIO_ALIAS_BY_LOWER: Record<string, string> = {
  // Variantes/typos -> archivo real exacto en public/assets/aistudio
  'pedicure en gel.jpg': 'pedicureengel.jpeg',
  'pedicure en gel.jpeg': 'pedicureengel.jpeg',
  'pedicureengel.jpeg': 'pedicureengel.jpeg',
  'pedicureengel.jpeg': 'pedicureengel.jpeg',
  'pedicure.jpg': 'pedicureengel.jpeg',
  'pedicure.jpeg': 'pedicureengel.jpeg',
  'luxury nails.jpeg': 'LUXURY.jpeg',
  'luxury nails.jpg': 'LUXURY.jpeg',
  'sky blue flowers.jpeg': 'SKYBLUE.jpeg',
  'sky blue flowers.jpg': 'SKYBLUE.jpeg',
  'fairy magical nails.jpeg': 'fairymagical.jpeg',
  'fairy magical nails.jpg': 'fairymagical.jpeg',
  'fairymagical.jpeg': 'fairymagical.jpeg',
  'bts nails.jpeg': 'BTS.jpeg',
  'bts purple nails.jpeg': 'btspurple.jpeg',
  'btspurple.jpeg': 'btspurple.jpeg',
  'purple heart bts.jpeg': 'btspurple.jpeg',
  'purple heart bts.jpg': 'btspurple.jpeg',
  'evanescence nails.jpeg': 'EVANESCENCE.jpeg',
  '2k nails.jpeg': '2KNAILS.jpeg',
  '2k nails.jpg': '2KNAILS.jpeg',
  '2x111.jpeg': '2x1.jpeg',
  '2x111.jpg': '2x1.jpeg',
  '2x1 gel.jpeg': '2x1.jpeg',
  '2x1 gel.jpg': '2x1.jpeg',
  '2x1 gel.png': '2x1.jpeg',
  '2x1 rubber.jpeg': '2x1.jpeg',
  '2x1 rubber.jpg': '2x1.jpeg',
  '2x1 rubber.png': '2x1.jpeg',
  '2x1ru.jpg': '2x1.jpeg',
  '2x1ru.png': '2x1.jpeg',
  '2x1ru.jpeg': '2x1.jpeg',
  'rubber.jpeg': 'RUBBER.jpg',
  'rubber.png': 'RUBBER.jpg',
  'rubber2.jpeg': 'RUBBER2.jpg',
  'acrilicas.jpg': 'ACRILICAS.jpeg',
  'acrilicas.png': 'ACRILICAS.jpeg',
  'acrilicas.jpeg': 'ACRILICAS.jpeg',
  'polygel.jpg': 'POLYGEL.jpeg',
  'polygel.png': 'POLYGEL.jpeg',
  'softgel.jpg': 'SOFTGEL1.jpeg',
  'softgel.png': 'SOFTGEL1.jpeg',
  'softgel.jpeg': 'SOFTGEL1.jpeg',
  'softgel1.jpg': 'SOFTGEL1.jpeg',
  'builder gel.jpg': 'buildergel.jpeg',
  'builder gel.jpeg': 'buildergel.jpeg',
  'buildergel.jpg': 'buildergel.jpeg',
  'buildergel.jpeg': 'buildergel.jpeg',
  'esmaltado en gel.jpeg': 'ESMALTADOENGEL.jpeg',
  'esmaltado en gel.jpg': 'ESMALTADOENGEL.jpeg',
  'esmaltadoengel.jpg': 'ESMALTADOENGEL.jpeg',
  'esmaltadoengel.jpeg': 'ESMALTADOENGEL.jpeg',
  'esmaltadogel.jpg': 'ESMALTADOGEL.jpeg',
  'retiro.jpg': 'RETIRO.jpeg',
  'aceite de cuticula.jpg': 'ACEITE.jpg',
  'aceite de cuticula.jpeg': 'ACEITE.jpg',
  'aceite_cuticula.jpg': 'ACEITE.jpg',
  'aceite_cuticula.jpeg': 'ACEITE.jpg',
  'luxury.jpeg': 'LUXURY.jpeg',
  'luxury.jpg': 'LUXURY.jpeg',
  'press on nails.jpeg': 'pressonnails.jpeg',
  'press on nails.jpg': 'pressonnails.jpeg',
  'pressonnails.jpg': 'pressonnails.jpeg',
  'monkey nails.jpeg': 'MONKEY.jpeg',
  'monkey nails.jpg': 'MONKEY.jpeg',
  'monkey.jpeg': 'MONKEY.jpeg',
  'promo invierno.jpg': 'promoverano.jpg',
  'promo invierno.jpeg': 'promoverano.jpg',
  'promoverano.jpeg': 'promoverano.jpg',
  'promo verano.jpeg': 'promoverano.jpg',
  'promo verano.jpg': 'promoverano.jpg',
  'masdemi.jpeg': 'MASDEMI.jpg',
  'mas de mi.jpg': 'MASDEMI.jpg',
  'mas de mi.jpeg': 'MASDEMI.jpg',
  'curso press on master.jpg': 'cursopresson.jpg',
  'curso press on master.jpeg': 'cursopresson.jpg',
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


function normKey(s: string): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const ASSIGNED_AISTUDIO_BY_SERVICE_ID: Record<string, string> = {
  acrilicas: '/assets/aistudio/ACRILICAS.jpeg',
  polygel: '/assets/aistudio/POLYGEL.jpeg',
  builder_gel: '/assets/aistudio/buildergel.jpeg',
  softgel: '/assets/aistudio/SOFTGEL1.jpeg',
  rubber: '/assets/aistudio/RUBBER.jpg',
  esmaltado_gel: '/assets/aistudio/ESMALTADOENGEL.jpeg',
  retiro_sistema: '/assets/aistudio/RETIRO.jpeg',
  pedicure_gel: '/assets/aistudio/pedicureengel.jpeg',
};

const ASSIGNED_AISTUDIO_BY_NAME: Array<{ test: (n: string) => boolean; src: string }> = [
  { test: (n) => n.includes('acril'), src: '/assets/aistudio/ACRILICAS.jpeg' },
  { test: (n) => n.includes('polygel'), src: '/assets/aistudio/POLYGEL.jpeg' },
  { test: (n) => n.includes('builder') && n.includes('gel'), src: '/assets/aistudio/buildergel.jpeg' },
  { test: (n) => n.includes('softgel') || n.includes('soft gel'), src: '/assets/aistudio/SOFTGEL1.jpeg' },
  // Rubber (servicio) usa su foto real de Rubber (no Acrilicas). Excluye promos 2x1 Rubber.
  { test: (n) => n === 'rubber' || (n.includes('rubber') && !n.includes('2x1') && !n.includes('promo')), src: '/assets/aistudio/RUBBER.jpg' },
  { test: (n) => n.includes('pedicure') && n.includes('gel'), src: '/assets/aistudio/pedicureengel.jpeg' },
  { test: (n) => n.includes('pedicure'), src: '/assets/aistudio/pedicureengel.jpeg' },
  { test: (n) => n.includes('esmaltado'), src: '/assets/aistudio/ESMALTADOENGEL.jpeg' },
  { test: (n) => n.includes('retiro'), src: '/assets/aistudio/RETIRO.jpeg' },
  { test: (n) => n.includes('pink') && n.includes('y2k'), src: '/assets/aistudio/2KNAILS.jpeg' },
  { test: (n) => n.includes('skyblue') || n.includes('sky blue') || (n.includes('sky') && n.includes('blue')), src: '/assets/aistudio/SKYBLUE.jpeg' },
  { test: (n) => n === 'luxury' || n.includes('luxury'), src: '/assets/aistudio/LUXURY.jpeg' },
  { test: (n) => n.includes('fairy') && n.includes('magical'), src: '/assets/aistudio/fairymagical.jpeg' },
  { test: (n) => n.includes('purple') && n.includes('heart') && n.includes('bts'), src: '/assets/aistudio/btspurple.jpeg' },
  { test: (n) => n.includes('sunny') && n.includes('monkey'), src: '/assets/aistudio/MONKEY.jpeg' },
  { test: (n) => n.includes('ink') && n.includes('star') && n.includes('jk'), src: '/assets/aistudio/BTS.jpeg' },
  { test: (n) => n.includes('2x1') && n.includes('rubber'), src: '/assets/aistudio/2x1.jpeg' },
  { test: (n) => n.includes('2x1') && n.includes('gel') && !n.includes('rubber'), src: '/assets/aistudio/2x1.jpeg' },
  { test: (n) => n.includes('2x1') && !n.includes('rubber'), src: '/assets/aistudio/2x1.jpeg' },
  { test: (n) => n.includes('promo') && n.includes('verano'), src: '/assets/aistudio/promoverano.jpg' },
  { test: (n) => n.includes('verano'), src: '/assets/aistudio/promoverano.jpg' },
  { test: (n) => n.includes('crema') && n.includes('manos'), src: '/assets/aistudio/CREMAS.jpg' },
  { test: (n) => n.includes('aceite') && n.includes('cuticula'), src: '/assets/aistudio/ACEITE.jpg' },
  { test: (n) => n.includes('mas de mi') || n === 'masdemi' || n.includes('masdemi'), src: '/assets/aistudio/MASDEMI.jpg' },
  { test: (n) => n.includes('press on') || n.includes('presson'), src: '/assets/aistudio/pressonnails.jpeg' },
];

export function getAssignedAistudioImage(opts: { id?: string; name?: string; kind?: 'service' | 'presson' | 'promo' | 'inventory' | 'site' } = {}): string {
  const id = String(opts.id || '').trim();
  const name = normKey(opts.name || '');
  if (opts.kind === 'service' && id && ASSIGNED_AISTUDIO_BY_SERVICE_ID[id]) return ASSIGNED_AISTUDIO_BY_SERVICE_ID[id];
  if (id && ASSIGNED_AISTUDIO_BY_SERVICE_ID[id]) return ASSIGNED_AISTUDIO_BY_SERVICE_ID[id];

  // ID/name aliases exactos solicitados
  const idNorm = normKey(id);
  const key = name || idNorm;
  if (!key) return '';
  for (const rule of ASSIGNED_AISTUDIO_BY_NAME) {
    if (rule.test(key) || rule.test(idNorm)) return rule.src;
  }
  return '';
}

export const ASSIGNED_SITE_IMAGES = {
  pressOnCover: '/assets/aistudio/pressonnails.jpeg',
  yapeQr: '/assets/aistudio/yape.jpg',
  masDeMi: '/assets/aistudio/MASDEMI.jpg',
} as const;

// Desactivado: no asignar fotos de otros items por nombre.
// Para respaldos estables por item, usar getAssignedAistudioImage().
export function getFallbackImageByName(_nameOrId: string = ''): string {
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

const isInvalidLocalImageUrl = (value: string): boolean => {
  const v = String(value || '').trim();
  if (!v) return true;
  if (/^(blob:|file:)/i.test(v)) return true;
  if (/^[a-z]:[\\/]/i.test(v)) return true; // C:\ D:\ etc.
  if (/^\\\\/.test(v)) return true; // UNC path
  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\//i.test(v)) return true;
  return false;
};

export function sanitizeImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (isInvalidLocalImageUrl(trimmed)) return '';
  return trimmed;
}

const looksLikeImageUrl = (v: string): boolean => {
  if (!v) return false;
  if (/^(data:image\/|https?:\/\/|\/)/i.test(v)) return true;
  if (/\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(v)) return true;
  return false;
};

export function resolveImageUrl(url: unknown, fallback: string = ''): string {
  const trimmed = sanitizeImageUrl(url);
  const fallbackCandidate = typeof fallback === 'string' ? fallback.trim() : '';
  const fallbackTrimmed = looksLikeImageUrl(fallbackCandidate) ? sanitizeImageUrl(fallbackCandidate) : '';
  if (!trimmed) {
    if (!fallbackTrimmed) return '';
    if (/^(data:image\/|https?:\/\/)/i.test(fallbackTrimmed)) return fallbackTrimmed;
    const fb = fallbackTrimmed.startsWith('/') ? fallbackTrimmed : '/' + fallbackTrimmed.replace(/^\.?\\?\//, '');
    return withAistudioVersion(normalizeAistudioPath(fb.replace(/\\/g, '/')));
  }

  const mapped = BROKEN_IMAGE_URL_MAP[trimmed] || BROKEN_IMAGE_URL_MAP[trimmed.replace(/\\/g, '/')] || trimmed;
  if (/^(data:|blob:|https?:\/\/)/i.test(mapped)) {
    // blob/file/local-host ya fueron filtrados arriba; aquí quedan data: o http(s) públicos válidos.
    if (/^(blob:|file:)/i.test(mapped)) return fallbackTrimmed;
    if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\//i.test(mapped)) return fallbackTrimmed;
    return mapped;
  }

  const withSlash = mapped.startsWith('/') ? mapped : '/' + mapped.replace(/^\.?\\?\//, '');
  const normalized = normalizeAistudioPath(withSlash.replace(/\\/g, '/'));
  return withAistudioVersion(normalized || withSlash.replace(/\\/g, '/'));
}

export function handleImageError(
  e: { currentTarget: HTMLImageElement },
  fallback: string = IMAGE_FALLBACK_DATA_URI
) {
  const img = e.currentTarget;
  if (!img) return;

  // 1) Intentar fallback asignado por tarjeta/catálogo (ruta real en /assets/aistudio)
  const assigned = String(img.dataset.aistudioFallback || '').trim();
  if (img.dataset.assignedFallbackApplied !== 'true' && assigned && img.src !== assigned) {
    img.dataset.assignedFallbackApplied = 'true';
    img.src = assigned;
    return;
  }

  // 2) Fallback final neutro (evita ícono roto)
  if (img.dataset.fallbackApplied === 'true') return;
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

export function isDataImageUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('data:image/');
}

/**
 * Comprime un dataURL (base64) ya existente para evitar payloads pesados en estado/sincronización.
 * Si no es una imagen dataURL o falla, devuelve el valor original (o '' si era inválido).
 */
export async function compressDataImageUrl(dataUrl: string, maxWidth = 1280, quality = 0.76): Promise<string> {
  if (!isDataImageUrl(dataUrl)) return typeof dataUrl === 'string' ? dataUrl : '';
  // GIF animado: no aplanar (podría perder animación). Se devuelve tal cual.
  if (dataUrl.startsWith('data:image/gif')) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        let width = img.width || maxWidth;
        let height = img.height || maxWidth;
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
        if (!ctx) { resolve(dataUrl); return; }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        // Preferir WebP (más liviano) con fallback a JPEG.
        let out = canvas.toDataURL('image/webp', quality);
        if (!out || !out.startsWith('data:image/webp')) {
          out = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(out && out.startsWith('data:image') ? out : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/** Elimina strings base64 de imagen (data:image/...) de un objeto para no inflar site_state. */
export function stripDataImageUrls<T>(value: T): T {
  const seen = new WeakSet<object>();
  const walk = (v: any): any => {
    if (typeof v === 'string') {
      if (v.startsWith('data:image/')) return '';
      return v;
    }
    if (!v || typeof v !== 'object') return v;
    if (seen.has(v)) return v;
    seen.add(v);
    if (Array.isArray(v)) return v.map(walk);
    const out: any = {};
    for (const [k, val] of Object.entries(v)) out[k] = walk(val);
    return out;
  };
  return walk(value);
}
