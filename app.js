'use strict';

// Services shown on the page. `probe` is what the visitor's browser tries to reach.
const SERVICES = ['web', 'cat', 'apk', 'upd', 'rep', 'sug', 'gh'];
const PROBES = {
  web: 'https://recompa.app/icon.png',
  cat: 'https://recompa.app/icon.png',
  apk: 'https://files.recompa.app/version.json',
  upd: 'https://files.recompa.app/version.json',
  rep: 'https://feedback.recompa.app/',
  sug: 'https://feedback.recompa.app/',
  gh: 'https://github.com/favicon.ico',
};
const PROBE_TIMEOUT = 8000;
const STALE_HOURS = 7; // the checker writes at least every 6 h

const STRINGS = {
  es: {
    navHome: 'Inicio', navCatalog: 'Catálogo', navStatus: 'Estado',
    title: 'Estado del servicio',
    sub: 'Comprobamos cada 5 minutos que todo funciona. Si algo falla, aquí lo verás primero.',
    names: {
      web: ['Web', 'recompa.app'],
      cat: ['Catálogo de ports', 'La lista de ports que descarga la app'],
      apk: ['Descargas de Recompa', 'El APK de la app'],
      upd: ['Actualizaciones de la app', 'Aviso de nueva versión dentro de la app'],
      rep: ['Reportes y valoraciones', 'Enviar y ver si un port funciona'],
      sug: ['Sugerencias', 'Proponer ports nuevos'],
      gh: ['Descargas de ports', 'Los APK de cada port (GitHub)'],
    },
    colService: 'Servicio', colServer: 'Servidor', colYou: 'Tu conexión',
    st: { ok: 'Funciona', bad: 'Caído', liga: 'Bloqueado', wait: 'Probando…', unknown: 'Sin datos' },
    lgOk: 'Funciona', lgLiga: 'Bloqueado por LaLiga', lgBad: 'Caído',
    footNote: '<b>Servidor</b>: lo que ve nuestro comprobador automático. <b>Tu conexión</b>: lo que ve tu navegador ahora mismo desde tu red. Si el servidor está en verde pero tu conexión en naranja, el problema está entre tu operadora y Cloudflare.',
    okTitle: 'Todo funciona', okText: c => `Última comprobación ${c}.`,
    badTitle: 'Algunos servicios están caídos', badText: (list, c) => `Con problemas: ${list}. Última comprobación ${c}.`,
    blockTitle: 'Recompa funciona, pero tu operadora lo está bloqueando',
    blockText: 'Nuestro servidor lo ve todo bien. Desde tu conexión no llegamos a Cloudflare.',
    unreachTitle: 'Desde tu conexión no llegamos a Recompa',
    unreachText: 'Nuestro servidor lo ve todo bien. Puede ser tu red, un bloqueo o un cortafuegos.',
    checking: 'Comprobando…', checkingText: 'Cargando el estado.',
    noData: 'No hemos podido cargar el estado', noDataText: 'Prueba a recargar la página en unos minutos.',
    stale: t => `El comprobador automático no ha enviado datos desde ${t}. Lo que ves puede estar desactualizado.`,
    ligaTitle: 'Bloqueo de LaLiga activo en España',
    ligaText: 'Durante los partidos, algunas operadoras españolas bloquean por orden judicial miles de direcciones IP de Cloudflare para cortar el fútbol pirata. Recompa usa Cloudflare, así que <b>puede que no te cargue aunque esté funcionando</b>. No es un fallo de Recompa ni de tu móvil.',
    ligaTips: ['Lo normal es que se arregle solo al acabar el partido.', 'Prueba con datos móviles de otra operadora o con una VPN.', 'Cambiar de DNS <b>no</b> sirve: el bloqueo es por IP.', 'Los ports que ya tienes instalados funcionan igual.'],
    ligaSource: 'Datos de bloqueo:', ligaSince: t => ` · desde ${t}`,
    last30: 'Últimos 30 días', ago30: 'hace 30 días', today: 'hoy',
    ligaRow: 'Bloqueo de LaLiga en España', days: n => n === 1 ? '1 día' : `${n} días`,
    incidents: 'Incidencias recientes', noIncidents: 'Sin incidencias en los últimos 30 días.',
    tagLiga: 'LaLiga', tagDown: 'Caída',
    incLiga: isps => `Bloqueo de IPs de Cloudflare${isps ? ' en ' + isps : ''}.`,
    incDown: name => `${name} no respondía.`, ongoing: 'en curso',
    ago: { now: 'ahora mismo', min: n => `hace ${n} min`, h: n => `hace ${n} h`, d: n => `hace ${n} días` },
  },
  en: {
    navHome: 'Home', navCatalog: 'Catalog', navStatus: 'Status',
    title: 'Service status',
    sub: 'We check every 5 minutes that everything works. If something breaks, you will see it here first.',
    names: {
      web: ['Website', 'recompa.app'],
      cat: ['Port catalog', 'The list of ports the app downloads'],
      apk: ['Recompa downloads', 'The app APK'],
      upd: ['App updates', 'New version notice inside the app'],
      rep: ['Reports and ratings', 'Send and see whether a port works'],
      sug: ['Suggestions', 'Suggest new ports'],
      gh: ['Port downloads', 'Each port\'s APK (GitHub)'],
    },
    colService: 'Service', colServer: 'Server', colYou: 'Your connection',
    st: { ok: 'Working', bad: 'Down', liga: 'Blocked', wait: 'Testing…', unknown: 'No data' },
    lgOk: 'Working', lgLiga: 'Blocked by LaLiga', lgBad: 'Down',
    footNote: '<b>Server</b>: what our automatic checker sees. <b>Your connection</b>: what your browser sees right now from your network. If the server is green but your connection is orange, the problem is between your ISP and Cloudflare.',
    okTitle: 'All systems working', okText: c => `Last check ${c}.`,
    badTitle: 'Some services are down', badText: (list, c) => `Affected: ${list}. Last check ${c}.`,
    blockTitle: 'Recompa works, but your ISP is blocking it',
    blockText: 'Our server sees everything working. From your connection we cannot reach Cloudflare.',
    unreachTitle: 'We cannot reach Recompa from your connection',
    unreachText: 'Our server sees everything working. It may be your network, a block or a firewall.',
    checking: 'Checking…', checkingText: 'Loading status.',
    noData: 'Could not load the status', noDataText: 'Try reloading the page in a few minutes.',
    stale: t => `The automatic checker has not sent data since ${t}. What you see may be out of date.`,
    ligaTitle: 'LaLiga block active in Spain',
    ligaText: 'During matches, some Spanish ISPs block thousands of Cloudflare IP addresses by court order to stop football piracy. Recompa uses Cloudflare, so <b>it may not load for you even though it is working</b>. It is not a fault in Recompa or your device.',
    ligaTips: ['It usually fixes itself when the match ends.', 'Try mobile data from another carrier or a VPN.', 'Changing DNS does <b>not</b> help: the block is by IP.', 'Ports you already installed keep working.'],
    ligaSource: 'Block data:', ligaSince: t => ` · since ${t}`,
    last30: 'Last 30 days', ago30: '30 days ago', today: 'today',
    ligaRow: 'LaLiga block in Spain', days: n => n === 1 ? '1 day' : `${n} days`,
    incidents: 'Recent incidents', noIncidents: 'No incidents in the last 30 days.',
    tagLiga: 'LaLiga', tagDown: 'Outage',
    incLiga: isps => `Cloudflare IPs blocked${isps ? ' on ' + isps : ''}.`,
    incDown: name => `${name} was not responding.`, ongoing: 'ongoing',
    ago: { now: 'just now', min: n => `${n} min ago`, h: n => `${n} h ago`, d: n => `${n} days ago` },
  },
};

const ICONS = {
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  bad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg>',
};
const ISP_NAMES = ['Movistar', 'DIGI', 'Vodafone', 'Orange', 'MásMóvil'];

let lang = localStorage.getItem('lang') || (navigator.language || 'es').slice(0, 2);
if (!STRINGS[lang]) lang = 'en';
let T = STRINGS[lang];
let status = null;          // status.json
let loadFailed = false;
const probes = {};          // id -> 'wait' | 'ok' | 'fail'

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function ago(iso) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 1) return T.ago.now;
  if (m < 60) return T.ago.min(m);
  if (m < 48 * 60) return T.ago.h(Math.round(m / 60));
  return T.ago.d(Math.round(m / 1440));
}
function fmt(iso, withDate = true) {
  return new Date(iso).toLocaleString(lang, withDate
    ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
    : { hour: '2-digit', minute: '2-digit' });
}
function sameDay(a, b) { return new Date(a).toDateString() === new Date(b).toDateString(); }

function serverState(id) {
  if (!status || !status.services || !status.services[id]) return 'unknown';
  return status.services[id].state === 'down' ? 'bad' : 'ok';
}
function youState(id) {
  const p = probes[id];
  if (!p || p === 'wait') return 'wait';
  if (p === 'ok') return 'ok';
  if (serverState(id) === 'bad') return 'bad';
  return 'liga';
}
const ligaActive = () => !!(status && status.laliga && status.laliga.active);

function applyStatic() {
  document.documentElement.lang = lang;
  document.title = `${T.title} · Recompa`;
  document.querySelectorAll('[data-t]').forEach(el => {
    const v = T[el.dataset.t];
    if (typeof v !== 'string') return;
    if ('html' in el.dataset) el.innerHTML = v; else el.textContent = v;
  });
  $('ligaTips').innerHTML = T.ligaTips.map(t => `<li>${t}</li>`).join('');
  $('lang').textContent = lang === 'es' ? 'EN' : 'ES';
}

function renderSummary() {
  const sum = $('summary');
  let cls, icon, title, text;
  const checked = status && status.checked ? ago(status.checked) : '';
  const down = SERVICES.filter(id => serverState(id) === 'bad');
  const cfIds = SERVICES.filter(id => id !== 'gh');
  const done = cfIds.every(id => probes[id] && probes[id] !== 'wait');
  const youFail = cfIds.filter(id => probes[id] === 'fail' && serverState(id) !== 'bad');
  if (!status && !loadFailed) {
    [cls, icon, title, text] = ['', 'ok', T.checking, T.checkingText];
  } else if (!status) {
    [cls, icon, title, text] = ['s-bad', 'bad', T.noData, T.noDataText];
  } else if (down.length) {
    [cls, icon, title, text] = ['s-bad', 'bad', T.badTitle, T.badText(down.map(id => T.names[id][0]).join(', '), checked)];
  } else if (done && youFail.length) {
    [cls, icon, title, text] = ligaActive()
      ? ['s-liga', 'bad', T.blockTitle, T.blockText]
      : ['s-liga', 'bad', T.unreachTitle, T.unreachText];
  } else {
    [cls, icon, title, text] = ['s-ok', 'ok', T.okTitle, T.okText(checked)];
  }
  sum.className = 'summary ' + cls;
  $('sumIcon').innerHTML = ICONS[icon];
  $('sumTitle').textContent = title;
  $('sumText').textContent = text;

  const stale = status && status.updated && (Date.now() - Date.parse(status.updated)) > STALE_HOURS * 3600e3;
  $('stale').classList.toggle('show', !!stale);
  if (stale) $('stale').textContent = T.stale(fmt(status.updated));
}

function renderLiga() {
  const on = ligaActive();
  $('liga').classList.toggle('show', on);
  if (!on) return;
  const active = new Set(status.laliga.isps || []);
  $('isps').innerHTML = ISP_NAMES.map(n => `<span class="isp${active.size && !active.has(n) ? ' off' : ''}">${esc(n)}</span>`).join('');
  $('ligaWhen').textContent = status.laliga.since ? T.ligaSince(fmt(status.laliga.since)) : '';
}

function col(st) { return `<div class="col"><i class="dot ${st === 'unknown' ? 'wait' : st}"></i><span class="txt">${T.st[st]}</span></div>`; }
function renderRows() {
  $('rows').innerHTML = SERVICES.map(id => {
    const [n, d] = T.names[id];
    // A LaLiga block only affects Cloudflare; GitHub failing from the browser counts as plain unreachable.
    let you = youState(id);
    if (id === 'gh' && you === 'liga') you = 'bad';
    return `<div class="row"><div><b>${esc(n)}</b><span class="desc">${esc(d)}</span></div>${col(serverState(id))}${col(you)}</div>`;
  }).join('');
}

function renderHistory() {
  const days = (status && status.days) || [];
  const byDate = Object.fromEntries(days.map(d => [d.date, d]));
  const dates = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10));
  const rows = [['web', T.names.web[0]], ['cat', T.names.cat[0]], ['rep', T.names.rep[0]], ['apk', T.names.apk[0]]];
  const pct = id => {
    let checks = 0, fail = 0;
    for (const d of days) { checks += d.checks || 0; fail += (d.fail && d.fail[id]) || 0; }
    if (!checks) return '—';
    return (100 * (1 - fail / checks)).toLocaleString(lang, { maximumFractionDigits: 2 }) + ' %';
  };
  let html = rows.map(([id, name]) => `<div class="bars"><div class="lbl">${esc(name)}<span>${pct(id)}</span></div><div class="strip">${
    dates.map(dt => {
      const d = byDate[dt];
      const c = !d ? '' : ((d.fail && d.fail[id]) ? 'b' : '');
      const style = !d ? ' style="background:var(--surface-2)"' : '';
      return `<i class="${c}"${style} title="${dt}"></i>`;
    }).join('')}</div><div class="strip-ax"><span>${T.ago30}</span><span>${T.today}</span></div></div>`).join('');
  const ligaDays = dates.filter(dt => byDate[dt] && byDate[dt].laliga > 0).length;
  html += `<div class="bars"><div class="lbl">${esc(T.ligaRow)}<span>${T.days(ligaDays)}</span></div><div class="strip">${
    dates.map(dt => {
      const on = byDate[dt] && byDate[dt].laliga > 0;
      return `<i class="${on ? 'l' : ''}"${on ? '' : ' style="background:var(--surface-2)"'} title="${dt}"></i>`;
    }).join('')}</div><div class="strip-ax"><span>${T.ago30}</span><span>${T.today}</span></div></div>`;
  $('history').innerHTML = html;
}

function renderEvents() {
  const list = ((status && status.incidents) || []).slice().sort((a, b) => b.start.localeCompare(a.start)).slice(0, 10);
  if (!list.length) { $('events').innerHTML = `<li class="empty">${T.noIncidents}</li>`; return; }
  $('events').innerHTML = list.map(ev => {
    const end = ev.end ? (sameDay(ev.start, ev.end) ? fmt(ev.end, false) : fmt(ev.end)) : T.ongoing;
    const liga = ev.type === 'laliga';
    const isps = (ev.isps || []).join(', ');
    const text = liga ? T.incLiga(isps) : T.incDown((T.names[ev.service] || [ev.service])[0]);
    return `<li><time>${fmt(ev.start)} – ${end}</time><div><span class="tag ${liga ? 'l' : 'b'}">${liga ? T.tagLiga : T.tagDown}</span>${esc(text)}</div></li>`;
  }).join('');
}

function render() {
  applyStatic();
  renderSummary();
  renderLiga();
  renderRows();
  renderHistory();
  renderEvents();
}

async function probe(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), PROBE_TIMEOUT);
  try {
    const sep = url.includes('?') ? '&' : '?';
    await fetch(`${url}${sep}t=${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: ctl.signal });
    return 'ok';
  } catch (e) {
    return 'fail';
  } finally {
    clearTimeout(timer);
  }
}

async function runProbes() {
  SERVICES.forEach(id => { probes[id] = 'wait'; });
  render();
  const urls = [...new Set(Object.values(PROBES))];
  const results = Object.fromEntries(await Promise.all(urls.map(async u => [u, await probe(u)])));
  SERVICES.forEach(id => { probes[id] = results[PROBES[id]]; });
  render();
}

async function loadStatus() {
  try {
    const r = await fetch(`status.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    status = await r.json();
    loadFailed = false;
  } catch (e) {
    loadFailed = true;
  }
  render();
}

// ?demo=ok|liga|down shows a fixed scenario without network checks.
function demo(name) {
  const now = new Date().toISOString();
  const svc = Object.fromEntries(SERVICES.map(id => [id, { state: 'ok', since: now }]));
  if (name === 'down') svc.rep.state = 'down';
  status = { updated: now, checked: now, services: svc,
    laliga: { active: name === 'liga', since: now, isps: ISP_NAMES }, days: [], incidents: [] };
  SERVICES.forEach(id => { probes[id] = 'ok'; });
  if (name === 'liga') SERVICES.filter(id => id !== 'gh').forEach(id => { probes[id] = 'fail'; });
  if (name === 'down') { probes.rep = 'fail'; probes.sug = 'ok'; }
  render();
}

$('lang').onclick = () => {
  lang = lang === 'es' ? 'en' : 'es';
  T = STRINGS[lang];
  localStorage.setItem('lang', lang);
  render();
};

const demoName = new URLSearchParams(location.search).get('demo');
if (demoName) {
  $('mock').hidden = false;
  document.querySelectorAll('#mock button').forEach(b => b.onclick = () => demo(b.dataset.s));
  demo(demoName);
} else {
  loadStatus().then(runProbes);
  setInterval(() => loadStatus(), 120e3);
}
