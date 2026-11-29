/// <reference types="node" />
import { Resend } from 'resend';
import type { ApiRequest, ApiResponse } from './http.ts';
import { readJsonBody, sendJson } from './http.ts';
import { isSupabaseStateConfigured, mutateSiteState } from './supabaseState.ts';

const LIBRO_MAX_BODY_BYTES = 30 * 1024 * 1024;
const LIBRO_FROM_EMAIL_FALLBACK = 'Gabee Studio <onboarding@resend.dev>';
const LIBRO_COMPANY_EMAIL_FALLBACK = 'beeg.tools@gmail.com';

/** Primera variable de entorno no vacía; permite keys específicas con fallback genérico. */
function firstEnv(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return '';
}

const escHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function buildLibroConstanciaHtml(data: any): string {
  // Todas las filas comparten el mismo estilo: ancho automático, salto de línea
  // natural y alineación a la izquierda. Así "DOMICILIO EN LIMA" no se apila
  // letra por letra ni se desplaza respecto a los demás valores de la columna.
  const row = (label: string, value: unknown) => `
    <tr>
      <td valign="top" style="padding:9px 12px; border-bottom:1px solid #E8DEC9; font-family:'Cinzel',Georgia,serif; font-size:11px; font-weight:700; letter-spacing:0.5px; color:#8C6B1C; text-transform:uppercase; vertical-align:top; white-space:normal;">${escHtml(label)}</td>
      <td valign="top" style="width:auto; padding:9px 12px; border-bottom:1px solid #E8DEC9; font-family:'Marcellus',Georgia,serif; font-size:13px; line-height:1.55; color:#5D3704; vertical-align:top; text-align:left; white-space:normal; word-break:normal; overflow-wrap:break-word;">${escHtml(value) || '—'}</td>
    </tr>`;

  const attachments = Array.isArray(data.attachments) ? data.attachments : [];
  const evidencia = attachments.length
    ? attachments.map((a: any) => escHtml(a.filename)).join(', ')
    : 'Ninguna';

  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  const patternUrl = `${appUrl}/assets/aistudio/Inicio_5d3704_dd6e8988.png`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Constancia de Reclamación · Gabee Studio</title>
</head>
<body style="margin:0; padding:32px 14px; background-color:#FAF7F2; font-family:'Marcellus',Georgia,'Times New Roman',serif; color:#5D3704;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%; border-collapse:collapse;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px; margin:0 auto; background-color:#FFFFFF; border-radius:20px; overflow:hidden; border:1px solid #E8DEC9; box-shadow:0 10px 30px rgba(93,55,4,0.08);">

          <tr>
            <td style="background-color:#5D3704; background-image:url('${patternUrl}'); background-repeat:repeat; background-position:center; background-size:180px auto; padding:36px 24px; text-align:center; border-bottom:2px solid #D4AF37;">
              <div style="background-color:rgba(43,24,2,0.72); display:inline-block; padding:16px 28px; border-radius:14px; border:1px solid rgba(212,175,55,0.55);">
                <h1 style="margin:0; font-family:'Cinzel',Georgia,serif; font-size:22px; font-weight:700; letter-spacing:3px; color:#FFFFFF; text-transform:uppercase;">GABEE STUDIO</h1>
                <p style="margin:6px 0 0; font-family:'Cinzel',Georgia,serif; font-size:11px; letter-spacing:2px; color:#E5C27A;">✦ LIBRO DE RECLAMACIONES VIRTUAL ✦</p>
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:34px 30px 24px;">
              <h2 style="margin:0 0 8px; font-family:'Cinzel',Georgia,serif; font-size:19px; font-weight:700; color:#5D3704;">Constancia de ${escHtml(data.claimType) === 'queja' ? 'Queja' : 'Reclamación'}</h2>
              <p style="margin:0 0 22px; font-size:13.5px; line-height:1.65; color:#5D3704;">
                Estimada <strong>${escHtml(data.consumerName)}</strong>: hemos registrado tu ${escHtml(data.claimType) === 'queja' ? 'queja' : 'reclamo'} en el Libro de Reclamaciones de <strong>BEETOOLS E.I.R.L. (RUC: 20614757257)</strong>. Conforme a la Ley N° 29571, el plazo máximo legal es de hasta 15 días hábiles; sin embargo, haremos todo lo posible por contactarnos antes contigo, por eso debes estar atenta a tu correo.
              </p>

              <div style="background-color:#FAF4EB; border:1px solid #D4AF37; border-radius:12px; padding:14px 18px; margin-bottom:22px; text-align:center;">
                <span style="display:block; font-family:'Cinzel',Georgia,serif; font-size:10px; font-weight:700; letter-spacing:1.5px; color:#8C6B1C; text-transform:uppercase;">Código de la reclamación</span>
                <strong style="display:block; font-family:'Cinzel',Georgia,serif; font-size:20px; letter-spacing:1px; color:#5D3704; margin-top:4px;">${escHtml(data.code)}</strong>
              </div>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%; border-collapse:collapse; border-top:1px solid #E8DEC9;">
                ${row('Tipo de requerimiento', data.claimType === 'queja' ? 'Queja' : 'Reclamo')}
                ${row('Código de Servicio / Pedido', data.serviceCode)}
                ${row('Nombres y apellidos', data.consumerName)}
                ${row('Documento', `${data.docType} ${data.docNumber}`)}
                ${row('Correo electrónico', data.email)}
                ${row('Teléfono / WhatsApp', data.phone)}
                ${row('Domicilio en Lima', data.address)}
                ${row('Servicio contratado', data.serviceContracted)}
                ${row('Monto reclamado (S/.)', data.amount ? `S/. ${data.amount}` : '—')}
                ${row('Detalle del reclamo o queja', data.detail)}
                ${row('Pedido concreto del consumidor', data.order)}
                ${row('Fotos / evidencias adjuntas', evidencia)}
              </table>

              <p style="margin:22px 0 0; padding-top:18px; border-top:1px solid #E8DEC9; font-size:11.5px; line-height:1.6; color:#8C7A6B;">
                Este correo es la constancia automática de registro. Conserva el código para dar seguimiento a tu caso. Las imágenes adjuntas forman parte del registro de evidencia.
              </p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#FAF7F2; border-top:1px solid #E8DEC9; padding:22px 18px; text-align:center;">
              <span style="display:block; font-family:'Cinzel',Georgia,serif; font-size:11px; letter-spacing:1.5px; font-weight:700; color:#5D3704;">✦ GABEE STUDIO · JESÚS MARÍA, LIMA, PERÚ ✦</span>
              <span style="display:block; font-size:11px; color:#8C6B1C; margin-top:8px;">beeg.tools@gmail.com · @gabeenailsart</span>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Registro persistente del Libro: nunca guarda el base64 de las evidencias. */
function buildLibroRecord(data: any): Record<string, any> {
  const attachments = Array.isArray(data.attachments) ? data.attachments : [];
  const createdAt =
    typeof data.createdAt === 'string' && data.createdAt
      ? data.createdAt
      : new Date().toISOString();
  return {
    id:
      String(data.recordId || '') ||
      `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code: String(data.code || ''),
    consumerName: String(data.consumerName || ''),
    docType: String(data.docType || 'DNI'),
    docNumber: String(data.docNumber || ''),
    email: String(data.email || ''),
    phone: String(data.phone || ''),
    address: String(data.address || ''),
    claimType: data.claimType === 'queja' ? 'queja' : 'reclamo',
    serviceContracted: String(data.serviceContracted || ''),
    serviceCode: String(data.serviceCode || ''),
    amount: String(data.amount || ''),
    detail: String(data.detail || ''),
    order: String(data.order || ''),
    attachments: attachments.map((attachment: any) => ({
      filename: String(attachment?.filename || 'evidencia.jpg'),
      contentType: String(attachment?.contentType || 'image/jpeg'),
    })),
    createdAt,
    updatedAt: new Date().toISOString(),
  };
}

export async function handleSendVerification(req: ApiRequest, res: ApiResponse): Promise<void> {
  let parsed: any = {};
  try {
    parsed = (await readJsonBody(req)).data;
  } catch (err: any) {
    sendJson(res, 400, { success: false, error: err?.message || 'Cuerpo de petición inválido.' });
    return;
  }
  try {
          const { email, verifyUrl, name, html } = parsed;

          if (!email || !verifyUrl) {
            sendJson(res, 400, { success: false, error: 'Faltan parámetros obligatorios (email, verifyUrl)' });
            return;
          }

          // ── VERIFICACIÓN DE CUENTA ─────────────────────────────────────
          // Usa su key dedicada y, si no existe, la key genérica RESEND_API_KEY.
          const verificationApiKey = firstEnv('RESEND_VERIFICATION_API_KEY', 'RESEND_API_KEY');

          if (!verificationApiKey) {
            console.error('[Resend · Verificación] No hay API key de Resend en el servidor.');
            sendJson(res, 200, {
              success: false,
              error: 'El correo de verificación no está configurado en el servidor (RESEND_VERIFICATION_API_KEY o RESEND_API_KEY). Contacta a la administración.',
              verifyUrl: undefined,
            });
            return;
          }

          const verificationResend = new Resend(verificationApiKey);
          const verificationFromEmail =
            firstEnv('RESEND_VERIFICATION_FROM_EMAIL', 'RESEND_FROM_EMAIL') ||
            'Gabee Studio <onboarding@resend.dev>';
          const appUrl = process.env.APP_URL || 'http://localhost:3000';
          const patternUrl = `${appUrl}/assets/aistudio/Inicio_5d3704_dd6e8988.png`;

          const emailResult = await verificationResend.emails.send({
            from: verificationFromEmail,
            to: [email],
            subject: '✦ Confirma tu cuenta en Gabee Studio y reclama 10 BeeCoins ✦',
            html: html || `
              <!DOCTYPE html>
              <html lang="es">
              <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <link rel="preconnect" href="https://fonts.googleapis.com">
                <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
                <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Marcellus&display=swap" rel="stylesheet">
              </head>
              <body style="margin: 0; padding: 32px 14px; background-color: #FAF7F2; font-family: 'Marcellus', Georgia, 'Times New Roman', serif; color: #5D3704;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td align="center">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; margin: 0 auto; background-color: #FFFFFF; border-radius: 20px; overflow: hidden; border: 1px solid #E8DEC9; box-shadow: 0 10px 30px rgba(93, 55, 4, 0.08);">
                        
                        <!-- Cabecera con Patrón de Abejitas Corporativo -->
                        <tr>
                          <td style="background-color: #5D3704; background-image: url('${patternUrl}'); background-repeat: repeat; background-position: center; background-size: 180px auto; padding: 44px 24px; text-align: center; border-bottom: 2px solid #D4AF37;">
                            <div style="background-color: rgba(43, 24, 2, 0.72); display: inline-block; padding: 18px 30px; border-radius: 14px; border: 1px solid rgba(212, 175, 55, 0.55); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);">
                              <h1 style="margin: 0; font-family: 'Cinzel', 'Times New Roman', Georgia, serif; font-size: 24px; font-weight: 700; letter-spacing: 3px; color: #FFFFFF; text-transform: uppercase;">
                                GABEE STUDIO
                              </h1>
                              <p style="margin: 6px 0 0 0; font-family: 'Cinzel', 'Times New Roman', Georgia, serif; font-size: 11px; letter-spacing: 2px; color: #E5C27A; text-transform: none;">
                                ✦ VERIFICACIÓN DE CUENTA ✦
                              </p>
                            </div>
                          </td>
                        </tr>

                        <!-- Cuerpo del Mensaje -->
                        <tr>
                          <td style="padding: 40px 34px 32px 34px;">
                            <h2 style="margin: 0 0 16px 0; font-family: 'Cinzel', 'Times New Roman', Georgia, serif; font-size: 20px; font-weight: 700; color: #5D3704; letter-spacing: 0.5px;">
                              ¡Hola, ${name || 'hermosa'}! ✨
                            </h2>
                            <p style="margin: 0 0 22px 0; font-family: 'Marcellus', Georgia, serif; font-size: 14.5px; line-height: 1.65; color: #5D3704;">
                              Gracias por formar parte de nuestra comunidad de clientas consentidas en <strong>Gabee Studio</strong>. Estás a un solo paso de verificar tu cuenta de manera oficial y activar todos tus beneficios VIP.
                            </p>

                            <!-- Tarjeta de Regalo de Bienvenida: 10 BeeCoins -->
                            <div style="background-color: #FAF4EB; border: 1px solid #D4AF37; border-radius: 14px; padding: 22px 24px; margin: 26px 0; text-align: center; box-shadow: 0 2px 10px rgba(212, 175, 55, 0.12);">
                              <div style="font-family: 'Cinzel', 'Times New Roman', Georgia, serif; font-size: 12.5px; font-weight: 700; letter-spacing: 1.5px; color: #8C6B1C; text-transform: uppercase; margin-bottom: 6px;">
                                🎁 REGALO ESPECIAL DE BIENVENIDA
                              </div>
                              <p style="margin: 0; font-family: 'Marcellus', Georgia, serif; font-size: 13.5px; line-height: 1.55; color: #5D3704;">
                                Al confirmar tu cuenta desde este correo, se acreditarán automáticamente <strong>10 BeeCoins</strong> de regalo directo en tu monedero virtual.
                              </p>
                            </div>

                            <!-- Botón Estilizado: Marrón Claro Cálido con Borde Dorado -->
                            <div style="text-align: center; margin: 34px 0;">
                              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                                <tr>
                                  <td align="center" style="border-radius: 10px; background-color: #7C5329; border: 1px solid #D4AF37; box-shadow: 0 4px 16px rgba(93, 55, 4, 0.28), 0 0 12px rgba(212, 175, 55, 0.25);">
                                    <a href="${verifyUrl}" target="_blank" style="display: inline-block; padding: 16px 36px; font-family: 'Cinzel', 'Times New Roman', Georgia, serif; font-size: 13px; font-weight: 700; color: #FFF7ED !important; text-decoration: none; letter-spacing: 1.5px; text-transform: uppercase; border-radius: 10px; background: linear-gradient(180deg, #8C6339 0%, #734B22 100%);">
                                      VERIFICAR MI CUENTA
                                    </a>
                                  </td>
                                </tr>
                              </table>
                            </div>

                            <!-- Enlace de Respaldo Ordenado -->
                            <div style="margin-top: 30px; padding-top: 22px; border-top: 1px solid #E8DEC9;">
                              <p style="margin: 0 0 8px 0; font-family: 'Marcellus', Georgia, serif; font-size: 12px; color: #8C7A6B; line-height: 1.5;">
                                Si tienes algún inconveniente al hacer clic en el botón, copia y pega el siguiente enlace de confirmación en tu navegador:
                              </p>
                              <div style="background-color: #FAF4EB; border: 1px dashed rgba(212, 175, 55, 0.55); border-radius: 8px; padding: 11px 14px; word-break: break-all;">
                                <a href="${verifyUrl}" target="_blank" style="font-family: 'Marcellus', Georgia, serif; font-size: 11.5px; color: #8C6B1C; text-decoration: underline; line-height: 1.4;">
                                  ${verifyUrl}
                                </a>
                              </div>
                            </div>
                          </td>
                        </tr>

                        <!-- Pie de Página -->
                        <tr>
                          <td style="background-color: #FAF7F2; border-top: 1px solid #E8DEC9; padding: 24px 18px; text-align: center;">
                            <span style="display: block; font-family: 'Cinzel', 'Times New Roman', Georgia, serif; font-size: 11px; letter-spacing: 1.5px; font-weight: 700; color: #5D3704; margin-bottom: 10px;">
                              ✦ GABEE STUDIO · JESÚS MARÍA, LIMA, PERÚ ✦
                            </span>
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 0 auto; border-collapse: collapse;">
                              <tr>
                                <td style="vertical-align: middle; padding-right: 10px; font-family: 'Marcellus', Georgia, serif; font-size: 11px; letter-spacing: 0.5px; color: #8C6B1C;">
                                  <a href="https://www.instagram.com/gabeenailsart" target="_blank" style="color: #8C6B1C; text-decoration: none; font-family: 'Marcellus', Georgia, serif; font-size: 11px;">@gabeenailsart</a>
                                </td>
                                <td style="vertical-align: middle; padding: 0 3px;">
                                  <a href="https://www.youtube.com/@gabeenailsart" target="_blank" style="text-decoration: none;">
                                    <img src="https://img.icons8.com/ios-filled/100/C5A059/youtube-play.png" width="22" height="22" alt="YouTube" style="display: block; width: 22px; height: 22px; border: 0; outline: none;" />
                                  </a>
                                </td>
                                <td style="vertical-align: middle; padding: 0 3px;">
                                  <a href="https://www.facebook.com/gabeenailsart" target="_blank" style="text-decoration: none;">
                                    <img src="https://img.icons8.com/ios-filled/100/C5A059/facebook-new.png" width="22" height="22" alt="Facebook" style="display: block; width: 22px; height: 22px; border: 0; outline: none;" />
                                  </a>
                                </td>
                                <td style="vertical-align: middle; padding: 0 3px;">
                                  <a href="https://www.instagram.com/gabeenailsart" target="_blank" style="text-decoration: none;">
                                    <img src="https://img.icons8.com/ios-filled/100/C5A059/instagram-new.png" width="22" height="22" alt="Instagram" style="display: block; width: 22px; height: 22px; border: 0; outline: none;" />
                                  </a>
                                </td>
                                <td style="vertical-align: middle; padding: 0 3px;">
                                  <a href="https://www.threads.net/@gabeenailsart" target="_blank" style="text-decoration: none;">
                                    <img src="https://img.icons8.com/ios-filled/100/C5A059/threads.png" width="22" height="22" alt="Threads" style="display: block; width: 22px; height: 22px; border: 0; outline: none;" />
                                  </a>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>

                      </table>
                    </td>
                  </tr>
                </table>
              </body>
              </html>
            `,
          });

          if (emailResult.error) {
            console.error('[Resend · Verificación] Error:', emailResult.error);
            sendJson(res, 400, {
              success: false,
              error: emailResult.error.message || 'No se pudo entregar el correo de verificación.',
            });
            return;
          }

          console.log('[Resend · Verificación] Enviado a:', email, 'ID:', emailResult.data?.id);
          sendJson(res, 200, { success: true, id: emailResult.data?.id });
        } catch (err: any) {
          console.error('[Resend · Verificación] Excepción:', err);
          sendJson(res, 200, {
            success: false,
            error: err?.message || 'No se pudo procesar el envío del correo de verificación.',
          });
        }
}

export async function handleSendPasswordReset(req: ApiRequest, res: ApiResponse): Promise<void> {
  let parsed: any = {};
  try {
    parsed = (await readJsonBody(req)).data;
  } catch (err: any) {
    sendJson(res, 400, { success: false, error: err?.message || 'Cuerpo de petición inválido.' });
    return;
  }
  try {
          const { email, resetUrl, name, html } = parsed;
          if (!email || !resetUrl) {
            sendJson(res, 400, {
              success: false,
              error: 'Faltan parámetros obligatorios (email, resetUrl)',
            });
            return;
          }
          // ── RECUPERACIÓN DE CONTRASEÑA ─────────────────────────────────
          // Usa su key dedicada y, si no existe, la key genérica RESEND_API_KEY.
          const resetApiKey = firstEnv('RESEND_RESET_API_KEY', 'RESEND_API_KEY');
          if (!resetApiKey) {
            console.error('[Resend · Reset] No hay API key de Resend en el servidor.');
            sendJson(res, 200, {
              success: false,
              error: 'El correo de recuperación no está configurado en el servidor (RESEND_RESET_API_KEY o RESEND_API_KEY). Contacta a la administración.',
              resetUrl: undefined,
            });
            return;
          }
          const resetResend = new Resend(resetApiKey);
          // Remitente exclusivo del flujo de recuperación, con fallback genérico.
          const resetFromEmail =
            firstEnv('RESEND_RESET_FROM_EMAIL', 'RESEND_FROM_EMAIL') ||
            'Gabee Studio <onboarding@resend.dev>';
          if (!firstEnv('RESEND_RESET_FROM_EMAIL', 'RESEND_FROM_EMAIL')) {
            console.warn(
              '[Resend · Reset] Usando remitente de pruebas onboarding@resend.dev. ' +
                'Define RESEND_RESET_FROM_EMAIL para entregar a correos de clientas.'
            );
          }
          const emailResult = await resetResend.emails.send({
            from: resetFromEmail,
            to: [email],
            subject: '✦ Restablece tu contraseña en Gabee Studio ✦',
            html: html || `<p>Restablece tu contraseña: <a href="${resetUrl}">${resetUrl}</a></p>`,
          });
          if (emailResult.error) {
            console.error('[Resend · Reset] Error:', emailResult.error);
            sendJson(res, 400, {
              success: false,
              error: emailResult.error.message || 'No se pudo entregar el correo de recuperación.',
            });
            return;
          }
          console.log('[Resend · Reset] Enviado a:', email, 'ID:', emailResult.data?.id);
          sendJson(res, 200, { success: true, id: emailResult.data?.id });
        } catch (err: any) {
          console.error('[Resend · Reset] Excepción:', err);
          sendJson(res, 200, {
            success: false,
            error: err?.message || 'No se pudo procesar el envío del correo de recuperación.',
          });
        }
}

export async function handleLibroReclamaciones(req: ApiRequest, res: ApiResponse): Promise<void> {
  const respond = (status: number, payload: object) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(payload));
  };
  let bodyData: any = {};
  let tooLarge = false;
  try {
    const parsedBody = await readJsonBody(req, LIBRO_MAX_BODY_BYTES);
    bodyData = parsedBody.data;
    tooLarge = parsedBody.tooLarge;
  } catch (err: any) {
    respond(400, { success: false, error: err?.message || 'Cuerpo de petición inválido.' });
    return;
  }
  if (tooLarge) {
    respond(413, { success: false, error: 'Las imágenes adjuntas son demasiado grandes (máximo 30 MB en total).' });
    return;
  }
      try {
        const data = bodyData;
        const required = ['code', 'serviceCode', 'consumerName', 'docNumber', 'email', 'detail'];
        const missing = required.filter((key) => !String(data[key] ?? '').trim());
        if (missing.length) {
          respond(400, { success: false, error: 'Faltan campos obligatorios: ' + missing.join(', ') });
          return;
        }

        // 0) Persistencia central ANTES del correo: si Resend falla, el reclamo
        // ya quedó registrado. El id lo genera el cliente para no duplicarlo al
        // fusionar el snapshot con localStorage.
        if (isSupabaseStateConfigured()) {
          const persisted = await mutateSiteState((state) => {
            const existing = Array.isArray(state.libroReclamaciones)
              ? state.libroReclamaciones
              : [];
            const record = buildLibroRecord(data);
            const index = existing.findIndex(
              (item: any) => item?.id === record.id || item?.code === record.code
            );
            const next = [...existing];
            if (index >= 0) next[index] = { ...next[index], ...record };
            else next.unshift(record);
            state.libroReclamaciones = next;
            return state;
          });
          if (!persisted.ok) {
            respond(200, {
              success: false,
              error: persisted.error || 'No se pudo guardar la reclamación en Supabase.',
              persisted: false,
              code: data.code,
            });
            return;
          }
        }

        // API key exclusiva del Libro, con fallback a la key genérica de Resend.
        const libroApiKey = firstEnv('RESEND_LIBRO_API_KEY', 'RESEND_API_KEY');
        if (!libroApiKey) {
          respond(200, {
            success: false,
            error: 'El Libro de Reclamaciones no está configurado en el servidor (RESEND_LIBRO_API_KEY o RESEND_API_KEY). Contacta a la administración.',
          });
          return;
        }
        const libroFromEmail =
          firstEnv('RESEND_LIBRO_FROM_EMAIL', 'RESEND_FROM_EMAIL') || LIBRO_FROM_EMAIL_FALLBACK;
        if (!firstEnv('RESEND_LIBRO_FROM_EMAIL', 'RESEND_FROM_EMAIL')) {
          console.warn(
            '[Resend · Libro] Usando remitente de pruebas onboarding@resend.dev. ' +
              'Define RESEND_LIBRO_FROM_EMAIL para entregar constancias a correos de clientas.'
          );
        }
        const libroResend = new Resend(libroApiKey);

        const rawAttachments = Array.isArray(data.attachments) ? data.attachments : [];
        const attachments = rawAttachments
          .filter((a: any) => a && typeof a.content === 'string' && a.content.length > 0)
          .slice(0, 5)
          .map((a: any) => ({
            filename: String(a.filename || 'evidencia.jpg').replace(/[^\w.\-()áéíóúÁÉÍÓÚñÑ ]/g, '_'),
            content: String(a.content).replace(/^data:[^;]+;base64,/, ''),
          }));

        const html = buildLibroConstanciaHtml({ ...data, attachments });

        // 1) Envío prioritario a la clienta (nunca se bloquea por la copia).
        const customerResult = await libroResend.emails.send({
          from: libroFromEmail,
          to: [String(data.email).trim()],
          subject: `Constancia de ${data.claimType === 'queja' ? 'Queja' : 'Reclamación'} ${data.code} · Gabee Studio`,
          html,
          ...(attachments.length ? { attachments } : {}),
        });

        if (customerResult.error) {
          console.error('[Resend · Libro] Error al enviar constancia a la clienta:', customerResult.error);
          respond(200, {
            success: false,
            error: customerResult.error.message || 'No se pudo enviar la constancia por correo.',
            persisted: isSupabaseStateConfigured(),
            code: data.code,
          });
          return;
        }

        // 2) Copia a la empresa: si falla, NO afecta el envío a la clienta.
        try {
          const companyTo = firstEnv('RESEND_LIBRO_COMPANY_EMAIL') || LIBRO_COMPANY_EMAIL_FALLBACK;
          const companyResult = await libroResend.emails.send({
            from: libroFromEmail,
            to: [companyTo],
            subject: `Nueva ${data.claimType === 'queja' ? 'queja' : 'reclamo'} ${data.code} · ${data.consumerName}`,
            html,
            ...(attachments.length ? { attachments } : {}),
          });
          if (companyResult.error) {
            console.warn('[Resend · Libro] Copia a empresa con error:', companyResult.error);
          }
        } catch (companyErr: any) {
          console.warn('[Resend · Libro] Copia a empresa omitida (no bloquea el envío a la clienta):', companyErr?.message || companyErr);
        }

        console.log('[Resend · Libro] Constancia enviada a:', data.email, '· Código:', data.code, '· ID:', customerResult.data?.id);
        respond(200, {
          success: true,
          id: customerResult.data?.id,
          code: data.code,
          persisted: isSupabaseStateConfigured(),
        });
      } catch (err: any) {
        console.error('[Resend · Libro] Excepción al procesar el envío:', err);
        respond(200, {
          success: false,
          error: err?.message || 'No se pudo registrar la reclamación. Intenta nuevamente.',
        });
      }
}
