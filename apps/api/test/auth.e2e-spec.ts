import { MailService } from '../src/mail/mail.service';
import { closeTestApp, createTestApp, DEMO_PROFILE, registerUser, TestCtx } from './helpers';

describe('Auth & users (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => closeTestApp(ctx));

  it('registers, logs in and reads /users/me', async () => {
    const reg = await ctx
      .http()
      .post('/api/v1/auth/register')
      .send({ email: 'A@Test.dev', password: 'Passw0rd!', name: 'A' });
    expect(reg.status).toBe(201);
    expect(reg.body.accessToken).toBeDefined();

    const dup = await ctx
      .http()
      .post('/api/v1/auth/register')
      .send({ email: 'a@test.dev', password: 'Passw0rd!' });
    expect(dup.status).toBe(409);

    const bad = await ctx
      .http()
      .post('/api/v1/auth/login')
      .send({ email: 'a@test.dev', password: 'nope-nope' });
    expect(bad.status).toBe(401);

    const login = await ctx
      .http()
      .post('/api/v1/auth/login')
      .send({ email: 'a@test.dev', password: 'Passw0rd!' });
    expect(login.status).toBe(200);
    const me = await ctx
      .http()
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ email: 'a@test.dev', onboardingComplete: false });
  });

  it('rejects requests without a token', async () => {
    expect((await ctx.http().get('/api/v1/users/me')).status).toBe(401);
  });

  it('rotates refresh tokens and detects reuse', async () => {
    const u = await registerUser(ctx, null);
    const r1 = await ctx.http().post('/api/v1/auth/refresh').send({ refreshToken: u.refreshToken });
    expect(r1.status).toBe(200);
    // Old token reused -> rejected and family revoked
    const reuse = await ctx
      .http()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: u.refreshToken });
    expect(reuse.status).toBe(401);
    const r2 = await ctx
      .http()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: r1.body.refreshToken });
    expect(r2.status).toBe(401);
  });

  it('rejects NoSQL operator injection and unknown fields', async () => {
    const inj = await ctx
      .http()
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'x' });
    expect(inj.status).toBe(400);
    const dotted = await ctx
      .http()
      .post('/api/v1/auth/login')
      .send({ 'a.b': 1, email: 'x@y.z', password: 'x' });
    expect(dotted.status).toBe(400);
  });

  it('requires the medical disclaimer for onboarding and computes flags', async () => {
    const u = await registerUser(ctx, null);
    const auth = { Authorization: `Bearer ${u.token}` };
    const no = await ctx
      .http()
      .put('/api/v1/profile')
      .set(auth)
      .send({ ...DEMO_PROFILE, disclaimerAccepted: false });
    expect(no.status).toBe(400);
    const minor = await ctx
      .http()
      .put('/api/v1/profile')
      .set(auth)
      .send({ ...DEMO_PROFILE, age: 16, conditions: ['diabetes'] });
    expect(minor.status).toBe(200);
    expect(minor.body.flags).toMatchObject({ minor: true, needsDoctor: true });
    expect(minor.body.flags.warnings).toEqual(
      expect.arrayContaining(['minor_doctor', 'consult_doctor']),
    );
  });

  it('changes password, and resets via emailed token', async () => {
    const u = await registerUser(ctx, null);
    const auth = { Authorization: `Bearer ${u.token}` };
    const wrong = await ctx
      .http()
      .post('/api/v1/auth/change-password')
      .set(auth)
      .send({ currentPassword: 'bad-bad-bad', newPassword: 'NewPassw0rd!' });
    expect(wrong.status).toBe(400);
    const ok = await ctx
      .http()
      .post('/api/v1/auth/change-password')
      .set(auth)
      .send({ currentPassword: 'Passw0rd!', newPassword: 'NewPassw0rd!' });
    expect(ok.status).toBe(204);

    const forgot = await ctx.http().post('/api/v1/auth/forgot-password').send({ email: u.email });
    expect(forgot.status).toBe(202);
    const mail = ctx.app.get(MailService).lastMessage;
    const token = /code in the app: ([a-f0-9]{64})/.exec(mail?.text ?? '')?.[1];
    expect(token).toBeDefined();
    const reset = await ctx
      .http()
      .post('/api/v1/auth/reset-password')
      .send({ token, newPassword: 'Reset123!x' });
    expect(reset.status).toBe(204);
    const again = await ctx
      .http()
      .post('/api/v1/auth/reset-password')
      .send({ token, newPassword: 'Reset123!y' });
    expect(again.status).toBe(400);
    const login = await ctx
      .http()
      .post('/api/v1/auth/login')
      .send({ email: u.email, password: 'Reset123!x' });
    expect(login.status).toBe(200);
  });
});
