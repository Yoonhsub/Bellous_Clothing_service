/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs, projectRequire } = require('./load-ts.cjs');
const { NextRequest, NextResponse } = projectRequire('next/server');

const PASSWORD = 'BellousTest!2026';
const USER_A = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'user-a@bellous.test' };
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SITE_URL = 'https://bellous.test';
const initial = { status: 'idle' };
const plain = value => JSON.parse(JSON.stringify(value));
const form = values => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};
const validSignup = overrides => form({
  email: USER_A.email, password: PASSWORD, confirmPassword: PASSWORD,
  displayName: '테스트 사용자', ...overrides,
});
const redirect = location => { const error = new Error('TEST_REDIRECT'); error.location = location; throw error; };
const expectsRedirect = (promise, location) => assert.rejects(promise, error => error.location === location);

function actionHarness(auth, options = {}) {
  const calls = { clients: 0, revalidations: [] };
  const actions = loadTs('src/app/(auth)/actions.ts', {
    'next/navigation': { redirect },
    'next/cache': { revalidatePath: (...args) => calls.revalidations.push(args) },
    '@/lib/supabase/server': { createClient: async () => { calls.clients++; return { auth }; } },
    '@/lib/auth/site-url': { getSiteUrl: () => options.siteUrl || SITE_URL },
  });
  return { ...actions, calls };
}

test('signup validation normalizes email/name, preserves password, and accepts 50 Unicode characters', () => {
  const { validateCredentials } = loadTs('src/lib/auth/validation.ts');
  const password = ` ${PASSWORD} `;
  const result = validateCredentials(validSignup({ email: ' USER-A@BELLOUS.TEST ', displayName: '😀'.repeat(50), password, confirmPassword: password }), 'signup');
  assert.equal(result.valid, true);
  assert.equal(result.email, USER_A.email);
  assert.equal(result.password, password);
  assert.equal([...result.displayName].length, 50);
});

test('signup rejects invalid email, short password, mismatched confirmation, and blank name', () => {
  const { validateCredentials } = loadTs('src/lib/auth/validation.ts');
  const result = validateCredentials(validSignup({ email: 'invalid', password: 'short', confirmPassword: 'different', displayName: ' ' }), 'signup');
  assert.equal(result.valid, false);
  assert.deepEqual(Object.keys(result.fieldErrors).sort(), ['confirmPassword', 'displayName', 'email', 'password']);
});

test('signup limits password bytes and nickname characters while login accepts existing short passwords', () => {
  const { validateCredentials } = loadTs('src/lib/auth/validation.ts');
  const password = '가'.repeat(25);
  assert.ok(validateCredentials(validSignup({ password, confirmPassword: password }), 'signup').fieldErrors.password);
  assert.ok(validateCredentials(validSignup({ displayName: '😀'.repeat(51) }), 'signup').fieldErrors.displayName);
  assert.equal(validateCredentials(form({ email: USER_A.email, password: 'old123' }), 'login').valid, true);
  assert.ok(validateCredentials(form({ email: USER_A.email, password: 'x'.repeat(1025) }), 'login').fieldErrors.password);
});

test('validation rejects non-text fields instead of coercing uploaded values', () => {
  const { readText, validateCredentials } = loadTs('src/lib/auth/validation.ts');
  const data = validSignup();
  data.set('email', new Blob(['not-an-email']), 'email.txt');
  assert.equal(readText(data, 'email'), '');
  assert.equal(validateCredentials(data, 'signup').valid, false);
});

test('site URL allows local development and HTTPS origins but rejects unsafe origins', () => {
  assert.equal(loadTs('src/lib/auth/site-url.ts').getSiteUrl(), 'http://localhost:3000');
  assert.equal(loadTs('src/lib/auth/site-url.ts', {}, { NEXT_PUBLIC_SITE_URL: `${SITE_URL}/` }).getSiteUrl(), SITE_URL);
  for (const value of ['http://example.com', 'https://user:secret@example.com', 'https://example.com/path', 'https://example.com?next=evil', 'javascript:alert(1)']) {
    assert.throws(() => loadTs('src/lib/auth/site-url.ts', {}, { NEXT_PUBLIC_SITE_URL: value }).getSiteUrl());
  }
});

test('login validation failure never creates a Supabase client or returns the password', async () => {
  const harness = actionHarness({});
  const result = await harness.login(initial, form({ email: 'invalid', password: PASSWORD }));
  assert.equal(harness.calls.clients, 0);
  assert.equal(result.status, 'error');
  assert.ok(result.fieldErrors.email);
  assert.equal(JSON.stringify(result).includes(PASSWORD), false);
});

test('login sends normalized credentials and maps auth errors without returning secrets', async () => {
  let received;
  const harness = actionHarness({ signInWithPassword: async input => {
    received = input;
    return { data: { session: null }, error: { code: 'invalid_credentials', message: 'RAW_INTERNAL_DETAIL' } };
  } });
  const result = await harness.login(initial, form({ email: ' USER-A@BELLOUS.TEST ', password: PASSWORD }));
  assert.deepEqual(plain(received), { email: USER_A.email, password: PASSWORD });
  assert.equal(result.message, '이메일 또는 비밀번호를 확인해 주세요.');
  assert.deepEqual(plain(result.values), { email: USER_A.email });
  assert.equal(JSON.stringify(result).includes(PASSWORD), false);
  assert.equal(JSON.stringify(result).includes('RAW_INTERNAL_DETAIL'), false);
});

test('login requires an actual session and handles network exceptions', async () => {
  const absent = actionHarness({ signInWithPassword: async () => ({ data: { session: null }, error: null }) });
  assert.equal((await absent.login(initial, validSignup())).status, 'error');
  const offline = actionHarness({ signInWithPassword: async () => { throw new Error('RAW_NETWORK_DETAIL'); } });
  const result = await offline.login(initial, validSignup());
  assert.equal(result.status, 'error');
  assert.match(result.message, /연결하지 못했어요/);
  assert.equal(result.message.includes('RAW_NETWORK_DETAIL'), false);
});

test('successful login invalidates cached layout and ignores caller redirect targets', async () => {
  const harness = actionHarness({ signInWithPassword: async () => ({ data: { session: {} }, error: null }) });
  await expectsRedirect(harness.login(initial, validSignup({ next: 'https://evil.test' })), '/account');
  assert.deepEqual(harness.calls.revalidations, [['/', 'layout']]);
});

test('signup validation failure never calls the SDK', async () => {
  const harness = actionHarness({});
  const result = await harness.signup(initial, validSignup({ confirmPassword: 'wrong' }));
  assert.equal(harness.calls.clients, 0);
  assert.ok(result.fieldErrors.confirmPassword);
  assert.equal(JSON.stringify(result).includes(PASSWORD), false);
});

test('signup uses the configured callback origin and returns only safe confirmation state', async () => {
  let received;
  const harness = actionHarness({ signUp: async input => { received = input; return { data: { session: null }, error: null }; } });
  const result = await harness.signup(initial, validSignup({ displayName: '  우리  ', redirectTo: 'https://evil.test' }));
  assert.deepEqual(plain(received), {
    email: USER_A.email, password: PASSWORD,
    options: { data: { display_name: '우리' }, emailRedirectTo: `${SITE_URL}/auth/callback` },
  });
  assert.equal(result.status, 'success');
  assert.deepEqual(plain(result.values), { email: USER_A.email, displayName: '우리' });
  assert.equal(JSON.stringify(result).includes(PASSWORD), false);
  assert.deepEqual(harness.calls.revalidations, []);
});

test('duplicate signup has the same user-facing state as waiting for confirmation', async () => {
  const waiting = actionHarness({ signUp: async () => ({ data: { session: null }, error: null }) });
  const duplicate = actionHarness({ signUp: async () => ({ data: { session: null }, error: { code: 'user_already_exists', message: 'Private account detail' } }) });
  assert.deepEqual(plain(await duplicate.signup(initial, validSignup())), plain(await waiting.signup(initial, validSignup())));
});

test('signup with a session redirects to account while service errors stay on the form', async () => {
  const confirmed = actionHarness({ signUp: async () => ({ data: { session: {} }, error: null }) });
  await expectsRedirect(confirmed.signup(initial, validSignup()), '/account');
  const limited = actionHarness({ signUp: async () => ({ data: { session: null }, error: { code: 'over_email_send_rate_limit' } }) });
  assert.equal((await limited.signup(initial, validSignup())).message, '요청이 많아요. 잠시 후 다시 시도해 주세요.');
});

test('logout clears this session with local scope and redirects even if revocation reports an error', async () => {
  let received;
  const harness = actionHarness({ signOut: async input => { received = input; return { error: { code: 'retryable_fetch_error' } }; } });
  await expectsRedirect(harness.logout(form({ next: 'https://evil.test' })), '/login?notice=signed_out');
  assert.deepEqual(plain(received), { scope: 'local' });
  assert.deepEqual(harness.calls.revalidations, [['/', 'layout']]);
});

function sessionHarness({ config = {}, user = USER_A, error = null } = {}) {
  let clients = 0;
  let getUserCalls = 0;
  const supabase = { auth: { getUser: async () => { getUserCalls++; return { data: { user }, error }; }, getSession: () => { throw new Error('Unverified session must never authorize'); } } };
  const session = loadTs('src/lib/auth/session.ts', {
    'next/navigation': { redirect },
    '@/lib/supabase/env': { getSupabaseConfig: () => config },
    '@/lib/supabase/server': { createClient: async () => { clients++; return supabase; } },
  });
  return { ...session, supabase, counts: () => ({ clients, getUserCalls }) };
}

test('requireUser refuses unconfigured access before creating a client', async () => {
  const session = sessionHarness({ config: null });
  await expectsRedirect(session.requireUser(), '/login');
  assert.equal(session.counts().clients, 0);
});

test('requireUser rejects missing or invalid verified users', async () => {
  for (const options of [{ user: null }, { user: USER_A, error: { code: 'bad_jwt' } }]) {
    const session = sessionHarness(options);
    await expectsRedirect(session.requireUser(), '/login');
    assert.equal(session.counts().getUserCalls, 1);
  }
});

test('requireUser returns the verified user and scoped client', async () => {
  const session = sessionHarness();
  const result = await session.requireUser();
  assert.equal(result.user, USER_A);
  assert.equal(result.supabase, session.supabase);
  assert.equal(session.counts().getUserCalls, 1);
});

function profileHarness({ error = null, thrown = false } = {}) {
  const calls = [];
  const chain = {
    update: value => { calls.push(['update', plain(value)]); return chain; },
    eq: (...args) => { calls.push(['eq', ...args]); return chain; },
    select: value => { calls.push(['select', value]); return chain; },
    single: async () => { if (thrown) throw new Error('RAW_NETWORK_DETAIL'); return { error }; },
  };
  const supabase = { from: table => { calls.push(['from', table]); return chain; } };
  const actions = loadTs('src/app/account/actions.ts', {
    'next/cache': { revalidatePath: path => calls.push(['revalidate', path]) },
    '@/lib/auth/session': { requireUser: async () => ({ user: USER_A, supabase }) },
  });
  return { ...actions, calls };
}

test('profile update ignores attacker-supplied owner IDs and updates only the verified owner', async () => {
  const harness = profileHarness();
  const result = await harness.updateProfile(initial, form({ displayName: '  내 이름  ', id: USER_B, user_id: USER_B }));
  assert.equal(result.status, 'success');
  assert.deepEqual(harness.calls, [
    ['from', 'profiles'], ['update', { display_name: '내 이름' }], ['eq', 'id', USER_A.id],
    ['select', 'id'], ['revalidate', '/account'],
  ]);
});

test('invalid profile names never reach the database', async () => {
  for (const displayName of [' ', '😀'.repeat(51)]) {
    const harness = profileHarness();
    assert.equal((await harness.updateProfile(initial, form({ displayName }))).status, 'error');
    assert.deepEqual(harness.calls, []);
  }
});

test('profile storage and network errors return friendly messages without internal details', async () => {
  for (const options of [{ error: { message: 'RAW_DATABASE_DETAIL' } }, { thrown: true }]) {
    const harness = profileHarness(options);
    const result = await harness.updateProfile(initial, form({ displayName: '내 이름' }));
    assert.equal(result.status, 'error');
    assert.equal(result.message.includes('RAW_'), false);
    assert.equal(harness.calls.some(call => call[0] === 'revalidate'), false);
  }
});

function callbackHarness({ error = null, session = {}, thrown = false } = {}) {
  const calls = { create: 0, exchange: [], apply: 0 };
  const route = loadTs('src/app/auth/callback/route.ts', {
    '@/lib/auth/site-url': { getSiteUrl: () => SITE_URL },
    '@/lib/supabase/route': { createRouteClient: () => {
      calls.create++;
      if (thrown) throw new Error('RAW_CONFIG_DETAIL');
      return {
        supabase: { auth: { exchangeCodeForSession: async code => { calls.exchange.push(code); return { data: { session }, error }; } } },
        withSession: response => {
          calls.apply++;
          response.headers.set('Cache-Control', 'private, no-store');
          response.headers.set('Referrer-Policy', 'no-referrer');
          response.cookies.set('test-session', 'fake');
          return response;
        },
      };
    } },
  });
  return { ...route, calls };
}

test('callback missing code or explicit provider error skips exchange and returns a private failure redirect', async () => {
  for (const query of ['', '?code=provided&error=access_denied']) {
    const harness = callbackHarness();
    const response = await harness.GET(new NextRequest(`https://untrusted-host.test/auth/callback${query}`));
    assert.equal(response.headers.get('location'), `${SITE_URL}/login?notice=confirmation_error`);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(harness.calls.create, 0);
  }
});

test('callback success uses the fixed app origin/account and preserves session cookies/cache headers', async () => {
  const harness = callbackHarness();
  const response = await harness.GET(new NextRequest('https://untrusted-host.test/auth/callback?code=test-code&next=https://evil.test'));
  assert.equal(response.headers.get('location'), `${SITE_URL}/account`);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(response.cookies.get('test-session').value, 'fake');
  assert.deepEqual(harness.calls.exchange, ['test-code']);
  assert.equal(harness.calls.apply, 1);
});

test('callback auth failures still apply cookie cleanup and exceptions return a generic private redirect', async () => {
  for (const options of [{ error: { code: 'bad_code_verifier' } }, { session: null }, { thrown: true }]) {
    const harness = callbackHarness(options);
    const response = await harness.GET(new NextRequest(`${SITE_URL}/auth/callback?code=bad-code`));
    assert.equal(response.headers.get('location'), `${SITE_URL}/login?notice=confirmation_error`);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(harness.calls.apply, options.thrown ? 0 : 1);
  }
});

test('route client preserves multiple cookie writes and the first cache headers on the final response', () => {
  let cookieAdapter;
  const route = loadTs('src/lib/supabase/route.ts', {
    '@/lib/supabase/env': {},
    './env': { requireSupabaseConfig: () => ({ url: SITE_URL, publishableKey: 'sb_publishable_test' }) },
    '@supabase/ssr': { createServerClient: (_url, _key, options) => { cookieAdapter = options.cookies; return {}; } },
  });
  const request = new NextRequest(`${SITE_URL}/auth/callback`);
  const client = route.createRouteClient(request);
  cookieAdapter.setAll([{ name: 'first', value: 'one', options: { path: '/', httpOnly: true } }], { 'Cache-Control': 'private, no-store', Expires: '0', Pragma: 'no-cache' });
  cookieAdapter.setAll([{ name: 'second', value: 'two', options: { path: '/' } }], {});
  const response = client.withSession(NextResponse.redirect(`${SITE_URL}/account`));
  assert.equal(request.cookies.get('first').value, 'one');
  assert.equal(request.cookies.get('second').value, 'two');
  assert.equal(response.cookies.get('first').value, 'one');
  assert.equal(response.cookies.get('first').httpOnly, true);
  assert.equal(response.cookies.get('second').value, 'two');
  assert.equal(response.headers.get('expires'), '0');
  assert.equal(response.headers.get('pragma'), 'no-cache');
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
});

test('route clients do not share pending session cookies across requests', () => {
  const adapters = [];
  const route = loadTs('src/lib/supabase/route.ts', {
    './env': { requireSupabaseConfig: () => ({ url: SITE_URL, publishableKey: 'sb_publishable_test' }) },
    '@supabase/ssr': { createServerClient: (_url, _key, options) => { adapters.push(options.cookies); return {}; } },
  });
  const a = route.createRouteClient(new NextRequest(`${SITE_URL}/auth/callback`));
  adapters[0].setAll([{ name: 'user-a-session', value: 'fake', options: {} }], {});
  const b = route.createRouteClient(new NextRequest(`${SITE_URL}/auth/callback`));
  assert.equal(a.withSession(NextResponse.next()).cookies.get('user-a-session').value, 'fake');
  assert.equal(b.withSession(NextResponse.next()).cookies.get('user-a-session'), undefined);
});
