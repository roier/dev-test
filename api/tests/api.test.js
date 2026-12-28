import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDb } from '../src/db.js';
import { sanitizeUser, validateProfileUpdate } from '../src/utils/sanitize.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SOURCE_DB_PATH = path.resolve(__dirname, '../../data/users.json');

describe('sanitize & validation utilities', () => {
  it('sanitizeUser strips password and returns a cloned object', () => {
    const raw = {
      _id: '123',
      email: 'test@example.com',
      password: 'secret',
      name: { first: 'Jane', last: 'Doe' },
    };
    const safe = sanitizeUser(raw);
    expect(safe).not.toHaveProperty('password');
    expect(safe._id).toBe('123');
    expect(safe.name).toEqual({ first: 'Jane', last: 'Doe' });
    safe.name.first = 'Mutated';
    expect(raw.name.first).toBe('Jane');
  });

  it('validateProfileUpdate strips protected fields and validates allowed fields', () => {
    const { updates, errors } = validateProfileUpdate({
      _id: 'hacked',
      guid: 'hacked-guid',
      balance: '$999,999.00',
      isActive: false,
      password: 'newpassword',
      age: 31,
      company: 'ACME',
      name: { first: 'Henderson', last: 'Updated' },
      picture: 'https://api.dicebear.com/9.x/initials/svg?seed=HB',
    });

    expect(errors).toEqual([]);
    expect(updates).toEqual({
      age: 31,
      company: 'ACME',
      name: { first: 'Henderson', last: 'Updated' },
      picture: 'https://api.dicebear.com/9.x/initials/svg?seed=HB',
    });
    expect(updates).not.toHaveProperty('_id');
    expect(updates).not.toHaveProperty('guid');
    expect(updates).not.toHaveProperty('balance');
    expect(updates).not.toHaveProperty('isActive');
    expect(updates).not.toHaveProperty('password');
  });

  it('validateProfileUpdate rejects invalid values', () => {
    const { errors } = validateProfileUpdate({
      age: 200,
      email: 'not-an-email',
      picture: 'http://insecure.example.com/pic.png',
    });

    expect(errors.length).toBeGreaterThanOrEqual(3);
  });
});

describe('SMART Pump API', () => {
  let tmpDir;
  let dbPath;
  let app;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'smart-pump-api-test-'));
    dbPath = path.join(tmpDir, 'users.json');
    await fs.copyFile(SOURCE_DB_PATH, dbPath);
    app = await createApp({ dbPath, jwtSecret: 'test-jwt-secret' });
  });

  afterEach(async () => {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('POST /api/auth/login succeeds, sets HttpOnly cookie, and omits password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'henderson.briggs@geeknet.net',
        password: '23derd*334',
      });

    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe('henderson.briggs@geeknet.net');
    expect(res.body.user).not.toHaveProperty('password');

    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const tokenCookie = cookies.find((c) => c.startsWith('sp_token='));
    expect(tokenCookie).toBeDefined();
    expect(tokenCookie).toContain('HttpOnly');
    expect(tokenCookie).toContain('SameSite=Lax');
  });

  it('POST /api/auth/login matches email case-insensitively', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'HENDERSON.BRIGGS@GEEKNET.NET',
        password: '23derd*334',
      });

    expect(res.status).toBe(200);
    expect(res.body.user._id).toBe('5410953eb0e0c0ae25608277');
    expect(res.body.user).not.toHaveProperty('password');
  });

  it('POST /api/auth/login fails with 401 for wrong password and unknown email', async () => {
    const wrongPass = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'henderson.briggs@geeknet.net',
        password: 'wrong-password',
      });

    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.error).toBe('Invalid email or password');

    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'nobody@example.com',
        password: '23derd*334',
      });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error).toBe('Invalid email or password');
  });

  it('POST /api/auth/login returns 403 for inactive user', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'boyd.small@endipine.biz',
        password: '_4rhododfj',
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Account is inactive');
  });

  it('protected endpoints reject unauthenticated requests with 401', async () => {
    const meRes = await request(app).get('/api/users/me');
    expect(meRes.status).toBe(401);

    const balanceRes = await request(app).get('/api/users/me/balance');
    expect(balanceRes.status).toBe(401);

    const patchRes = await request(app)
      .patch('/api/users/me')
      .send({ company: 'HACKED' });
    expect(patchRes.status).toBe(401);
  });

  it('GET /api/users/me and GET /api/users/me/balance return authenticated user data without password', async () => {
    const agent = request.agent(app);

    const loginRes = await agent
      .post('/api/auth/login')
      .send({
        email: 'henderson.briggs@geeknet.net',
        password: '23derd*334',
      });
    expect(loginRes.status).toBe(200);

    const meRes = await agent.get('/api/users/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user._id).toBe('5410953eb0e0c0ae25608277');
    expect(meRes.body.user).not.toHaveProperty('password');

    const balanceRes = await agent.get('/api/users/me/balance');
    expect(balanceRes.status).toBe(200);
    expect(balanceRes.body).toEqual({
      balance: '$3,585.69',
      userId: '5410953eb0e0c0ae25608277',
    });
  });

  it('PATCH /api/users/me updates details, persists across fresh lowdb read, and blocks mass-assignment', async () => {
    const agent = request.agent(app);

    await agent
      .post('/api/auth/login')
      .send({
        email: 'henderson.briggs@geeknet.net',
        password: '23derd*334',
      });

    const patchRes = await agent
      .patch('/api/users/me')
      .send({
        name: { first: 'Hendy', last: 'Briggs-Smith' },
        age: 31,
        eyeColor: 'hazel',
        company: 'SMART PUMP CORP',
        phone: '+1 (555) 123-4567',
        address: '999 Innovation Way, Austin, TX, 78701',
        // Mass-assignment attempts that must be ignored:
        balance: '$9,999,999.99',
        isActive: false,
        _id: 'overwritten-id',
        guid: 'overwritten-guid',
        password: 'overwritten-password',
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user).not.toHaveProperty('password');
    expect(patchRes.body.user.name).toEqual({ first: 'Hendy', last: 'Briggs-Smith' });
    expect(patchRes.body.user.age).toBe(31);
    expect(patchRes.body.user.eyeColor).toBe('hazel');
    expect(patchRes.body.user.company).toBe('SMART PUMP CORP');
    expect(patchRes.body.user.balance).toBe('$3,585.69');
    expect(patchRes.body.user.isActive).toBe(true);
    expect(patchRes.body.user._id).toBe('5410953eb0e0c0ae25608277');
    expect(patchRes.body.user.guid).toBe('eab0324c-75ef-49a1-9c49-be2d68f50b96');

    // Verify persistence via a fresh lowdb instance reading from disk
    const freshDb = await createDb(dbPath);
    const persisted = freshDb.data.users.find((u) => u._id === '5410953eb0e0c0ae25608277');
    expect(persisted).toBeDefined();
    expect(persisted.name).toEqual({ first: 'Hendy', last: 'Briggs-Smith' });
    expect(persisted.age).toBe(31);
    expect(persisted.company).toBe('SMART PUMP CORP');
    expect(persisted.balance).toBe('$3,585.69');
    expect(persisted.isActive).toBe(true);
    expect(persisted.password).toBe('23derd*334');
  });

  it('PATCH /api/users/me rejects duplicate email with 409 and invalid payload with 400', async () => {
    const agent = request.agent(app);

    await agent
      .post('/api/auth/login')
      .send({
        email: 'henderson.briggs@geeknet.net',
        password: '23derd*334',
      });

    const dupRes = await agent
      .patch('/api/users/me')
      .send({ email: 'LOTT.KRAMER@POSHOME.US' });
    expect(dupRes.status).toBe(409);

    const invalidRes = await agent
      .patch('/api/users/me')
      .send({ age: -5, email: 'bad-email' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error).toBeDefined();
  });

  it('POST /api/auth/logout clears cookie and subsequent /api/users/me fails with 401', async () => {
    const agent = request.agent(app);

    const loginRes = await agent
      .post('/api/auth/login')
      .send({
        email: 'henderson.briggs@geeknet.net',
        password: '23derd*334',
      });
    expect(loginRes.status).toBe(200);

    const beforeLogout = await agent.get('/api/users/me');
    expect(beforeLogout.status).toBe(200);

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body).toEqual({ ok: true });

    const afterLogout = await agent.get('/api/users/me');
    expect(afterLogout.status).toBe(401);
  });

  it('PATCH /api/users/me enforces age 18-100 and valid phone numbers (7-15 digits)', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({
      email: 'henderson.briggs@geeknet.net',
      password: '23derd*334',
    });

    const underAge = await agent.patch('/api/users/me').send({ age: 17 });
    expect(underAge.status).toBe(400);

    const overAge = await agent.patch('/api/users/me').send({ age: 101 });
    expect(overAge.status).toBe(400);

    const shortPhone = await agent.patch('/api/users/me').send({ phone: '211' });
    expect(shortPhone.status).toBe(400);

    const validUpdate = await agent
      .patch('/api/users/me')
      .send({ age: 18, phone: '+52 55 1234 5678' });
    expect(validUpdate.status).toBe(200);
    expect(validUpdate.body.user.age).toBe(18);
    expect(validUpdate.body.user.phone).toBe('+52 55 1234 5678');
  });

  it('POST /api/auth/login sets persistent Max-Age cookie only when rememberMe is true', async () => {
    const sessionRes = await request(app).post('/api/auth/login').send({
      email: 'henderson.briggs@geeknet.net',
      password: '23derd*334',
      rememberMe: false,
    });
    expect(sessionRes.status).toBe(200);
    const sessionCookie = (sessionRes.headers['set-cookie'] || []).join(';');
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).not.toMatch(/Max-Age=/i);

    const persistRes = await request(app).post('/api/auth/login').send({
      email: 'henderson.briggs@geeknet.net',
      password: '23derd*334',
      rememberMe: true,
    });
    expect(persistRes.status).toBe(200);
    const persistCookie = (persistRes.headers['set-cookie'] || []).join(';');
    expect(persistCookie).toContain('HttpOnly');
    expect(persistCookie).toMatch(/Max-Age=2592000/i);
  });
});
