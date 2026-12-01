const teams = [
  { short: 'KN1GHTS', name: 'KN1GHTS', note: 'Chennai-based competitors and authors of the KN1GHTS case files.', url: 'https://ctf2026.hitcon.org/team/1090', source: 'HITCON scoreboard', position: [.49,.15], mobile: [.49,.12] },
  { short: 'DiceGang', name: 'DiceGang', note: 'The team behind DiceCTF, including its qualifiers and finals.', url: 'https://ctftime.org/team/109452/', source: 'CTFtime profile', position: [.20,.55], mobile: [.19,.32] },
  { short: 'perfect blue', name: 'perfect blue', note: 'An international team that publishes competition writeups.', url: 'https://ctftime.org/team/53802', source: 'CTFtime profile', position: [.62,.71], mobile: [.78,.37] },
  { short: 'Maple Mallard', name: 'Maple Mallard Magistrates', note: 'A collaboration between PPP, The Duck, and Maple Bacon.', url: 'https://ctftime.org/team/193591/', source: 'CTFtime profile', position: [.85,.38], mobile: [.26,.56] },
  { short: 'kalmarunionen', name: 'kalmarunionen', note: 'The Danish-led collective that runs KalmarCTF.', url: 'https://ctftime.org/team/114856', source: 'CTFtime profile', position: [.38,.90], mobile: [.66,.69] },
  { short: 'idek', name: 'idek', note: 'Organizers of idekCTF, a Jeopardy-style competition.', url: 'https://ctftime.org/team/157039/', source: 'CTFtime profile', position: [.89,.87], mobile: [.20,.83] },
  { short: 'PPP', name: 'Plaid Parliament of Pwning', note: 'A Carnegie Mellon team and the hosts of PlaidCTF.', url: 'https://ctftime.org/team/284/', source: 'CTFtime profile', position: [.54,.42], mobile: [.85,.87] },
];

const connections = [[0,1],[0,3],[0,6],[1,4],[1,6],[2,3],[2,4],[2,5],[2,6],[3,5],[3,6],[4,5]];
const mix = (a, b, progress) => a + (b - a) * progress;

export function mountNetwork(network, { signal, morph = false }) {
  const field = network.querySelector('.node-field');
  const canvas = network.querySelector('.network-canvas');
  const buttonWrap = network.querySelector('.node-buttons');
  buttonWrap.replaceChildren();
  const detail = network.querySelector('[data-node-detail]');
  const context = canvas.getContext('2d');
  let width = 0, height = 0;
  let ratio = 1;
  let progress = morph ? 0 : 1;
  let selection = -1;

  const buttons = teams.map((team, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'team-node';
    button.setAttribute('aria-label', team.name);
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<span class="node-pin" aria-hidden="true"></span><span class="node-name"></span>';
    button.querySelector('.node-name').textContent = team.short;
    button.addEventListener('click', () => select(index), { signal });
    buttonWrap.append(button);
    return button;
  });

  function select(index) {
    if (selection === index) return;
    if (selection >= 0) buttons[selection].setAttribute('aria-pressed', 'false');
    selection = index;
    buttons[selection].setAttribute('aria-pressed', 'true');
    const team = teams[index];
    const title = document.createElement('strong');
    title.textContent = team.name;
    const copy = document.createElement('p');
    copy.textContent = team.note;
    const link = document.createElement('a');
    link.href = team.url;
    link.textContent = team.source;
    link.className = 'text-link kicker';
    detail.replaceChildren(title, copy, link);
    draw();
  }

  function draw() {
    if (!width || !height) return;
    const mobile = field.closest('main').clientWidth < 680;
    const points = teams.map((team, index) => {
      const [goalX, goalY] = mobile ? team.mobile : team.position;
      const theta = index * 1.54;
      const originX = (mobile ? .56 : .69) + Math.cos(theta) * .055;
      const originY = .13 + index * .117;
      return [mix(originX, goalX, progress) * width, mix(originY, goalY, progress) * height];
    });
    for (const [index, button] of buttons.entries()) {
      const [x,y] = points[index];
      button.style.left = `${x}px`;
      button.style.top = `${y}px`;
    }

    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.lineWidth = 1.15;
    for (const [a,b] of connections) {
      const focused = a === selection || b === selection;
      context.strokeStyle = focused ? '#345ef09c' : '#2545ae39';
      context.setLineDash(focused ? [] : [4, 6]);
      const [x1,y1] = points[a];
      const [x2,y2] = points[b];
      context.beginPath();
      context.moveTo(x1,y1);
      context.lineTo(x2,y2);
      context.stroke();
    }
    context.setLineDash([]);
  }

  function resize() {
    width = field.clientWidth;
    height = field.clientHeight;
    ratio = Math.min(window.devicePixelRatio, 1.6);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    draw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(field);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  function setProgress(value) {
    progress = Math.max(0, Math.min(1, value));
    network.style.setProperty('--atlas-progress', progress);
    network.inert = morph && progress < .64;
    draw();
  }
  select(0);
  setProgress(progress);
  resize();
  return setProgress;
}
