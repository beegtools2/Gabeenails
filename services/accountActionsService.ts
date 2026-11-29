export interface ServerAccountResult {
  success: boolean;
  /** El servidor no tiene Supabase: el cliente puede aplicar su lógica local. */
  localFallback?: boolean;
  error?: string;
  message?: string;
  user?: any;
  alreadyVerified?: boolean;
}

async function post(path: string, payload: Record<string, unknown>): Promise<ServerAccountResult> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data: ServerAccountResult = await response.json().catch(() => ({}));
  if (!response.ok && !data.error) {
    data.error = `Error del servidor (${response.status}) al procesar la acción de cuenta.`;
  }
  return data;
}

/** Canjea el token del correo y acredita los 10 BeeCoins en el servidor. */
export function verifyAccountOnServer(token: string): Promise<ServerAccountResult> {
  return post('/api/account/verify', { token });
}

/** Cambia la contraseña y la persiste en Supabase desde el servidor. */
export function resetPasswordOnServer(
  token: string,
  newPassword: string
): Promise<ServerAccountResult> {
  return post('/api/account/reset-password', { token, newPassword });
}
