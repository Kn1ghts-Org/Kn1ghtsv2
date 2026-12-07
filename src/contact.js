const topics = {
  event: 'CTFs and events', challenge: 'Challenge feedback',
  collaboration: 'Collaboration', other: 'Something else',
};

function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

async function renderInbox(root, signal) {
  const response = await fetch('/api/contact/inbox/', { signal });
  if (!response.ok) return;
  const { messages } = await response.json();
  const board = root.querySelector('[data-contact-inbox]');
  const items = board.querySelector('[data-inbox-items]');
  if (!messages.length) items.append(node('p', 'No messages yet.'));
  for (const message of messages) {
    const record = document.createElement('details');
    const summary = node('summary', topics[message.topic] + ' · ' + message.name);
    const email = node('p', message.email);
    const time = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(message.sent);
    record.append(summary, node('p', time + ' IST'), email, node('p', message.message));
    items.append(record);
  }
  board.hidden = false;
}

export function mountContact(root, gsap, signal, reduced) {
  if (root.dataset.barbaNamespace !== 'contact') return;
  const desk = root.querySelector('[data-workshop]');
  const form = root.querySelector('[data-contact-form]');
  const status = form.querySelector('.contact-status');
  const button = form.querySelector('.press');
  let id;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = 'Sending…';
    status.classList.remove('is-sent');
    id ??= crypto.randomUUID();
    try {
      const response = await fetch('/api/contact/', {
        method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...Object.fromEntries(new FormData(form)) }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? 'The message could not be sent.');
      form.reset();
      id = undefined;
      status.textContent = 'Message received. The crew will reply by email.';
      status.classList.add('is-sent');
      desk.dispatchEvent(new Event('contact-received'));
    } catch (error) {
      if (!signal.aborted) status.textContent = error.message;
    } finally { button.disabled = false; }
  }, { signal });
  form.addEventListener('input', () => { if (!button.disabled) id = undefined; }, { signal });
  fetch('/api/account/', { signal }).then(response => response.ok ? response.json() : null)
    .then(account => { if (account?.editor) return renderInbox(root, signal); }).catch(() => {});
  import('./contact-workshop.js').then(({ startWorkshop }) => {
    if (!signal.aborted) startWorkshop(desk, gsap, signal, reduced);
  }).catch(() => {});
}
