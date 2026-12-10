import { startAuthentication, startRegistration } from '@simplewebauthn/browser';

// The trailing slash matches the deployed URLs, so POSTs are not redirected.
export async function api(path, signal, body) {
  const response = await fetch('/api/' + path + '/', {
    signal, ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The site could not complete the request. Try again.');
  return data;
}

function passkeyProblem(error, mode) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'AbortError':
      return mode === 'register'
        ? 'The passkey prompt closed or timed out. You can try again.'
        : 'No passkey was used. Check the handle, use the device that holds its passkey, or try again.';
    case 'InvalidStateError':
      return mode === 'register'
        ? 'This device already has a passkey for this site. Log in instead.'
        : 'This passkey cannot be used here. Try another device or security key.';
    case 'SecurityError':
      return 'Your browser rejected this address for passkeys. Open the site at its main https:// address.';
    case 'NotSupportedError':
      return 'This device does not support the passkey type the site asked for.';
    default:
      return error?.message || 'The passkey request failed. Try again.';
  }
}

function onSubmit(form, signal, action) {
  const button = form.querySelector('button[type="submit"],button:not([type])');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    const data = Object.fromEntries(new FormData(form));
    const status = form.querySelector('.form-status') ?? form.parentElement.querySelector('.form-status');
    status.textContent = '';
    try { await action(data, status); }
    catch (error) { if (!signal.aborted) status.textContent = error.message; }
    finally { button.disabled = false; }
  }, { signal });
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

const eventDate = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
const ticketDate = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' });

function mountEvents(root, signal) {
  const list = root.querySelector('[data-event-list]');
  const panel = root.querySelector('[data-events-editor]');
  const titleTag = root.dataset.barbaNamespace === 'home' ? 'h4' : 'h3';
  async function refresh() {
    try {
      const { events } = await api('events', signal);
      if (!events.length) {
        list.innerHTML = `
          <div class="ticket ticket--empty">
            <div class="ticket-copy">
              <${titleTag}>No events announced</${titleTag}>
              <p>The next KN1GHTS event will appear here once it’s confirmed. See our <a class="text-link" href="/fieldwork/#results">past competition results</a>.</p>
            </div>
          </div>`;
        return;
      }
      list.replaceChildren(...events.map(event => {
        const ticket = element('article', '', 'ticket');
        const date = element('time', ticketDate.format(event.starts), 'ticket-stub');
        date.dateTime = new Date(event.starts).toISOString();
        const copy = element('div', '', 'ticket-copy');
        copy.append(element('p', eventDate.format(event.starts) + ' IST · ' + event.venue, 'kicker'), element(titleTag, event.title), element('p', event.description));
        if (event.link) {
          const registration = element('a', 'Register for event', 'text-link');
          registration.href = event.link;
          copy.append(registration);
        }
        ticket.append(date, copy);
        return ticket;
      }));
    } catch (error) { if (!signal.aborted) list.textContent = error.message; }
  }
  void refresh();
  if (!panel) return;
  api('account', signal).then(account => { panel.hidden = !account.editor; }).catch(() => {});
  const form = panel.querySelector('[data-publish-event]');
  onSubmit(form, signal, async (data, status) => {
    await api('events', signal, { ...data, starts: Date.parse(data.starts + ':00+05:30') });
    form.reset();
    status.textContent = 'Event published.';
    await refresh();
  });
}

function mountWeekly(root, signal) {
  const title = root.querySelector('[data-challenge-title]');
  const solved = root.querySelector('[data-solved]');
  const panel = root.querySelector('[data-weekly-editor]');
  const submit = root.querySelector('.flag-form');
  let challenge;
  async function refresh() {
    try {
      const response = await api('weekly', signal);
      challenge = response.challenge;
      title.textContent = challenge.title;
      root.querySelector('[data-challenge-description]').textContent = challenge.description;
      root.querySelector('[data-evidence]').textContent = challenge.evidence;
      root.querySelector('.evidence-panel').hidden = false;
      solved.hidden = !response.solved;
      submit.hidden = false;
    } catch (error) { if (!signal.aborted) title.textContent = error.message; }
  }
  void refresh();
  api('account', signal).then(account => { panel.hidden = !account.editor; }).catch(() => {});
  onSubmit(submit, signal, async (data, status) => {
    const result = await api('weekly/solve', signal, { id: challenge.id, flag: data.flag });
    status.textContent = result.correct ? (result.saved ? 'Correct. Solve saved to your account.' : 'Correct. You solved this week’s challenge.') : 'That flag didn’t match. Try again.';
    if (result.correct) {
      solved.hidden = false;
      root.querySelector('[data-save-note]').hidden = result.saved;
    }
  });
  root.querySelector('[data-evidence-download]').addEventListener('click', () => {
    const object = URL.createObjectURL(new Blob([challenge.evidence + '\n'], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = object;
    link.download = challenge.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(object), 1000);
  }, { signal });
  const editor = root.querySelector('[data-publish-weekly]');
  const input = editor.querySelector('[data-evidence-file]');
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    const status = editor.querySelector('.form-status');
    if (file.size > 16000 || !file.name.toLowerCase().endsWith('.txt')) { status.textContent = 'Choose a small text file.'; return; }
    try {
      const contents = await file.text();
      if (contents.length > 4000) { status.textContent = 'Evidence can contain up to 4,000 characters.'; return; }
      editor.elements.evidence.value = contents;
      status.textContent = 'Evidence loaded.';
    } catch { status.textContent = 'This file couldn’t be read.'; }
  }, { signal });
  onSubmit(editor, signal, async (data, status) => {
    await api('weekly', signal, data);
    editor.reset();
    submit.reset();
    submit.querySelector('.form-status').textContent = '';
    root.querySelector('[data-save-note]').hidden = true;
    status.textContent = 'Weekly challenge published.';
    await refresh();
  });
}

function mountAccount(root, signal) {
  const form = root.querySelector('[data-account-flow]');
  const status = root.querySelector('.form-status');
  const session = root.querySelector('.account-session');
  const mode = form.dataset.accountFlow;
  function show(handle) {
    form.hidden = Boolean(handle);
    session.hidden = !handle;
    if (handle) session.querySelector('[data-account-greeting]').textContent = 'Signed in as @' + handle;
  }
  const submit = form.querySelector('button');
  api('account', signal).then(account => {
    show(account.handle);
    if (account.accounts === false) {
      submit.disabled = true;
      status.textContent = 'Accounts are not enabled on this deployment yet. You can still solve the weekly challenge without one.';
    }
  }).catch(error => {
    if (!signal.aborted) status.textContent = error.message;
  });
  onSubmit(form, signal, async (data, feedback) => {
    if (!window.isSecureContext) { feedback.textContent = 'Passkeys need a secure page. Open the site over https:// (or localhost).'; return; }
    if (!window.PublicKeyCredential) { feedback.textContent = 'This browser does not support passkeys. Try an up-to-date Chrome, Safari, Edge or Firefox.'; return; }
    const { nonce, options } = await api(mode + '/options', signal, data);
    let credential;
    try {
      credential = await (mode === 'register' ? startRegistration : startAuthentication)({ optionsJSON: options });
    } catch (error) {
      feedback.textContent = passkeyProblem(error, mode);
      return;
    }
    if (signal.aborted) return;
    const account = await api(mode + '/verify', signal, { nonce, credential });
    show(account.handle);
    feedback.textContent = mode === 'register' ? 'Account created.' : 'You’re signed in.';
  });

  root.querySelector('[data-signout]').addEventListener('click', async () => {
    try { await api('sign-out', signal, {}); show(null); status.textContent = 'You’re signed out.'; }
    catch (error) { if (!signal.aborted) status.textContent = error.message; }
  }, { signal });
}

export function mountFieldPages(root, signal) {
  const page = root.dataset.barbaNamespace;
  if (root.querySelector('[data-event-list]')) mountEvents(root, signal);
  if (page === 'weekly') mountWeekly(root, signal);
  if (['access', 'login', 'register'].includes(page)) mountAccount(root, signal);
}
