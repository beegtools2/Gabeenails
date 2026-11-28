const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
  '';

const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

const SUPABASE_STORAGE_BUCKET =
  import.meta.env.VITE_SUPABASE_STORAGE_BUCKET ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET ||
  'site-images';

export function isSupabaseStateConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

function getBaseUrl(): string {
  return SUPABASE_URL.replace(/\/+$/, '');
}

function getHeaders(preferUpsert = false): HeadersInit {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  };
  if (preferUpsert) {
    headers.Prefer = 'resolution=merge-duplicates,return=minimal';
  }
  return headers;
}

export type SiteStateLoadResult<T> = {
  /** true cuando Supabase respondió (aunque la fila no exista todavía). */
  ok: boolean;
  data: T | null;
};

/**
 * Igual que loadSiteStateFromSupabase pero distingue "fila no encontrada" de
 * "no se pudo leer". Esa distinción evita que un cliente sin conexión
 * sobrescriba el snapshot remoto con un localStorage desactualizado.
 */
export async function loadSiteStateResult<T = unknown>(
  id: string
): Promise<SiteStateLoadResult<T>> {
  if (!isSupabaseStateConfigured()) return { ok: false, data: null };

  try {
    const url = `${getBaseUrl()}/rest/v1/site_state?id=eq.${encodeURIComponent(
      id
    )}&select=data`;

    const response = await fetch(url, {
      method: 'GET',
      headers: getHeaders(false),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      console.error(`[supabaseState] load failed (${response.status}) for ${id}:`, text);
      return { ok: false, data: null };
    }

    const rows = (await response.json()) as Array<{ data?: T }>;
    if (!Array.isArray(rows) || rows.length === 0) return { ok: true, data: null };

    return { ok: true, data: rows[0]?.data ?? null };
  } catch (err) {
    console.error(`[supabaseState] load error for ${id}:`, err);
    return { ok: false, data: null };
  }
}

export async function loadSiteStateFromSupabase<T = unknown>(
  id: string
): Promise<T | null> {
  return (await loadSiteStateResult<T>(id)).data;
}

export async function saveSiteStateToSupabase<T = unknown>(
  id: string,
  data: T
): Promise<boolean> {
  if (!isSupabaseStateConfigured()) return false;

  try {
    const url = `${getBaseUrl()}/rest/v1/site_state?on_conflict=id`;

    const response = await fetch(url, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify([
        {
          id,
          data,
          updated_at: new Date().toISOString(),
        },
      ]),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      console.error(`[supabaseState] save failed (${response.status}) for ${id}:`, text);
      return false;
    }

    return true;
  } catch (err) {
    console.error(`[supabaseState] save error for ${id}:`, err);
    return false;
  }
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) throw new Error('Invalid data URL');
  const mime = match[1];
  const b64 = match[2];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1]?.replace('+xml', '') || 'png';
  return { blob: new Blob([bytes], { type: mime }), ext };
}

export async function uploadImageToSupabaseStorage(
  dataUrlOrBlob: string | Blob,
  pathPrefix = 'uploads'
): Promise<string | null> {
  if (!isSupabaseStateConfigured()) return null;

  // Never upload local/temp references
  if (typeof dataUrlOrBlob === 'string') {
    if (dataUrlOrBlob.startsWith('blob:') || /^[a-zA-Z]:\\/.test(dataUrlOrBlob)) {
      console.warn('[supabaseStorage] refusing local/blob path');
      return null;
    }
    // Already a public http(s) URL - keep as-is
    if (/^https?:\/\//i.test(dataUrlOrBlob) && !dataUrlOrBlob.startsWith('data:')) {
      return dataUrlOrBlob;
    }
  }

  try {
    let blob: Blob;
    let ext = 'jpg';
    if (typeof dataUrlOrBlob === 'string') {
      if (!dataUrlOrBlob.startsWith('data:image/')) return null;
      const converted = dataUrlToBlob(dataUrlOrBlob);
      blob = converted.blob;
      ext = converted.ext;
    } else {
      blob = dataUrlOrBlob;
      ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    }

    const safePrefix = pathPrefix.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/\/+/g, '/');
    const fileName = `${safePrefix}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    const url = `${getBaseUrl()}/storage/v1/object/${encodeURIComponent(SUPABASE_STORAGE_BUCKET)}/${fileName.split('/').map(encodeURIComponent).join('/')}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': blob.type || 'image/jpeg',
        'x-upsert': 'true',
      },
      body: blob,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      console.error(`[supabaseStorage] upload failed (${response.status}):`, text);
      return null;
    }

    return `${getBaseUrl()}/storage/v1/object/public/${SUPABASE_STORAGE_BUCKET}/${fileName.split('/').map(encodeURIComponent).join('/')}`;
  } catch (err) {
    console.error('[supabaseStorage] upload error:', err);
    return null;
  }
}
