import { BeeCoinRechargeRequest, UserProfile } from '../types';

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function normalizePhone(phone?: string | null): string {
  return (phone || '').trim();
}

/** Marca un perfil como recién modificado para poder resolver conflictos entre dispositivos. */
export function touchUser<T extends UserProfile>(user: T): T {
  return { ...user, updatedAt: new Date().toISOString() };
}

function editedAt(user: UserProfile): number {
  const value = user.updatedAt || user.createdAt;
  const parsed = value ? Date.parse(value) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function hasValue(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

/**
 * Elige el registro canónico entre dos cuentas duplicadas (mismo correo normalizado).
 * No suma ni transfiere BeeCoins: conserva el saldo del registro canónico.
 */
function pickCanonicalUser(current: UserProfile, incoming: UserProfile, activeUserId?: string): UserProfile {
  const currentIsActive = !!activeUserId && current.id === activeUserId;
  const incomingIsActive = !!activeUserId && incoming.id === activeUserId;
  if (currentIsActive !== incomingIsActive) return currentIsActive ? current : incoming;

  const currentVerified = !!current.isEmailVerified;
  const incomingVerified = !!incoming.isEmailVerified;
  if (currentVerified !== incomingVerified) return currentVerified ? current : incoming;

  const timeDiff = editedAt(incoming) - editedAt(current);
  if (timeDiff !== 0) return timeDiff > 0 ? incoming : current;

  // Estabilidad: conserva el existente.
  return current;
}

function mergeMissingFields(canonical: UserProfile, other: UserProfile): UserProfile {
  const merged: Record<string, unknown> = { ...(canonical as unknown as Record<string, unknown>) };
  const otherRecord = other as unknown as Record<string, unknown>;
  for (const key of Object.keys(otherRecord)) {
    if (!hasValue(merged[key]) && hasValue(otherRecord[key])) {
      merged[key] = otherRecord[key];
    }
  }
  // Nunca mezclar saldos/sesión sensible desde un duplicado.
  merged.id = canonical.id;
  merged.beeCoins = canonical.beeCoins;
  merged.isEmailVerified = canonical.isEmailVerified;
  merged.verificationToken = canonical.verificationToken;
  merged.verificationTokenExpiresAt = canonical.verificationTokenExpiresAt;
  return merged as unknown as UserProfile;
}

/**
 * Une listas de usuarios de localStorage y Supabase sin perder cuentas nuevas.
 * Gana la versión con `updatedAt` más reciente; a falta de marca de tiempo,
 * gana la del snapshot remoto para que un dispositivo nuevo vea los cambios.
 */
export function mergeUserLists(
  local: UserProfile[],
  remote: UserProfile[],
  activeUserId?: string
): UserProfile[] {
  const byId = new Map<string, UserProfile>();

  for (const user of [...(local || []), ...(remote || [])]) {
    if (!user?.id) continue;
    const current = byId.get(user.id);
    if (!current) {
      byId.set(user.id, user);
      continue;
    }
    // Misma cuenta (mismo id): gana la más reciente.
    byId.set(
      user.id,
      editedAt(user) >= editedAt(current) ? { ...current, ...user } : { ...user, ...current }
    );
  }

  // La sesión activa solo aporta campos que el remoto aún no tiene (por ejemplo,
  // un avatar recién cargado). Nunca debe revivir isEmailVerified/token/saldo
  // locales desactualizados: eso permitiría acreditar dos veces los 10 BeeCoins.
  if (activeUserId) {
    const activeLocal = (local || []).find((u) => u.id === activeUserId);
    const mergedActive = byId.get(activeUserId);
    if (activeLocal && mergedActive) {
      const mergedRecord = mergedActive as unknown as Record<string, unknown>;
      const localRecord = activeLocal as unknown as Record<string, unknown>;
      const patch: Record<string, unknown> = {};
      Object.keys(localRecord).forEach((key) => {
        if (mergedRecord[key] === undefined || mergedRecord[key] === null) {
          patch[key] = localRecord[key];
        }
      });
      byId.set(activeUserId, { ...mergedActive, ...patch } as UserProfile);
    }
  }

  // Blindaje anti-duplicados: colapsar cuentas con distinto id pero mismo correo normalizado.
  const byEmail = new Map<string, UserProfile>();
  const noEmail: UserProfile[] = [];
  for (const user of byId.values()) {
    const email = normalizeEmail(user.email);
    if (!email) {
      noEmail.push(user);
      continue;
    }
    const existing = byEmail.get(email);
    if (!existing) {
      byEmail.set(email, user);
      continue;
    }
    const canonical = pickCanonicalUser(existing, user, activeUserId);
    const other = canonical.id === existing.id ? user : existing;
    byEmail.set(email, mergeMissingFields(canonical, other));
  }

  return [...noEmail, ...Array.from(byEmail.values())];
}

/** Une recargas por id; la versión remota/entrante actualiza a la local. */
export function mergeRechargeLists(
  local: BeeCoinRechargeRequest[],
  remote: BeeCoinRechargeRequest[]
): BeeCoinRechargeRequest[] {
  const byId = new Map<string, BeeCoinRechargeRequest>();
  for (const request of [...(local || []), ...(remote || [])]) {
    if (!request?.id) continue;
    byId.set(request.id, { ...byId.get(request.id), ...request });
  }
  return Array.from(byId.values());
}

/**
 * Une listas genéricas con `id` (citas, pedidos, acciones de Telegram).
 * La versión entrante/remota gana para el mismo id, de modo que una decisión
 * tomada en Telegram se refleje por encima del estado local desactualizado.
 */
export function mergeRecordsById<T extends { id: string }>(
  local: T[],
  remote: T[]
): T[] {
  const byId = new Map<string, T>();
  for (const record of [...(local || []), ...(remote || [])]) {
    if (!record?.id) continue;
    byId.set(record.id, { ...byId.get(record.id), ...record });
  }
  return Array.from(byId.values());
}

/**
 * Igual que mergeRecordsById pero respeta `updatedAt`, necesario para citas y
 * pedidos: una decisión de Telegram en otro dispositivo debe ganar sobre un
 * estado local antiguo que todavía diga "pendiente".
 */
export function mergeTimedRecordsById<
  T extends { id: string; createdAt?: string; updatedAt?: string }
>(local: T[], remote: T[]): T[] {
  const byId = new Map<string, T>();
  const timeOf = (record: T): number => {
    const value = record.updatedAt || record.createdAt;
    const parsed = value ? Date.parse(value) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  };
  for (const record of [...(local || []), ...(remote || [])]) {
    if (!record?.id) continue;
    const current = byId.get(record.id);
    if (!current) {
      byId.set(record.id, record);
      continue;
    }
    byId.set(
      record.id,
      timeOf(record) >= timeOf(current) ? { ...current, ...record } : { ...record, ...current }
    );
  }
  return Array.from(byId.values());
}
