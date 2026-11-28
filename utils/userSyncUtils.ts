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
