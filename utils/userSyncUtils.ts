import { BeeCoinRechargeRequest, UserProfile } from '../types';

/** Marca un perfil como recién modificado para poder resolver conflictos entre dispositivos. */
export function touchUser<T extends UserProfile>(user: T): T {
  return { ...user, updatedAt: new Date().toISOString() };
}

function editedAt(user: UserProfile): number {
  const value = user.updatedAt || user.createdAt;
  const parsed = value ? Date.parse(value) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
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
    byId.set(
      user.id,
      editedAt(user) >= editedAt(current) ? { ...current, ...user } : { ...user, ...current }
    );
  }

  // La sesión activa conserva los campos locales que aún no se han sincronizado
  // (por ejemplo, un avatar recién cargado), pero no primi su saldo desactualizado.
  if (activeUserId) {
    const activeLocal = (local || []).find((u) => u.id === activeUserId);
    const mergedActive = byId.get(activeUserId);
    if (activeLocal && mergedActive) {
      byId.set(activeUserId, {
        ...mergedActive,
        ...activeLocal,
        beeCoins: mergedActive.beeCoins,
        visitsCount: mergedActive.visitsCount,
        stampsCount: mergedActive.stampsCount,
        isVip: mergedActive.isVip,
      });
    }
  }

  return Array.from(byId.values());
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
