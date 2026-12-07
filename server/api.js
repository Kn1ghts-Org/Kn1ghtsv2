import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server';

const apiCookie = '__Host-kn1ghts_session';
const localCookie = 'kn1ghts_local_session';
const sessionSeconds = 60 * 60 * 24 * 7;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const starter = {
  id: 'first-signal',
  title: 'First Signal',
  description: 'The radio operator moved every letter one place forward in the alphabet. Move the letters one place back to read the original flag. Digits and punctuation stayed where they were.',
  evidence: 'LO1HIUT{GJSTU_TJHOBM}',
  flag: 'kn1ghts{first_signal}',
};

const json = (data, status = 200, headers = {}) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store', ...headers },
});
const problem = (error, status = 400) => json({ error }, status);
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))), b => b.toString(16).padStart(2, '0')).join('');
const normalizeFlag = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const base64 = bytes => btoa(String.fromCharCode(...bytes));
const fromBase64 = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
const clean = (value, size) => typeof value === 'string' ? value.trim().slice(0, size) : '';

// Editors are passkey accounts listed in KN1GHTS_EDITOR_HANDLES (comma-separated).
// Register the handle first, then add it to the list, so nobody else can claim it.
function isEditor(account, env) {
  if (!account) return false;
  const handles = String(env.KN1GHTS_EDITOR_HANDLES ?? '').toLowerCase().split(',').map(handle => handle.trim()).filter(Boolean);
  return handles.includes(account.handle);
}

function cookie(request, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:';
  return `${secure ? apiCookie : localCookie}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

async function sessionToken(request) {
  const name = new URL(request.url).protocol === 'https:' ? apiCookie : localCookie;
  const found = request.headers.get('cookie')?.split(';').map(item => item.trim()).find(item => item.startsWith(name + '='));
  const value = found?.slice(name.length + 1);
  return /^[a-f0-9]{64}$/.test(value ?? '') ? digest(value) : null;
}

async function currentAccount(request, db) {
  const key = await sessionToken(request);
  return key ? db.prepare('SELECT accounts.id, accounts.handle FROM sessions JOIN accounts ON accounts.id = sessions.account_id WHERE token = ? AND expiry > ?').bind(key, Date.now()).first() : null;
}

async function signIn(request, db, account) {
  const value = token();
  const previous = await sessionToken(request);
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expiry <= ? OR token = ?').bind(Date.now(), previous),
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await digest(value), account.id, Date.now() + sessionSeconds * 1000),
  ]);
  return json({ handle: account.handle }, 200, { 'Set-Cookie': cookie(request, value, sessionSeconds) });
}

async function readBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json') || !request.body) return null;
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32768) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { data.set(part, offset); offset += part.length; }
  try { return JSON.parse(decoder.decode(data)); } catch { return null; }
}

async function issueOptions(request, env, body, purpose) {
  const handle = clean(body.handle, 49).toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{2,23}$/.test(handle)) return problem('Use 3–24 letters, numbers, hyphens, or underscores.');
  const db = env.DB;
  const rpID = new URL(request.url).hostname;
  const user = await db.prepare('SELECT id, credential_id FROM accounts WHERE handle = ?').bind(handle).first();
  if (purpose === 'register' && user) return problem('That handle is taken.', 409);
  const id = user?.id ?? crypto.randomUUID();
  // Use a randomized credential identifier for unknown handles to keep the options indistinguishable.
  const options = purpose === 'register'
    ? await generateRegistrationOptions({
      rpName: 'KN1GHTS', rpID, userName: handle, userID: encoder.encode(id), attestationType: 'none',
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' }, supportedAlgorithmIDs: [-7, -257],
    })
    : await generateAuthenticationOptions({
      rpID, userVerification: 'required', allowCredentials: [{ id: user?.credential_id ?? token() }],
    });
  const nonce = token();
  await db.batch([
    db.prepare('DELETE FROM pending_webauthn WHERE expiry <= ?').bind(Date.now()),
    db.prepare('INSERT INTO pending_webauthn VALUES (?, ?, ?, ?, ?, ?)').bind(await digest(nonce), options.challenge, id, handle, purpose, Date.now() + 180000),
  ]);
  return json({ nonce, options });
}

async function verifyOptions(request, env, body, purpose) {
  if (!/^[a-f0-9]{64}$/.test(body.nonce ?? '') || !body.credential?.response) return problem('Start a fresh passkey request.');
  const db = env.DB;
  const nonce = await digest(body.nonce);
  const pending = await db.prepare('DELETE FROM pending_webauthn WHERE token = ? AND purpose = ? AND expiry > ? RETURNING challenge, account_id, handle')
    .bind(nonce, purpose, Date.now()).first();
  if (!pending) return problem('This passkey request expired. Try again.');
  const url = new URL(request.url);
  const expected = { expectedChallenge: pending.challenge, expectedOrigin: url.origin, expectedRPID: url.hostname, requireUserVerification: true };
  if (purpose === 'register') {
    let result;
    try { result = await verifyRegistrationResponse({ ...expected, response: body.credential }); }
    catch { return problem('The passkey could not be verified.', 401); }
    if (!result.verified || !result.registrationInfo) return problem('The passkey could not be verified.', 401);
    const { id, counter, publicKey } = result.registrationInfo.credential;
    const row = await db.prepare('INSERT INTO accounts VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id, handle')
      .bind(pending.account_id, pending.handle, id, base64(publicKey), counter).first();
    return row ? signIn(request, db, row) : problem('That handle or passkey is already registered.', 409);
  }

  const account = await db.prepare('SELECT * FROM accounts WHERE id = ?').bind(pending.account_id).first();
  if (!account) return problem('The sign-in could not be verified.', 401);
  let result;
  try {
    result = await verifyAuthenticationResponse({
      ...expected, response: body.credential,
      credential: { id: account.credential_id, publicKey: fromBase64(account.public_key), counter: account.counter },
    });
  } catch { return problem('The sign-in could not be verified.', 401); }
  if (!result.verified) return problem('The sign-in could not be verified.', 401);
  await db.prepare('UPDATE accounts SET counter = max(counter, ?) WHERE id = ?').bind(result.authenticationInfo.newCounter, account.id).run();
  return signIn(request, db, account);
}

async function currentChallenge(db) {
  return await db.prepare('SELECT * FROM challenges ORDER BY published DESC, id DESC LIMIT 1').first() ?? starter;
}

export async function serveApi(request, env) {
  if (!env.DB) return problem('The site database is unavailable.', 503);
  const url = new URL(request.url);
  const { origin } = url;
  const pathname = url.pathname.replace(/\/+$/, '');
  const db = env.DB;
  const editor = async () => isEditor(await currentAccount(request, db), env);
  if (request.method === 'GET') {
    if (pathname === '/api/account') {
      const account = await currentAccount(request, db);
      return json({ handle: account?.handle ?? null, editor: isEditor(account, env), accounts: true });
    }
    if (pathname === '/api/events') {
      const { results } = await db.prepare('SELECT * FROM events WHERE starts >= ? ORDER BY starts ASC LIMIT 40').bind(Date.now()).all();
      return json({ events: results });
    }
    if (pathname === '/api/contact/inbox') {
      if (!await editor()) return problem('Editor access is required.', 403);
      const { results } = await db.prepare('SELECT id, name, email, topic, message, sent FROM contact_messages ORDER BY sent DESC LIMIT 50').all();
      return json({ messages: results });
    }
    if (pathname === '/api/weekly') {
      const { flag, ...challenge } = await currentChallenge(db);
      const account = await currentAccount(request, db);
      const solved = account && await db.prepare('SELECT solved FROM solves WHERE account_id = ? AND challenge_id = ?').bind(account.id, challenge.id).first();
      return json({ challenge, solved: Boolean(solved) });
    }
    return problem('Page not found.', 404);
  }
  if (request.method !== 'POST') return problem('Method not allowed.', 405);
  if (request.headers.get('origin') !== origin) return problem('Invalid request origin.', 403);
  const body = await readBody(request);
  if (!body || Array.isArray(body) || typeof body !== 'object') return problem('Invalid request.');
  if (pathname === '/api/contact') {
    const name = clean(body.name, 100);
    const email = clean(body.email, 254);
    const message = clean(body.message, 2000);
    const topic = clean(body.topic, 20);
    const id = body.id;
    if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id) || !name ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10 ||
      !['event', 'challenge', 'collaboration', 'other'].includes(topic)) {
      return problem('Enter a name, valid email, topic and a message of at least 10 characters.');
    }
    const principal = (await currentAccount(request, db))?.id ?? env.clientAddress?.(request) ?? email.toLowerCase();
    const author = await digest('contact:' + principal);
    const now = Date.now();
    const accepted = await db.prepare(
      'INSERT INTO contact_messages (id, name, email, topic, message, sent, author) SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT count(*) FROM contact_messages WHERE author = ? AND sent > ?) < 6 ON CONFLICT(id) DO NOTHING RETURNING id',
    ).bind(id, name, email, topic, message, now, author, author, now - 3600000).first();
    if (accepted) return json({ received: true }, 201);
    const alreadySent = await db.prepare('SELECT id FROM contact_messages WHERE id = ? AND author = ?').bind(id, author).first();
    return alreadySent ? json({ received: true }) : problem('This inbox is taking a short break. Try again later.', 429);
  }
  if (pathname === '/api/sign-out') {
    const key = await sessionToken(request);
    if (key) await db.prepare('DELETE FROM sessions WHERE token = ?').bind(key).run();
    return json({}, 200, { 'Set-Cookie': cookie(request, '', 0) });
  }
  const flow = /^\/api\/(register|login)\/(options|verify)$/.exec(pathname);
  if (flow) return flow[2] === 'options' ? issueOptions(request, env, body, flow[1]) : verifyOptions(request, env, body, flow[1]);
  if (pathname === '/api/weekly/solve') {
    const challenge = await currentChallenge(db);
    if (body.id !== challenge.id) return problem('A new challenge is up. Reload this page and try it.', 409);
    if (normalizeFlag(body.flag) !== challenge.flag) return json({ correct: false });
    const account = await currentAccount(request, db);
    if (account) await db.prepare('INSERT OR IGNORE INTO solves VALUES (?, ?, ?)').bind(account.id, challenge.id, Date.now()).run();
    return json({ correct: true, saved: Boolean(account) });
  }
  if (!await editor()) return problem('Editor access is required.', 403);
  if (pathname === '/api/events') {
    const title = clean(body.title, 100), venue = clean(body.venue, 100), description = clean(body.description, 1200);
    const link = clean(body.link, 500), starts = Number(body.starts);
    let linkAllowed = !link;
    try { if (link) linkAllowed = new URL(link).protocol === 'https:'; } catch { linkAllowed = false; }
    if (!title || !venue || !description || !Number.isSafeInteger(starts) || starts <= Date.now() || starts > 4102444800000 || !linkAllowed) {
      return problem('Provide a title, venue, future start time and description. Registration links must use HTTPS.');
    }
    await db.prepare('INSERT INTO events VALUES (?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), title, starts, venue, description, link).run();
    return json({}, 201);
  }
  if (pathname === '/api/weekly') {
    const title = clean(body.title, 100), description = clean(body.description, 1400), evidence = clean(body.evidence, 4000), flag = normalizeFlag(body.flag);
    if (!title || !description || !evidence || !/^kn1ghts\{[a-z0-9_-]{1,80}\}$/.test(flag)) {
      return problem('Provide a title, prompt, evidence and a flag in the kn1ghts{answer} format.');
    }
    await db.prepare('INSERT INTO challenges VALUES (?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), title, description, evidence, flag, Date.now()).run();
    return json({}, 201);
  }
  return problem('Page not found.', 404);
}

// Used when no database is configured: public practice only, no accounts.
export async function servePublicApi(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');
  const endpoint = path === '/api/index' || path === '/api'
    ? url.searchParams.get('endpoint')?.replace(/\/$/, '')
    : path.slice('/api/'.length);
  if (request.method === 'GET') {
    if (endpoint === 'account') return json({ handle: null, editor: false, accounts: false });
    if (endpoint === 'events') return json({ events: [] });
    if (endpoint === 'weekly') {
      const { flag, ...challenge } = starter;
      return json({ challenge, solved: false });
    }
    if (endpoint === 'contact/inbox') return problem('The inbox is available on the private KN1GHTS site.', 403);
  }
  if (request.method === 'POST') {
    if (request.headers.get('origin') !== url.origin) return problem('Invalid request origin.', 403);
    if (endpoint === 'weekly/solve') {
      const body = await readBody(request);
      if (body?.id !== starter.id) return problem('Reload this page and try again.', 409);
      return json({ correct: normalizeFlag(body.flag) === starter.flag, saved: false });
    }
    if (endpoint === 'contact') return problem('Use Email us directly to send a message from this site.', 503);
    if (/^(login|register)\/(options|verify)$/.test(endpoint ?? '')) {
      return problem('Accounts are not enabled on this deployment yet.', 503);
    }
  }
  return problem('Page not found.', 404);
}
