import type { ApiRequest, ApiResponse } from '../server/http';
import { methodNotAllowed, sendHandlerError } from '../server/http';
import { handleSendVerification } from '../server/emailHandlers';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      methodNotAllowed(res, 'POST');
      return;
    }
    await handleSendVerification(req, res);
  } catch (err) {
    sendHandlerError(res, err, 'No se pudo procesar el correo de verificación.');
  }
}
