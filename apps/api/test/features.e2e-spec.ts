import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { addDays, todayStr } from '../src/common/utils/date';
import { closeTestApp, createTestApp, registerUser, TestCtx, TINY_JPEG } from './helpers';

describe('FitDream features (e2e, MOCK_AI)', () => {
  let ctx: TestCtx;
  let auth: { Authorization: string };
  let userId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    const u = await registerUser(ctx);
    auth = { Authorization: `Bearer ${u.token}` };
    userId = u.userId;
  });
  afterAll(() => closeTestApp(ctx));

  const upload = (kind: string, buf = TINY_JPEG, mime = 'image/jpeg') =>
    ctx
      .http()
      .post('/api/v1/photos')
      .set(auth)
      .field('kind', kind)
      .attach('file', buf, { filename: 'p.jpg', contentType: mime });

  it('uploads private photos with type/size checks and ownership-checked signed URLs', async () => {
    const bad = await upload('meal', Buffer.from('not an image'), 'text/plain');
    expect(bad.status).toBe(400);
    const spoofed = await upload('meal', Buffer.from('plain text pretending'), 'image/jpeg');
    expect(spoofed.status).toBe(400);

    const ok = await upload('physique_current');
    expect(ok.status).toBe(201);
    expect(ok.body).not.toHaveProperty('publicId');

    const signed = await ctx.http().get(`/api/v1/photos/${ok.body.id}/url`).set(auth);
    expect(signed.status).toBe(200);
    expect(signed.body.expiresAt - Date.now() / 1000).toBeLessThanOrEqual(600);
    const path = new URL(signed.body.url).pathname;
    const img = await ctx.http().get(path);
    expect(img.status).toBe(200);
    expect(img.headers['cache-control']).toMatch(/no-store/);
    // Tampered token is rejected
    expect((await ctx.http().get(path.slice(0, -3) + 'abc')).status).toBe(404);

    const other = await registerUser(ctx);
    const steal = await ctx
      .http()
      .get(`/api/v1/photos/${ok.body.id}/url`)
      .set({ Authorization: `Bearer ${other.token}` });
    expect(steal.status).toBe(404);
  });

  it('analyses physique (safety: genetics + timeline, no body-fat numbers)', async () => {
    const cur = await upload('physique_current');
    const dream = await upload('physique_dream');
    const res = await ctx
      .http()
      .post('/api/v1/photos/physique-analysis')
      .set(auth)
      .send({ currentPhotoId: cur.body.id, dreamPhotoId: dream.body.id });
    expect(res.status).toBe(201);
    expect(res.body.result.geneticsNote).toMatch(/genetic/i);
    expect(res.body.result.timeline.minWeeks).toBeGreaterThanOrEqual(8);
    expect(JSON.stringify(res.body)).not.toMatch(/\d+\s*%\s*body/i);
    const wrong = await ctx
      .http()
      .post('/api/v1/photos/physique-analysis')
      .set(auth)
      .send({ currentPhotoId: dream.body.id, dreamPhotoId: cur.body.id });
    expect(wrong.status).toBe(400);
  });

  it('generates a plan (zod + safety), shows week/today, ticks done', async () => {
    const res = await ctx
      .http()
      .post('/api/v1/plans/generate')
      .set(auth)
      .send({ durationWeeks: 13 });
    expect(res.status).toBe(201);
    const c = res.body.content;
    expect(c.workoutDaysPerWeek + c.restDaysPerWeek).toBe(7);
    expect(c.whyThisSchedule.length).toBeGreaterThan(20);
    expect(c.roadmap).toHaveLength(3);
    expect(c.diet.calories).toBeGreaterThanOrEqual(1500);
    // Home mode with dumbbells only: every exercise uses available equipment
    for (const d of c.weekTemplate)
      for (const e of d.exercises)
        for (const eq of e.equipment) expect(['bodyweight', 'dumbbells', 'yoga_mat']).toContain(eq);

    const week = await ctx.http().get('/api/v1/plans/week').set(auth);
    expect(week.body.days).toHaveLength(7);
    const today = await ctx.http().get('/api/v1/plans/today').set(auth);
    expect(today.status).toBe(200);
    expect(
      (await ctx.http().post('/api/v1/plans/today/done').set(auth).send({ kind: 'diet' })).status,
    ).toBe(204);
    const again = await ctx.http().get('/api/v1/plans/today').set(auth);
    expect(again.body.done.diet).toBe(true);
    expect(
      (await ctx.http().post('/api/v1/plans/generate').set(auth).send({ durationWeeks: 60 }))
        .status,
    ).toBe(400);
  });

  it('progressive overload increases weight after two all-target sessions', async () => {
    const log = (date: string, reps: number) =>
      ctx
        .http()
        .post('/api/v1/workouts/logs')
        .set(auth)
        .send({
          date,
          exerciseName: 'Goblet Squat',
          targetReps: 12,
          targetSets: 3,
          sets: [
            { reps, weightKg: 20 },
            { reps, weightKg: 20 },
            { reps, weightKg: 20 },
          ],
        });
    const first = await log(addDays(todayStr(), -3), 12);
    expect(first.body.next).toMatchObject({ weightKg: 20, increased: false });
    expect(first.body.newMilestones).toContain('first_workout');
    const second = await log(addDays(todayStr(), -1), 12);
    expect(second.body.next).toMatchObject({ weightKg: 22.5, increased: true });
    const q = await ctx
      .http()
      .get('/api/v1/workouts/next-weights?exercises=Goblet%20Squat,Push-Up')
      .set(auth);
    expect(q.body).toHaveLength(2);
    expect(q.body[0].weightKg).toBe(22.5);
  });

  it('food: photo analysis -> confirm log -> edit note -> daily totals + diary', async () => {
    const a = await ctx
      .http()
      .post('/api/v1/food/analyze-photo')
      .set(auth)
      .attach('file', TINY_JPEG, { filename: 'm.jpg', contentType: 'image/jpeg' });
    expect(a.status).toBe(201);
    expect(a.body.items.length).toBeGreaterThan(0);
    const created = await ctx
      .http()
      .post('/api/v1/food/logs')
      .set(auth)
      .send({
        meal: 'lunch',
        source: 'photo',
        items: a.body.items,
        note: a.body.note,
        photoId: a.body.photoId,
      });
    expect(created.status).toBe(201);
    await ctx
      .http()
      .post('/api/v1/food/logs')
      .set(auth)
      .send({
        meal: 'snack',
        source: 'barcode',
        barcode: '8901058000290',
        items: [{ name: 'Biscuits', quantity: '30 g', calories: 140, proteinG: 2 }],
      });
    const patched = await ctx
      .http()
      .patch(`/api/v1/food/logs/${created.body._id}`)
      .set(auth)
      .send({ note: 'Extra dal' });
    expect(patched.body.note).toBe('Extra dal');
    const day = await ctx.http().get('/api/v1/food/day').set(auth);
    expect(day.body.logs).toHaveLength(2);
    expect(day.body.totals.calories).toBe(a.body.totals.calories + 140);
    expect(day.body.logs[0].photoUrl).toMatch(/photos\/local\//);
    expect(day.body.target.calories).toBeGreaterThan(0);
    const diary = await ctx.http().get('/api/v1/food/diary').set(auth);
    expect(diary.body.days.at(-1)).toMatchObject({ meals: 2, photos: 1 });
    // Can't attach someone else's photo
    const other = await registerUser(ctx);
    const steal = await ctx
      .http()
      .post('/api/v1/food/logs')
      .set({ Authorization: `Bearer ${other.token}` })
      .send({ meal: 'lunch', source: 'photo', items: [], photoId: a.body.photoId });
    expect(steal.status).toBe(404);
  });

  it('water, sleep and weight with measurements', async () => {
    await ctx.http().post('/api/v1/water').set(auth).send({ ml: 500 });
    const w = await ctx.http().post('/api/v1/water').set(auth).send({ ml: 250 });
    expect(w.body.totalMl).toBe(750);
    const undo = await ctx.http().delete('/api/v1/water/last').set(auth);
    expect(undo.body.totalMl).toBe(500);
    expect(
      (await ctx.http().post('/api/v1/sleep').set(auth).send({ hours: 7.5, quality: 4 })).status,
    ).toBe(201);
    for (let i = 20; i >= 0; i -= 2)
      await ctx
        .http()
        .post('/api/v1/weight')
        .set(auth)
        .send({ date: addDays(todayStr(), -i), weightKg: 80 - (20 - i) * 0.02, waistCm: 88 });
    const series = await ctx.http().get('/api/v1/weight?range=month').set(auth);
    expect(series.body.length).toBe(11);
    expect(series.body[0]).toHaveProperty('waistCm', 88);
    const sleep = await ctx.http().get('/api/v1/sleep?range=week').set(auth);
    expect(sleep.body[0].hours).toBe(7.5);
  });

  it('dashboard: aggregation stats for week/month/all + protein week + summary', async () => {
    for (const range of ['week', 'month', 'all']) {
      const d = await ctx.http().get(`/api/v1/dashboard?range=${range}`).set(auth);
      expect(d.status).toBe(200);
      expect(d.body.nutrition.avgCalories).toBeGreaterThan(0);
      expect(d.body.streaks.current).toBeGreaterThanOrEqual(1);
      expect(d.body.weight.series.length).toBeGreaterThan(0);
    }
    const pw = await ctx.http().get('/api/v1/dashboard/protein-week').set(auth);
    expect(pw.body.days).toHaveLength(7);
    expect(pw.body.days[0]).toHaveProperty('below80');
    const s = await ctx.http().post('/api/v1/dashboard/summary/generate').set(auth);
    expect(s.status).toBe(201);
    expect(s.body.text.length).toBeGreaterThan(20);
    expect((await ctx.http().get('/api/v1/dashboard/summary/latest').set(auth)).body.text).toBe(
      s.body.text,
    );
  });

  it('coach chat keeps only the last 20 messages', async () => {
    const conn = ctx.app.get<Connection>(getConnectionToken());
    const { Types } = await import('mongoose');
    const uid = new Types.ObjectId(userId);
    await conn
      .collection('coachmessages')
      .insertMany(
        Array.from({ length: 24 }, (_, i) => ({
          userId: uid,
          role: i % 2 ? 'assistant' : 'user',
          content: `m${i}`,
          createdAt: new Date(Date.now() - (30 - i) * 1000),
        })),
      );
    const r = await ctx
      .http()
      .post('/api/v1/coach/messages')
      .set(auth)
      .send({ content: 'How do I get more protein?' });
    expect(r.status).toBe(201);
    expect(r.body.content).toMatch(/protein|curd|chana/i);
    const h = await ctx.http().get('/api/v1/coach/messages').set(auth);
    expect(h.body).toHaveLength(20);
    expect(h.body.at(-1).role).toBe('assistant');
  });

  it('reminder preferences round-trip', async () => {
    const g = await ctx.http().get('/api/v1/notifications/reminders').set(auth);
    expect(g.body.workoutTime).toBe('07:00');
    const p = await ctx
      .http()
      .put('/api/v1/notifications/reminders')
      .set(auth)
      .send({ workoutTime: '18:30', weighInDay: 7 });
    expect(p.body).toMatchObject({ workoutTime: '18:30', weighInDay: 7 });
    expect(
      (
        await ctx
          .http()
          .put('/api/v1/notifications/reminders')
          .set(auth)
          .send({ workoutTime: '25:00' })
      ).status,
    ).toBe(400);
  });

  it('adaptive check creates a new plan version with a reason after missed workouts', async () => {
    const u = await registerUser(ctx);
    const a = { Authorization: `Bearer ${u.token}` };
    const conn = ctx.app.get<Connection>(getConnectionToken());
    await ctx
      .http()
      .post('/api/v1/plans/generate')
      .set(a)
      .send({ durationWeeks: 8, startDate: addDays(todayStr(), -14) });
    // Pretend the plan was created 10 days ago (past the cooldown).
    await conn
      .collection('plans')
      .updateMany({}, { $set: { createdAt: new Date(Date.now() - 10 * 86_400_000) } });
    const res = await ctx.http().post('/api/v1/plans/adaptive-check').set(a);
    expect(res.body.action).toBe('adapt');
    expect(res.body.codes).toContain('missed_workouts');
    const versions = await ctx.http().get('/api/v1/plans/versions').set(a);
    expect(versions.body).toHaveLength(2);
    expect(versions.body[0]).toMatchObject({ version: 2, status: 'active', origin: 'adaptive' });
    expect(versions.body[0].reason.en).toMatch(/missed/);
    expect(versions.body[1].status).toBe('archived');
  });

  it('enforces the daily AI cap', async () => {
    const u = await registerUser(ctx);
    const conn = ctx.app.get<Connection>(getConnectionToken());
    const { Types } = await import('mongoose');
    await conn
      .collection('users')
      .updateOne(
        { _id: new Types.ObjectId(u.userId) },
        { $set: { aiCallsDate: todayStr(), aiCallsCount: 30 } },
      );
    const r = await ctx
      .http()
      .post('/api/v1/coach/messages')
      .set({ Authorization: `Bearer ${u.token}` })
      .send({ content: 'hi' });
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('AI_DAILY_CAP');
  });

  it('exports all data as JSON without secrets, then deletes everything', async () => {
    const ex = await ctx.http().get('/api/v1/users/me/export').set(auth);
    expect(ex.status).toBe(200);
    expect(ex.body.foodLogs.length).toBe(2);
    expect(ex.body.plans.length).toBeGreaterThan(0);
    expect(JSON.stringify(ex.body)).not.toMatch(/passwordHash|tokenHash/);
    expect(ex.body.refreshTokens).toBeUndefined();

    const photos = await ctx.http().get('/api/v1/photos').set(auth);
    const signed = await ctx.http().get(`/api/v1/photos/${photos.body[0].id}/url`).set(auth);
    const del = await ctx.http().delete('/api/v1/users/me').set(auth);
    expect(del.status).toBe(200);
    expect(del.body.deletedPhotos).toBe(photos.body.length);

    const conn = ctx.app.get<Connection>(getConnectionToken());
    const { Types } = await import('mongoose');
    const uid = new Types.ObjectId(userId);
    for (const name of await conn.db!.listCollections().toArray()) {
      const n = await conn
        .collection(name.name)
        .countDocuments(name.name === 'users' ? { _id: uid } : { userId: uid });
      expect({ coll: name.name, n }).toEqual({ coll: name.name, n: 0 });
    }
    // Stored image bytes are gone too
    expect((await ctx.http().get(new URL(signed.body.url).pathname)).status).toBe(404);
    expect((await ctx.http().get('/api/v1/users/me').set(auth)).status).toBe(404);
  });
});
