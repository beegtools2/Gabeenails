/// <reference types="node" />
/**
 * Acciones de cuenta ejecutadas en el servidor para que el regalo de 10
 * BeeCoins y el cambio de contraseña sean idempotentes y persistentes en
 * Supabase, no solo en el navegador que abrió el enlace.
 */
import type { ApiRequest, ApiResponse } from './http.ts';
import { readJsonBody, sendJson } from './http.ts';
import {
  isSupabaseStateConfigured,
  mutateSiteState,
  type SiteStateData,
} from './supabaseState.ts';

function asArray<T = any>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function nowIso(): string {
  return new Date().toISOString();
}

function respondNoSupabase(res: ApiResponse, action: string): void {
  sendJson(res, 200, {
    success: false,
    localFallback: true,
    error:
      `Supabase no está configurado en el servidor; no se puede ${action} de forma centralizada. ` +
      'Define SUPABASE_URL (o VITE_SUPABASE_URL) y una key de Supabase en Vercel.',
  });
}

/**
 * POST /api/account/verify  { token }
 * Consume el token del correo y acredita los 10 BeeCoins una sola vez.
 */
export async function handleVerifyAccount(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const { data: body } = await readJsonBody(req);
    const token = String(body?.token || '').trim();
    if (!token) {
      sendJson(res, 400, { success: false, error: 'Falta el token de verificación.' });
      return;
    }
    if (!isSupabaseStateConfigured()) {
      respondNoSupabase(res, 'verificar la cuenta');
      return;
    }

    const outcome: {
      current:
        | { status: 'ok'; message: string; user: any; alreadyVerified: boolean }
        | { status: 'error'; error: string }
        | null;
    } = { current: null };

    const result = await mutateSiteState((state: SiteStateData) => {
      const consumed: Record<string, number> =
        state.consumedVerificationTokens && typeof state.consumedVerificationTokens === 'object'
          ? state.consumedVerificationTokens
          : {};
      if (consumed[token]) {
        outcome.current = {
          status: 'error',
          error: 'Este enlace de verificación ya fue utilizado.',
        };
        return state;
      }

      const deletedIds: string[] = asArray<string>(state.deletedUserIds);
      const users = asArray<any>(state.allUsers);
      const target = users.find(
        (user) =>
          !deletedIds.includes(user?.id) &&
          typeof user?.verificationToken === 'string' &&
          user.verificationToken.trim() === token
      );

      if (!target) {
        outcome.current = { status: 'error', error: 'Este enlace de verificación no es válido.' };
        return state;
      }

      const expiresAt = target.verificationTokenExpiresAt;
      if (typeof expiresAt === 'number' && Date.now() > expiresAt) {
        outcome.current = {
          status: 'error',
          error: 'El enlace de verificación ha expirado. Solicita uno nuevo desde tu perfil.',
        };
        return state;
      }

      const updatedUser = {
        ...target,
        isEmailVerified: true,
        beeCoins: target.isEmailVerified ? target.beeCoins || 0 : (target.beeCoins || 0) + 10,
        verificationToken: undefined,
        verificationTokenExpiresAt: undefined,
        updatedAt: nowIso(),
      };

      state.allUsers = users.map((user) => (user === target ? updatedUser : user));
      state.consumedVerificationTokens = { ...consumed, [token]: Date.now() };

      outcome.current = {
        status: 'ok',
        alreadyVerified: Boolean(target.isEmailVerified),
        user: updatedUser,
        message: target.isEmailVerified
          ? 'Tu cuenta ya se encuentra verificada previamente ✔'
          : '¡Cuenta verificada con éxito! Has ganado 10 BeeCoins',
      };
      return state;
    });

    if (!result.ok) {
      sendJson(res, 200, { success: false, error: result.error || 'No se pudo verificar la cuenta.' });
      return;
    }
    const verificationOutcome = outcome.current;
    if (!verificationOutcome || verificationOutcome.status === 'error') {
      // No hubo escritura: el error se devuelve tal cual, sin status 500 opaco.
      sendJson(res, 400, {
        success: false,
        error:
          verificationOutcome?.status === 'error'
            ? verificationOutcome.error
            : 'Este enlace de verificación no es válido.',
      });
      return;
    }

    sendJson(res, 200, {
      success: true,
      alreadyVerified: verificationOutcome.alreadyVerified,
      message: verificationOutcome.message,
      user: verificationOutcome.user,
    });
  } catch (err: any) {
    console.error('[Cuenta · Verificación] Excepción:', err);
    sendJson(res, 200, {
      success: false,
      error: err?.message || 'No se pudo verificar la cuenta.',
    });
  }
}

/**
 * POST /api/account/reset-password  { token, newPassword }
 * Valida el token de recuperación y guarda la contraseña en Supabase.
 */
export async function handleResetPassword(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const { data: body } = await readJsonBody(req);
    const token = String(body?.token || '').trim();
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!token) {
      sendJson(res, 400, { success: false, error: 'Ingresa el token de recuperación.' });
      return;
    }
    if (newPassword.length < 8) {
      sendJson(res, 400, {
        success: false,
        error: 'La contraseña debe tener al menos 8 caracteres.',
      });
      return;
    }
    if (!isSupabaseStateConfigured()) {
      respondNoSupabase(res, 'actualizar la contraseña');
      return;
    }

    const outcome: {
      current: { status: 'ok'; user: any } | { status: 'error'; error: string } | null;
    } = { current: null };

    const result = await mutateSiteState((state: SiteStateData) => {
      const tokens: Record<string, any> =
        state.passwordResetTokens && typeof state.passwordResetTokens === 'object'
          ? state.passwordResetTokens
          : {};
      const entry = tokens[token];
      if (!entry || Number(entry.expires) <= Date.now()) {
        outcome.current = {
          status: 'error',
          error: 'El enlace de recuperación no es válido o ya expiró. Solicita uno nuevo.',
        };
        return state;
      }

      const email = String(entry.email || '')
        .trim()
        .toLowerCase();
      const deletedIds: string[] = asArray<string>(state.deletedUserIds);
      const users = asArray<any>(state.allUsers);
      const target = users.find(
        (user) =>
          !deletedIds.includes(user?.id) &&
          String(user?.email || '')
            .trim()
            .toLowerCase() === email
      );

      if (!target) {
        outcome.current = {
          status: 'error',
          error: 'No encontramos la cuenta asociada a este enlace.',
        };
        return state;
      }

      const updatedUser = { ...target, password: newPassword, updatedAt: nowIso() };
      state.allUsers = users.map((user) => (user === target ? updatedUser : user));
      // Tombstone: expires = 0 evita que un merge reviva el token.
      state.passwordResetTokens = { ...tokens, [token]: { ...entry, expires: 0 } };

      outcome.current = { status: 'ok', user: updatedUser };
      return state;
    });

    if (!result.ok) {
      sendJson(res, 200, {
        success: false,
        error: result.error || 'No se pudo actualizar la contraseña.',
      });
      return;
    }
    const resetOutcome = outcome.current;
    if (!resetOutcome || resetOutcome.status === 'error') {
      sendJson(res, 400, {
        success: false,
        error:
          resetOutcome?.status === 'error' ? resetOutcome.error : 'Token de recuperación inválido.',
      });
      return;
    }

    sendJson(res, 200, {
      success: true,
      message: 'Tu contraseña fue actualizada correctamente.',
      user: resetOutcome.user,
    });
  } catch (err: any) {
    console.error('[Cuenta · Reset] Excepción:', err);
    sendJson(res, 200, {
      success: false,
      error: err?.message || 'No se pudo actualizar la contraseña.',
    });
  }
}
