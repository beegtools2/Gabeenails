/// <reference types="node" />
/**
 * Cliente REST compartido (servidor) para el snapshot único de Supabase.
 * Todas las operaciones devuelven el mensaje exacto devuelto por Supabase
 * cuando hay un error; nunca se disfraza un fallo como éxito.
 */

const SITE_STATE_ID = 'gabee_main';

export type SupabaseConfig = { baseUrl: string; key: string };

export type SiteStateData = Record<string, any>;

export type SiteStateResult<T = SiteStateData> = {
  ok: boolean;
  data: T | null;
  error?: string;
};

export function getSupabaseConfig(): SupabaseConfig | null {
  const baseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  // El service role evita depender de policies RLS desde una Function.
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  return baseUrl && key ? { baseUrl, key } : null;
}

export function isSupabaseStateConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

function headers(config: SupabaseConfig, upsert = false): Record<string, string> {
  const result: Record<string, string> = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (upsert) result.Prefer = 'resolution=merge-duplicates,return=minimal';
  return result;
}

/** Extrae el mensaje real del error (Supabase devuelve JSON o texto plano). */
async function describeError(response: Response, fallback: string): Promise<string> {
  const raw = await response.text().catch(() => '');
  if (!raw) return `${fallback} (HTTP ${response.status})`;
  try {
    const parsed = JSON.parse(raw);
    const message =
      parsed?.message || parsed?.error?.message || parsed?.error || parsed?.details || parsed?.hint;
    if (typeof message === 'string' && message.trim()) {
      return `${message.trim()} (HTTP ${response.status})`;
    }
  } catch {
    // Supabase a veces devuelve texto plano.
  }
  return `${raw.slice(0, 500)} (HTTP ${response.status})`;
}

function configurationError(): string {
  return (
    'Supabase no está configurado en el servidor. ' +
    'Define SUPABASE_URL (o VITE_SUPABASE_URL) y SUPABASE_SERVICE_ROLE_KEY ' +
    '(o VITE_SUPABASE_ANON_KEY / VITE_SUPABASE_PUBLISHABLE_KEY) en Vercel.'
  );
}

export async function readSiteState(): Promise<SiteStateResult> {
  const config = getSupabaseConfig();
  if (!config) return { ok: false, data: {}, error: configurationError() };

  try {
    const response = await fetch(
      `${config.baseUrl}/rest/v1/site_state?id=eq.${encodeURIComponent(SITE_STATE_ID)}&select=data`,
      { method: 'GET', headers: headers(config), cache: 'no-store' }
    );
    if (!response.ok) {
      return {
        ok: false,
        data: {},
        error: await describeError(response, 'No se pudo leer el estado de Supabase'),
      };
    }
    const rows: any = await response.json().catch(() => null);
    if (!Array.isArray(rows)) {
      return { ok: false, data: {}, error: 'Supabase devolvió una respuesta inválida al leer site_state.' };
    }
    const data = rows[0]?.data;
    return { ok: true, data: data && typeof data === 'object' ? data : {} };
  } catch (err: any) {
    return { ok: false, data: {}, error: err?.message || String(err) };
  }
}

export async function writeSiteState(data: SiteStateData): Promise<{ ok: boolean; error?: string }> {
  const config = getSupabaseConfig();
  if (!config) return { ok: false, error: configurationError() };

  try {
    const response = await fetch(`${config.baseUrl}/rest/v1/site_state?on_conflict=id`, {
      method: 'POST',
      headers: headers(config, true),
      body: JSON.stringify([
        {
          id: SITE_STATE_ID,
          data,
          updated_at: new Date().toISOString(),
        },
      ]),
    });
    if (!response.ok) {
      return {
        ok: false,
        error: await describeError(response, 'No se pudo guardar el estado de Supabase'),
      };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

/**
 * Lee, transforma y vuelve a escribir el snapshot de forma atómica a nivel de
 * documento (una sola fila `gabee_main`). Si otra Function escribió en medio,
 * se reintenta una vez sobre la versión más reciente.
 */
export async function mutateSiteState<T extends SiteStateData = SiteStateData>(
  mutator: (data: SiteStateData) => T
): Promise<SiteStateResult<T>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const current = await readSiteState();
    if (!current.ok || !current.data) {
      return { ok: false, data: null, error: current.error || 'No se pudo leer Supabase.' };
    }

    const next = mutator(current.data);
    const written = await writeSiteState(next);
    if (written.ok) return { ok: true, data: next };
    if (attempt === 1) return { ok: false, data: null, error: written.error };
  }
  return { ok: false, data: null, error: 'No se pudo actualizar Supabase.' };
}
