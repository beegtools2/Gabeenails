import type { ApiRequest, ApiResponse } from '../../server/http.ts';
import { methodNotAllowed, sendHandlerError } from '../../server/http.ts';
import { handleLibroReclamaciones } from '../../server/emailHandlers.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      methodNotAllowed(res, 'POST');
      return;
    }
    await handleLibroReclamaciones(req, res);
  } catch (err) {
    sendHandlerError(res, err, 'No se pudo registrar la reclamación.');
  }
}
