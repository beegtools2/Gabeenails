import type { ApiRequest, ApiResponse } from '../../server/http.ts';
import { methodNotAllowed, sendHandlerError } from '../../server/http.ts';
import { handleResetPassword } from '../../server/accountActions.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      methodNotAllowed(res, 'POST');
      return;
    }
    await handleResetPassword(req, res);
  } catch (err) {
    sendHandlerError(res, err, 'No se pudo actualizar la contraseña.');
  }
}
