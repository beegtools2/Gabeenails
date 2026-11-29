/* Prueba de humo temporal: simula Supabase, Resend y Telegram. */
const jsonResponse = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

let state: any = {
  allUsers: [
    {
      id: 'u1',
      email: 'clienta@test.com',
      firstName: 'Ana',
      beeCoins: 0,
      isEmailVerified: false,
      verificationToken: 'vtok_test',
      verificationTokenExpiresAt: Date.now() + 600000,
      createdAt: new Date().toISOString(),
    },
  ],
  passwordResetTokens: {
    prtest: { email: 'clienta@test.com', expires: Date.now() + 600000 },
  },
  consumedVerificationTokens: {},
  appointments: [
    { id: 'apt1', code: 'NS26_1', status: 'pending', depositPaid: false },
  ],
  storeOrders: [],
  rechargeRequests: [],
  telegramActions: [],
  libroReclamaciones: [],
  deletedUserIds: [],
};
let resendCalls = 0;

(globalThis as any).fetch = async (input: any, init: any = {}) => {
  const url = String(typeof input === 'string' ? input : input.url);
  const method = String(init.method || 'GET').toUpperCase();

  if (url.includes('/rest/v1/site_state')) {
    if (method === 'GET') return jsonResponse([{ data: state }]);
    if (method === 'POST') {
      const row = JSON.parse(init.body)[0];
      state = row.data;
      return jsonResponse(null, 201);
    }
  }
  if (url.includes('api.resend.com')) {
    resendCalls += 1;
    return jsonResponse({ id: 're_test' });
  }
  if (url.includes('api.telegram.org')) {
    if (url.includes('getWebhookInfo')) return jsonResponse({ ok: true, result: { url: '' } });
    if (url.includes('setWebhook')) return jsonResponse({ ok: true, result: true });
    if (url.includes('getUpdates')) return jsonResponse({ ok: true, result: [] });
    if (url.includes('sendMessage'))
      return jsonResponse({ ok: true, result: { message_id: 42, chat: { id: 123 } } });
    if (url.includes('answerCallbackQuery')) return jsonResponse({ ok: true, result: true });
    if (url.includes('editMessageText')) return jsonResponse({ ok: true, result: true });
  }
  throw new Error(`Fetch no simulado: ${method} ${url}`);
};

// Evita escribir en .telegram-state.json del repositorio.
process.env.VERCEL = '1';
process.env.SUPABASE_URL = 'https://mock.supabase.co';
process.env.SUPABASE_ANON_KEY = 'mock-key';
process.env.APP_URL = 'https://gabee.example';
process.env.TELEGRAM_BOT_TOKEN = 'mock-token';
process.env.TELEGRAM_CHAT_ID = '123';
process.env.RESEND_VERIFICATION_API_KEY = 're_mock';
process.env.RESEND_VERIFICATION_FROM_EMAIL = 'Gabee <hola@test.com>';
process.env.RESEND_RESET_API_KEY = 're_mock';
process.env.RESEND_RESET_FROM_EMAIL = 'Gabee <hola@test.com>';
process.env.RESEND_LIBRO_API_KEY = 're_mock';
process.env.RESEND_LIBRO_FROM_EMAIL = 'Gabee <hola@test.com>';
process.env.RESEND_LIBRO_COMPANY_EMAIL = 'empresa@test.com';

const makeRes = () => {
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: undefined as any,
    setHeader(key: string, value: string) {
      this.headers[key] = value;
    },
    end(payload: string) {
      this.body = JSON.parse(payload);
    },
  };
  return res;
};

const assert = (condition: boolean, label: string) => {
  if (!condition) throw new Error(`FALLÓ: ${label}`);
  console.log(`OK: ${label}`);
};

async function main() {
  const { handleVerifyAccount, handleResetPassword } = await import('../server/accountActions.ts');
  const { handleLibroReclamaciones } = await import('../server/emailHandlers.ts');
  const { getTelegramService } = await import('../server/telegram.ts');

  let res = makeRes();
  await handleVerifyAccount({ method: 'POST', body: { token: 'vtok_test' } } as any, res as any);
  assert(res.statusCode === 200 && res.body.success === true, 'verificación exitosa');
  assert(state.allUsers[0].beeCoins === 10, '10 BeeCoins acreditados una vez');
  assert(Boolean(state.consumedVerificationTokens.vtok_test), 'token de verificación consumido');

  res = makeRes();
  await handleVerifyAccount({ method: 'POST', body: { token: 'vtok_test' } } as any, res as any);
  assert(
    res.statusCode === 400 && res.body.error === 'Este enlace de verificación ya fue utilizado.',
    'reintento de verificación rechazado con error exacto'
  );
  assert(state.allUsers[0].beeCoins === 10, 'los BeeCoins no se duplican');

  res = makeRes();
  await handleResetPassword(
    { method: 'POST', body: { token: 'prtest', newPassword: 'claveNueva123' } } as any,
    res as any
  );
  assert(res.statusCode === 200 && res.body.success === true, 'reset de contraseña');
  assert(state.allUsers[0].password === 'claveNueva123', 'contraseña persistida en Supabase');
  assert(state.passwordResetTokens.prtest.expires === 0, 'token de reset inutilizado');

  res = makeRes();
  await handleLibroReclamaciones(
    {
      method: 'POST',
      body: {
        code: 'REC26_1234',
        recordId: 'rec-smoke',
        createdAt: new Date().toISOString(),
        consumerName: 'Ana',
        docType: 'DNI',
        docNumber: '12345678',
        email: 'clienta@test.com',
        detail: 'Prueba',
        claimType: 'reclamo',
        serviceCode: 'SRV1',
      },
    } as any,
    res as any
  );
  assert(res.statusCode === 200 && res.body.success === true, 'libro de reclamaciones enviado');
  assert(state.libroReclamaciones.some((r: any) => r.id === 'rec-smoke'), 'reclamo persistido');
  assert(resendCalls >= 2, 'constancia y copia a empresa enviadas por Resend');

  const service = getTelegramService();
  const appointmentCode = `NS26_${Date.now()}`;
  res = makeRes();
  await service.notifyAppointment(
    {
      method: 'POST',
      body: {
        appointment: {
          id: 'apt1',
          code: appointmentCode,
          clientName: 'Ana',
          serviceName: 'Manicura',
          date: '2026-12-01',
          timeSlot: '10:00',
          status: 'pending',
        },
      },
    } as any,
    res as any
  );
  assert(res.body.success === true, 'notificación de cita enviada a Telegram');

  state.appointments[0].code = appointmentCode;
  await service.handleUpdate({
    callback_query: { id: 'cb1', data: `confirm_appointment_${appointmentCode}`, from: { id: 123 } },
  });
  assert(state.appointments[0].status === 'confirmed', 'botón ACEPTAR actualizó la cita en Supabase');
  assert(
    state.telegramActions.some((a: any) => a.id === `appointment:accept:${appointmentCode}`),
    'decisión de Telegram persistida'
  );

  console.log('Todas las pruebas de humo pasaron.');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
