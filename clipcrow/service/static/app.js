// ClipCrow web UI. No framework, no build step. Every value that came from a job (file names, model text)
// is inserted as text, never parsed as markup, and there are no inline handlers (the CSP forbids them).
// Look and feel: read docs/ui.md before adding a screen or a control (shared classes, tokens only, every input styled like a field, both themes).

import { LEGAL, LEGAL_UPDATED, CONTACT } from '/legal.js';

const app = document.getElementById('app');
const banner = document.getElementById('banner');
const state = { config: null };

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'style') Object.assign(node.style, v);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

function icon(name, size = 22) {          // drawn by the stylesheet (a CSS mask), so no markup is built here
  const i = el('span', { class: `i i-${name}`, 'aria-hidden': 'true' });
  i.style.width = i.style.height = `${size}px`;
  return i;
}

// ---- small help: an "i" holds the longer explanation, so the page itself stays short --------------------------
// Opens on hover, focus or tap; stays open while the pointer is on it; Escape closes it (WCAG 1.4.13). Nothing essential lives only here.
const tipPop = el('div', { class: 'tip-pop', role: 'tooltip', id: 'tip-pop', hidden: true });
let tipOwner = null, tipPinned = false, tipTimer = 0;
function placeTip(btn) {
  tipPop.hidden = false;
  const r = btn.getBoundingClientRect(), w = tipPop.offsetWidth, h = tipPop.offsetHeight;
  const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 12), Math.max(12, window.innerWidth - w - 12));
  const top = r.bottom + 8 + h <= window.innerHeight ? r.bottom + 8 : Math.max(12, r.top - 8 - h);
  tipPop.style.left = `${left}px`;
  tipPop.style.top = `${top}px`;
}
function openTip(btn, pin) {
  clearTimeout(tipTimer);
  if (tipOwner && tipOwner !== btn) tipOwner.setAttribute('aria-expanded', 'false');
  tipOwner = btn;
  tipPinned = pin;
  tipPop.textContent = btn.dataset.tip;
  btn.setAttribute('aria-expanded', 'true');
  btn.setAttribute('aria-describedby', 'tip-pop');
  placeTip(btn);
}
function closeTip(force) {
  clearTimeout(tipTimer);
  if (!tipOwner || (tipPinned && !force)) return;
  tipOwner.setAttribute('aria-expanded', 'false');
  tipOwner.removeAttribute('aria-describedby');
  tipOwner = null;
  tipPinned = false;
  tipPop.hidden = true;
}
const closeSoon = () => { clearTimeout(tipTimer); tipTimer = setTimeout(() => closeTip(false), 220); };
tipPop.addEventListener('pointerenter', () => clearTimeout(tipTimer));
tipPop.addEventListener('pointerleave', closeSoon);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tipOwner) closeTip(true); });
document.addEventListener('pointerdown', (e) => { if (tipOwner && e.target !== tipOwner && !tipOwner.contains(e.target) && !tipPop.contains(e.target)) closeTip(true); });
window.addEventListener('scroll', () => closeTip(true), { passive: true });
document.body.append(tipPop);

function tip(text, about = '') {
  const b = el('button', { class: 'info', type: 'button', 'aria-label': about ? `More about ${about}` : 'More about this', 'aria-expanded': 'false' }, icon('info', 16));
  b.dataset.tip = text;
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(tipTimer); tipTimer = setTimeout(() => openTip(b, false), 120); } });
  b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') closeSoon(); });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) openTip(b, false); });
  b.addEventListener('blur', () => closeTip(false));
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (tipOwner === b && tipPinned) closeTip(true); else openTip(b, true); });
  return b;
}

// A platform's logo (its colour comes from a token, in both themes).
const PLATFORM_ICON = { youtube: 'youtube', instagram: 'instagram', 'instagram-standalone': 'instagram', tiktok: 'tiktok', facebook: 'facebook', x: 'x', linkedin: 'linkedin',
  'linkedin-page': 'linkedin', telegram: 'telegram', threads: 'threads', pinterest: 'pinterest', bluesky: 'bluesky', reddit: 'reddit', whatsapp: 'whatsapp', snapchat: 'snapchat', mastodon: 'mastodon' };
function platformMark(platform) {
  const name = PLATFORM_ICON[platform];
  return name ? el('span', { class: `i i-plat-${name} plat plat-${name}`, 'aria-hidden': 'true' }) : null;
}

// ---- the same long explanations, tucked away once and for every page --------------------------------------------
// A hint longer than a few words, and the grey explanation under a checkbox, become an "i" next to their label. A hint that must stay visible
// (a limit someone needs before choosing a file) carries data-keep; a status line (role/aria-live) never moves.
const BUTTON_ICONS = [[/^Download all/, 'archive'], [/^Replace/, 'refresh-cw'], [/^Download/, 'download'], [/^Share$/, 'share-2'], [/^Edit\b/, 'pencil'], [/^(Delete|Remove)/, 'trash-2'], [/^Generate/, 'sparkles'],
  [/^Upload/, 'upload'], [/^(Save|Apply)/, 'check'], [/^Post\b/, 'send'], [/^(Cancel|Stop)/, 'x'], [/^Cut again/, 'scissors'], [/^Run again/, 'refresh-cw'], [/^Find who/, 'users'], [/^Cover image/, 'image'],
  [/^(Re-?render|Render)/, 'refresh-cw'], [/^Reset/, 'rotate-ccw'], [/^(Sign out|Log out)/, 'log-out'], [/^(Add|Create|New|Start)\b/, 'plus'], [/^Choose all/, 'circle-check'],
  [/^Copy/, 'copy'], [/^Back/, 'chevron-right']];
const HEADING_ICONS = [[/^(Logo|Pictures)/, 'image'], [/^Ending video/, 'film'], [/^Background music/, 'music'], [/^Look/, 'palette'], [/^Clips$/, 'film'], [/^Posts$/, 'send'], [/^Post to/, 'share-2'],
  [/^What happens next/, 'list'], [/^Speech recognition/, 'mic'], [/^Reference|^Styles?\b/, 'palette'], [/^Jobs$/, 'list'], [/^New job/, 'plus'], [/^Share clip/, 'share-2'], [/^Brand$/, 'badge-check']];
const SUMMARY_ICONS = [[/^Activity/, 'list'], [/^What was cut/, 'scissors'], [/^Who is who/, 'users'], [/^Check or fix/, 'type'], [/^AI usage/, 'sparkles'], [/^More options/, 'sliders-horizontal']];
function decorate(root) {
  for (const hint of root.querySelectorAll('.hint:not([data-done]):not([data-keep])')) {
    hint.dataset.done = '1';
    const label = hint.parentElement && hint.parentElement.querySelector(':scope > label.field');
    if (!label || hint.getAttribute('role') || hint.hasAttribute('aria-live') || hint.children.length || hint.textContent.trim().length < 24) continue;
    label.append(tip(hint.textContent.trim(), label.textContent.trim()));
    hint.remove();
  }
  for (const note of root.querySelectorAll('label.check > span > .muted:not([data-done]):not([data-keep])')) {
    note.dataset.done = '1';
    const strong = note.parentElement.querySelector(':scope > strong');
    if (!strong || note.children.length || note.textContent.trim().length < 24) continue;
    strong.after(tip(note.textContent.trim(), strong.textContent.trim()));
    const br = note.previousElementSibling;
    if (br && br.tagName === 'BR') br.remove();
    note.remove();
  }
  for (const b of root.querySelectorAll('.btn:not([data-icon])')) {
    b.dataset.icon = '1';
    if (b.querySelector('.i')) continue;
    const hit = BUTTON_ICONS.find(([re]) => re.test(b.textContent.trim()));
    if (!hit) continue;
    const i = icon(hit[1], 17);
    if (hit[1] === 'chevron-right' && /^Back/.test(b.textContent.trim())) i.classList.add('i-flip');
    b.prepend(i);
  }
  for (const h of root.querySelectorAll('h1:not([data-icon]), .card > h2:not([data-icon]), section > h2:not([data-icon])')) {
    h.dataset.icon = '1';
    const hit = HEADING_ICONS.find(([re]) => re.test(h.textContent.trim()));
    if (hit) h.prepend(icon(hit[1], h.tagName === 'H1' ? 26 : 20));
  }
  for (const s of root.querySelectorAll('details > summary:not([data-icon])')) {
    s.dataset.icon = '1';
    const hit = SUMMARY_ICONS.find(([re]) => re.test(s.textContent.trim()));
    if (hit) s.prepend(icon(hit[1], 18));
  }
}

class SignInNeeded extends Error {}

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, { credentials: 'same-origin', ...opts });
  if (res.status === 401 && path !== '/auth/verify') {
    state.config.signed_in = false;
    throw new SignInNeeded('Sign in first.');
  }
  if (!res.ok) {
    let msg = res.statusText || 'Something went wrong.';
    try {
      const body = await res.json();
      msg = Array.isArray(body.detail) ? body.detail.map((d) => d.msg).join('; ') : body.detail || msg;
    } catch (_) { /* not JSON */ }
    throw new Error(msg);
  }
  return res.status === 204 ? null : res.json();
}

const purposeLabel = (p) => {
  const [kind, n] = p.split(':');
  return { score: 'Score the sections', detail: n === undefined ? 'Write the title and hook' : `Pick clips, section ${Number(n) + 1}`, repair: `Fix the script, section ${Number(n) + 1}`,
    'retake-judge': 'Read the recording and judge the cuts', 'retake-verify': 'Read the result through', 'text-refine': 'Correct the Marathi/Hindi text' }[kind] || p;
};
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// ---- global banner ------------------------------------------------------------------------
function showBanner() {
  const c = state.config;
  banner.hidden = true;
  banner.className = 'banner';
  if (c.viewing_as) {                                              // a superadmin looking at this account (read-only); only they ever see this bar
    const stop = el('button', { class: 'btn', type: 'button', text: 'Stop viewing' });
    stop.addEventListener('click', async () => {
      try { await api('/admin/impersonate', { method: 'DELETE' }); state.config = await api('/config'); showBanner(); location.hash = '#/admin'; route(); } catch (ex) { banner.textContent = ex.message; }
    });
    banner.replaceChildren(el('span', { translate: 'no', text: `Viewing ${c.viewing_as} · read-only · they are not told` }), ' ', stop);
    banner.classList.add('bad');
    banner.hidden = false;
  } else if (c.ready) {
    banner.textContent = c.ready;
    banner.classList.add('bad');
    banner.hidden = false;
  } else if (c.demo) {
    banner.textContent = 'Demo mode: any video of 3.5 minutes or more is used with a built-in Marathi transcript and recorded model answers, and your options are ignored. Nothing here calls an AI service.';
    banner.hidden = false;
  }
}

// ---- views ----------------------------------------------------------------------------------
function authLogo() {
  return el('img', { class: 'auth-logo', src: '/logo.png', alt: 'ClipCrow', width: 240, height: 200 });
}

// there is one way in: the emailed 6-digit code (no password, no shared token)
function loginView() {
  return accountLoginView();
}

function accountLoginView() {
  // sign-in by an emailed code only: step 1 asks for the address, step 2 for the 6-digit code (an unknown address becomes an account)
  let step = 'email', address = '', waitTimer = 0;
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const email = el('input', { id: 'email', type: 'text', inputmode: 'email', autocomplete: 'email' });
  const code = el('input', { id: 'code', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '7', pattern: '[0-9 ]*' });
  const title = el('h1');
  const lead = el('p', { class: 'small muted', style: { margin: 0 } });
  const submit = el('button', { class: 'btn primary', type: 'submit' });
  const again = el('button', { class: 'btn', type: 'button', text: 'Send a new code' });
  const change = el('button', { class: 'btn', type: 'button', text: 'Use another email' });
  const emailBox = el('div', {}, el('label', { class: 'field', for: 'email', text: 'Email' }), email);
  const codeBox = el('div', {}, el('label', { class: 'field', for: 'code', text: 'Code from the email' }), code,
    el('div', { class: 'hint', 'data-keep': '1', text: 'It is valid for 10 minutes. Nothing arriving? Look in spam, then ask for a new code.' }));
  const json = { 'Content-Type': 'application/json' };
  const countdown = (seconds) => {
    clearInterval(waitTimer);
    let left = seconds;
    const tick = () => { again.disabled = left > 0; again.textContent = left > 0 ? `Send a new code (${left} s)` : 'Send a new code'; left -= 1; if (left < -1) clearInterval(waitTimer); };
    tick(); waitTimer = setInterval(tick, 1000);
  };
  function paint() {
    err.hidden = true;
    const first = step === 'email';
    title.textContent = first ? 'Sign in or create your account' : 'Enter your code';
    lead.textContent = first ? 'We email you a 6-digit code. No password to remember.' : `We sent a code to ${address}.`;
    submit.textContent = first ? 'Email me a code' : 'Sign in';
    emailBox.hidden = !first; codeBox.hidden = first; again.hidden = first; change.hidden = first;
    (first ? email : code).focus();
  }
  const ask = async () => {
    const r = await api('/auth/code', { method: 'POST', headers: json, body: JSON.stringify({ email: email.value }) });
    address = email.value.trim().toLowerCase(); step = 'code'; code.value = ''; paint(); countdown(r.wait || 60);
  };
  again.addEventListener('click', async () => { err.hidden = true; try { await ask(); } catch (ex) { err.textContent = ex.message; err.hidden = false; } });
  change.addEventListener('click', () => { clearInterval(waitTimer); step = 'email'; paint(); });
  const form = el('form', { class: 'card stack', novalidate: true, style: { maxWidth: '420px' }, onsubmit: async (e) => {
    e.preventDefault();
    err.hidden = true;
    submit.disabled = true;
    try {
      if (step === 'email') await ask();
      else {
        await api('/auth/verify', { method: 'POST', headers: json, body: JSON.stringify({ email: address, code: code.value }) });
        clearInterval(waitTimer);
        state.config = await api('/config');
        location.hash = '#/';
        route();
      }
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    submit.disabled = false;
  } }, authLogo(), title, lead,
    !state.config.mail && el('div', { class: 'alert', role: 'alert', text: 'Email is not set up on this server yet, so sign-in is not available. The operator needs to turn on email.' }),
    emailBox, codeBox, err, el('div', { class: 'row' }, submit, again, change),
    el('p', { class: 'small muted', style: { margin: 0 } }, 'By continuing you agree to the ', el('a', { href: '#/terms', text: 'Terms' }), ' and the ', el('a', { href: '#/privacy', text: 'Privacy Policy' }), '.'));
  paint();
  app.replaceChildren(el('div', { class: 'authwrap' }, form));
}

function renderAcct() {
  const box = document.getElementById('acct');
  box.replaceChildren();
  const c = state.config;
  const navAccount = document.getElementById('nav-account');                   // the Account tab: for anyone signed in to an account (not on a single-user install)
  if (navAccount) navAccount.hidden = !(c && c.accounts && c.signed_in);
  if (!c || !c.accounts || !c.signed_in) return;
  box.append(...(c.admin ? [el('a', { href: '#/admin', text: 'Operator' })] : []), el('a', { href: '#/account', text: c.email, translate: 'no' }),
    el('button', { class: 'btn', type: 'button', text: 'Sign out', onclick: async () => {
      try { await api('/auth/logout', { method: 'POST' }); } catch (_) { /* already signed out */ }
      state.config = await api('/config'); renderAcct(); location.hash = '#/'; route();
    } }));
}

function moneyCard(m) {
  const pct = (v) => (v == null ? 'n/a' : `${v}%`);
  const rs = (v) => `₹${Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}`;
  const t = m.totals;
  const lines = [
    el('p', { class: t.below_target ? 'alert' : 'small', text: `Last ${m.jobs.length} charged jobs: charged ${rs(t.revenue)}, cost ${rs(t.cost)}, markup ${pct(t.markup_percent)} (target ${m.target_markup_percent}%), profit share of the price ${pct(t.profit_share_percent)}.` }),
    el('p', { class: 'small', text: `Price now ₹${m.price_per_minute} a minute, minimum ${m.min_job_minutes} minutes a job. ` +
      (m.suggested_price_per_minute ? `For a ${m.target_markup_percent}% markup on recent long recordings the price needs to be about ₹${m.suggested_price_per_minute} a minute` : 'Not enough long recordings yet to suggest a price') +
      `${m.suggested_min_job_minutes ? `, and a minimum of about ${m.suggested_min_job_minutes} minutes a job for short ones` : ''}.` }),
    el('p', { class: 'small muted', text: m.note + ' Set the price in plans.json or CLIPCROW_PRICE_PER_MINUTE, the minimum in CLIPCROW_MIN_JOB_MINUTES, the target in CLIPCROW_MARGIN_PERCENT.' }),
  ];
  const rows = m.jobs.map((j) => el('tr', { class: j.below_target ? 'low' : '' },
    el('td', {}, el('a', { href: `#/jobs/${j.id}`, text: j.id })), el('td', { translate: 'no', text: j.owner }), el('td', { text: `${j.video_minutes} → ${j.minutes}` }),
    el('td', { text: rs(j.revenue) }), el('td', { text: rs(j.cost) }), el('td', { text: pct(j.markup_percent) })));
  return el('section', { class: 'card stack' }, el('h2', { text: 'Money' }), ...lines,
    rows.length ? el('div', { class: 'tablewrap' }, el('table', {}, el('thead', {}, el('tr', {}, ['Job', 'Person', 'Video min → charged', 'Charged', 'Cost', 'Markup'].map((h) => el('th', { text: h })))), el('tbody', {}, rows))) : null);
}

const SETTING_ICONS = { pricing: 'wallet', economics: 'gauge', access: 'users', limits: 'timer', retention: 'clock', gpu: 'cpu', alerts: 'send', ai: 'sparkles' };

async function adminSettingsView() {
  const d = await api('/admin/settings');
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const saved = el('span', { class: 'small muted', role: 'status' });
  const fields = new Map();                                              // key -> { read(), original, input }
  const same = (a, b) => String(a) === String(b);
  const mark = () => {
    const n = [...fields.values()].filter((f) => !same(f.read(), f.original)).length;
    save.disabled = n === 0;
    save.textContent = n ? `Save ${n} change${n > 1 ? 's' : ''}` : 'Save changes';
  };
  const field = (s) => {
    const id = `set-${s.key}`;
    let input, read;
    if (s.kind === 'bool') {
      input = el('input', { type: 'checkbox', id, checked: !!s.value });
      read = () => input.checked;
    } else if (s.kind === 'enum') {
      input = el('select', { id }, s.choices.map((c) => el('option', { value: c, text: c, selected: c === s.value })));
      read = () => input.value;
    } else if (s.kind === 'json') {
      input = el('textarea', { id, rows: '3', spellcheck: 'false' });
      input.value = s.value;
      read = () => input.value;
    } else if (s.kind === 'text') {
      input = el('input', { id, type: 'text', value: s.value, autocomplete: 'off', spellcheck: 'false' });
      read = () => input.value;
    } else {
      input = el('input', { id, type: 'number', value: String(s.value), inputmode: 'decimal', step: s.kind === 'int' ? '1' : 'any', min: s.min == null ? null : String(s.min), max: s.max == null ? null : String(s.max) });
      read = () => input.value;
    }
    if (s.locked) { input.disabled = true; input.title = 'Only a superadmin can change this'; }
    fields.set(s.key, { read, original: s.kind === 'bool' ? !!s.value : s.value, input });
    input.addEventListener('input', mark); input.addEventListener('change', mark);
    const meta = el('div', { class: 'hint', 'data-keep': '1' },
      `Default ${s.kind === 'bool' ? (s.default ? 'on' : 'off') : (s.default === '' ? 'empty' : s.default)}${s.unit ? ' ' + s.unit : ''}`,
      s.locked ? ' · superadmin only' : '',
      s.source === 'operator' && !s.locked ? [' · set here · ', el('button', { class: 'linkbtn', type: 'button', text: 'Reset', onclick: async () => {
        try { await api(`/admin/settings/${s.key}`, { method: 'DELETE' }); await adminSettingsView(); } catch (ex) { err.textContent = ex.message; err.hidden = false; }
      } })] : '');
    if (s.kind === 'bool') return el('div', {}, el('label', { class: 'check', for: id }, input, el('span', {}, el('strong', { text: s.label }), el('br'), el('span', { class: 'muted', text: s.help }))), meta);
    return el('div', {}, fieldLabel(SETTING_ICONS[s.group] || 'sliders-horizontal', s.unit ? `${s.label} (${s.unit})` : s.label, id, s.help), input, meta);
  };
  const save = el('button', { class: 'btn primary', type: 'button', text: 'Save changes', disabled: true });
  save.addEventListener('click', async () => {
    err.hidden = true; saved.textContent = '';
    const values = {};
    for (const [key, f] of fields) if (!same(f.read(), f.original)) values[key] = f.read();
    save.disabled = true;
    try {
      await api('/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) });
      await adminSettingsView();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; mark(); }
  });
  const groups = d.groups.map((g) => el('section', { class: 'card stack' }, el('h2', { text: g.title }), el('p', { class: 'small muted', style: { margin: 0 }, text: g.about }),
    el('div', { class: 'grid2', style: { marginTop: 0 } }, d.settings.filter((x) => x.group === g.id).map(field))));
  const services = el('section', { class: 'card stack' }, el('h2', { text: 'Connected services' }),
    el('p', { class: 'small muted', style: { margin: 0 }, text: 'Keys and tokens stay in the environment and are never shown here: only whether each is set.' }),
    el('ul', { class: 'plain' }, d.services.map((x) => el('li', {}, el('strong', { text: x.set ? '✓ ' : '✗ ' }), x.name, x.detail ? el('span', { class: 'muted', text: ` (${x.detail})` }) : null))));
  const history = el('section', { class: 'card stack' }, el('h2', { text: 'Recent changes' }),
    d.history.length ? el('div', { class: 'tablewrap' }, el('table', {}, el('thead', {}, el('tr', {}, ['When (UTC)', 'By', 'Setting', 'From', 'To'].map((h) => el('th', { text: h })))),
      el('tbody', {}, d.history.map((h) => el('tr', {}, el('td', { text: h.at }), el('td', { translate: 'no', text: h.by }), el('td', { text: h.key }), el('td', { text: String(h.old) }), el('td', { text: String(h.new) })))))) : el('p', { class: 'small muted', text: 'No changes yet.' }));
  app.replaceChildren(el('div', { class: 'stack' }, pageHead('Operator settings', 'Sign-up, limits, GPU behaviour and alerts.', el('a', { class: 'btn', href: '#/admin', text: 'Back to the overview' })),
    d.superadmin ? null : el('p', { class: 'small muted', text: 'You can read these settings. Only a superadmin can change them.' }),
    err, services, ...groups, history,
    el('div', { class: 'actionbar' }, el('div', { class: 'abar' }, el('span', { class: 'small muted', text: 'Changes apply at once. Reset puts a setting back to what the server started with.' }), el('div', { class: 'grp' }, saved, save)))));
}

// one person's extra minutes: the balance, a way for a superadmin to add or remove minutes with a reason, and the ledger of every change
async function adminUserView(userId) {
  const d = await api(`/admin/users/${userId}/credits`);
  const ov = await api('/admin/overview');
  const who = ov.users.find((u) => u.id === userId);
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const ledger = d.history.length
    ? el('div', { class: 'tablewrap' }, el('table', {}, el('thead', {}, el('tr', {}, ['When (UTC)', 'Change', 'Balance', 'By', 'Why'].map((h) => el('th', { text: h })))),
      el('tbody', {}, d.history.map((h) => el('tr', {}, el('td', { text: h.at.replace('T', ' ').slice(0, 16) }),
        el('td', { text: (h.delta > 0 ? '+' : '') + h.delta }), el('td', { text: String(h.balance) }), el('td', { translate: 'no', text: h.by }), el('td', { text: h.note || '' }))))))
    : el('p', { class: 'small muted', text: 'No manual changes yet.' });
  let form = el('p', { class: 'small muted', text: 'Only a superadmin (an address in CLIPCROW_ADMINS) can add or remove minutes.' });
  if (ov.superadmin) {
    const kind = segmented('cr-kind', 'wallet', 'What to do', 'Add minutes the person paid for or was given, or take back minutes added by mistake. The balance never goes below zero.',
      [['add', 'Add minutes', 'plus'], ['remove', 'Remove minutes', 'x']]);
    const amount = el('input', { id: 'cr-amount', type: 'number', min: '0.1', step: '0.1', inputmode: 'decimal', placeholder: 'minutes' });
    const note = el('input', { id: 'cr-note', type: 'text', maxlength: '200', placeholder: 'Required: e.g. paid by UPI, ref 1234', autocomplete: 'off', required: true });
    const quick = el('div', { class: 'row' }, [10, 30, 60, 300].map((n) => el('button', { class: 'btn', type: 'button', text: `${n} min`, onclick: () => { amount.value = String(n); amount.focus(); } })));
    const go = el('button', { class: 'btn primary', type: 'button', text: 'Apply' });
    go.addEventListener('click', async () => {
      err.hidden = true;
      const n = Number(amount.value);
      if (!(n > 0) || n > 10000) { err.textContent = 'Enter how many minutes (more than 0, at most 10,000 at a time).'; err.hidden = false; return; }
      if (note.value.trim().length < 3) { err.textContent = 'Say why: a few words, for example "paid by UPI ref 1234".'; err.hidden = false; note.focus(); return; }
      const minutes = document.getElementById('cr-kind').value === 'remove' ? -n : n;
      go.disabled = true;
      try {
        await api(`/admin/users/${userId}/credits`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ minutes, note: note.value }) });
        await adminUserView(userId);
      } catch (ex) { err.textContent = ex.message; err.hidden = false; go.disabled = false; }
    });
    form = el('div', { class: 'stack' }, kind,
      el('div', {}, fieldLabel('timer', 'Minutes', 'cr-amount', ''), amount, quick),
      el('div', {}, fieldLabel('pencil', 'Why (required, kept in the ledger and the audit log)', 'cr-note', ''), note), el('div', { class: 'row' }, go));
  }
  app.replaceChildren(el('div', { class: 'stack' }, pageHead(who ? who.email : 'Account', 'Minutes, plan and access for this person.', el('a', { class: 'btn', href: '#/admin', text: 'Back to the overview' })), err,
    el('section', { class: 'card stack' }, el('h2', { text: 'Extra minutes' }), el('div', { class: 'stat' }, el('div', { class: 'num', text: String(d.balance) }),
      el('div', { class: 'small muted', text: 'bought or given, never expire; the monthly allowance is separate' })), form),
    el('section', { class: 'card stack' }, el('h2', { text: 'Ledger' }), ledger)));
}

// What the AI spent in the last 30 days, by kind of call, from the plans the jobs saved; and what the answer cache saved. Numbers only; prices are list prices.
const AI_WORDS = { score: 'Scoring the windows', detail: 'Picking clips and writing copy', repair: 'Rewriting in the right script', 'text-refine': 'Correcting Marathi/Hindi text',
  'retake-judge': 'Judging retakes', 'retake-verify': 'Final read-through', beats: 'Picture choices', 'style:captions': 'Reading a reference look' };
function aiUsageCard(ai) {
  const usd = (v) => (v == null ? '—' : `$${v.toFixed(v < 1 ? 3 : 2)}`);
  const n = (v) => v.toLocaleString();
  const picked = Object.entries(ai.models).filter(([k]) => k !== 'main').map(([k, m]) => `${k}: ${m}`);
  return el('section', { class: 'card stack' }, el('h2', { text: `AI usage, last ${ai.days} days` }),
    el('p', { class: 'small muted', text: `${ai.jobs} job${ai.jobs === 1 ? '' : 's'}, about ${usd(ai.per_job_usd)} each, ${usd(ai.total_usd)} in all${ai.unpriced ? ' (some models have no known price)' : ''}. Main model ${ai.models.main}${picked.length ? '; cheaper models: ' + picked.join(', ') : '; no cheaper model is set for the easy calls'}.` }),
    ai.rows.length ? el('div', { class: 'tablewrap' }, el('table', {}, el('thead', {}, el('tr', {}, ['What', 'Model', 'Calls', 'Input tokens', 'Output tokens', 'Cost'].map((h, i) => el('th', { class: i > 1 ? 'num' : '', text: h })))),
      el('tbody', {}, ai.rows.map((r) => el('tr', {}, el('td', { text: AI_WORDS[r.purpose] || r.purpose }), el('td', { translate: 'no', text: r.model }), el('td', { class: 'num', text: n(r.calls) }),
        el('td', { class: 'num', text: n(r.input_tokens) }), el('td', { class: 'num', text: n(r.output_tokens) }), el('td', { class: 'num', text: usd(r.est_usd) })))))) : el('p', { class: 'small muted', text: 'No plans in this period yet.' }),
    el('p', { class: 'small muted', text: ai.cache.hits ? `The answer cache served ${n(ai.cache.hits)} repeated call${ai.cache.hits === 1 ? '' : 's'}, about ${n(ai.cache.input_tokens + ai.cache.output_tokens)} tokens and ${usd(ai.cache.est_usd)} not paid again.` : 'The answer cache has not been needed yet: it saves the cost of a call that a retry or a restart would ask again.' }));
}

const AUDIT_WORDS = { 'view-as-start': 'started viewing', 'view-as-stop': 'stopped viewing', credits: 'changed minutes', plan: 'changed plan', disable: 'disabled account', enable: 'enabled account',
  settings: 'changed settings', 'settings-reset': 'reset a setting', 'claim-jobs': 'gave old jobs to', 'storage-cleanup': 'removed local clips', 'storage-upload-missing': 'uploaded missing copies' };

// where the server's disk goes, what the bucket (Cloudflare R2) holds, and the two clean-ups. Numbers only; the buttons are for a superadmin.
function storageCard(st, email, refresh, notice) {
  const status = el('p', { class: 'small', role: 'status', text: notice || '' });
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const run = async (path, body, done) => {
    err.hidden = true; status.textContent = 'Working…';
    try { const r = await api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); await refresh(done(r)); }
    catch (ex) { status.textContent = ''; err.textContent = ex.message; err.hidden = false; }
  };
  const hours = st.local_clip_days == null ? null : Math.round(st.local_clip_days * 24);
  const policy = !st.r2 ? 'Cloudflare R2 is not set up: clips stay on the server.'
    : hours == null ? 'Clips stay on the server for ever (CLIPCROW_LOCAL_CLIP_DAYS is off).'
    : hours === 0 ? 'A clip leaves the server as soon as its copy is in R2.' : `A clip leaves the server about ${hours} hour${hours === 1 ? '' : 's'} after its copy is in R2.`;
  const line = (label, value) => el('li', {}, el('strong', { text: label + ' ' }), value);
  const buttons = [];
  if (st.superadmin) {
    if (st.r2) {
      buttons.push(el('button', { class: 'btn primary', type: 'button', disabled: st.clips_safe_to_remove === 0, text: `Remove ${st.clips_safe_to_remove} clip file${st.clips_safe_to_remove === 1 ? '' : 's'} from the server`,
        onclick: () => { if (confirm('Remove these clip files from the server? Each one is checked in R2 first (it must be there, same size), and the clips stay playable from R2.')) run('/admin/storage/cleanup', {}, (r) => `Removed ${r.removed} files, freed ${r.freed_gb} GB. Kept ${r.kept} that are not safely in R2.`); } }));
      buttons.push(el('button', { class: 'btn', type: 'button', text: 'Upload missing copies to R2 now', onclick: () => run('/admin/storage/upload-missing', {}, (r) => `Checking ${r.queued} finished jobs; missing files are uploading in the background.`) }));
    }
    if (st.unowned_jobs) buttons.push(el('button', { class: 'btn', type: 'button', text: `Give ${st.unowned_jobs} old job${st.unowned_jobs === 1 ? '' : 's'} to me and keep them`,
      onclick: () => { if (confirm(`Give the ${st.unowned_jobs} jobs that have no owner to ${email}? They are kept for ever (retention never deletes them).`)) run('/admin/jobs/claim', { email }, (r) => `${r.assigned} jobs are now in your account.`); } }));
  }
  return el('section', { class: 'card stack' }, el('h2', { text: 'Storage' }),
    el('ul', { class: 'plain' },
      line('Server disk:', `${st.disk_free_gb} GB free (${st.disk_free_pct}%)`),
      line('Used by jobs on the server:', `originals ${st.jobs_gb.originals} GB, clips ${st.jobs_gb.clips} GB, other ${st.jobs_gb.other} GB`),
      line('Cloudflare R2:', st.r2 ? 'connected' : 'not set up'),
      st.r2 ? line('Clips with a verified copy in R2:', `${st.clips_safe_to_remove} (${st.clips_safe_gb} GB), safe to remove from the server`) : null,
      st.r2 ? line('Clips not in R2 yet:', `${st.clips_not_in_bucket} (${st.clips_not_in_bucket_gb} GB), kept on the server`) : null,
      st.unowned_jobs ? line('Old jobs with no owner:', String(st.unowned_jobs)) : null),
    el('p', { class: 'small muted', text: policy }),
    st.superadmin ? null : el('p', { class: 'small muted', text: 'Only a superadmin can remove files or change who owns jobs.' }),
    err, buttons.length ? el('div', { class: 'row' }, buttons) : null, status);
}

async function adminView(notice) {
  const ov = await api('/admin/overview');
  const st = await api('/admin/storage');
  const audit = ov.superadmin ? (await api('/admin/audit')).entries : [];
  const ai = await api('/admin/ai-usage?days=30').catch(() => null);
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const act = async (path, body) => {
    err.hidden = true;
    try { await api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); await adminView(); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };
  const stat = (label, value, bad) => el('div', { class: 'stat' }, el('div', { class: bad ? 'num bad' : 'num', text: String(value) }), el('div', { class: 'small muted', text: label }));
  // People: one row per account. Minutes left is what matters (and goes red at 0); the plan column only appears when there is more than one plan to choose from.
  const manyPlans = (ov.plans || []).length > 1;
  const me = state.config.email;
  const tag = (text, cls) => el('span', { class: `tag${cls ? ' ' + cls : ''}`, text });
  const viewAs = async (u) => {
    try { await api('/admin/impersonate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: u.id }) }); state.config = await api('/config'); showBanner(); location.hash = '#/jobs'; route(); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };
  const people = [...ov.users].sort((x, y) => (y.email === me) - (x.email === me));            // you first, then newest
  const rows = people.map((u) => {
    const plan = manyPlans ? el('select', { 'aria-label': `Plan for ${u.email}`, disabled: !ov.superadmin }, ov.plans.map((p) => el('option', { value: p, text: p, selected: p === u.plan }))) : null;
    return el('tr', { class: u.disabled ? 'off' : '' },
      el('td', {}, el('div', { class: 'who' }, el('span', { translate: 'no', text: u.email }), u.email === me ? tag('you') : null, u.is_superadmin ? tag('superadmin') : null, u.disabled ? tag('disabled', 'bad') : null),
        el('div', { class: 'tiny muted', text: `joined ${new Date(u.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}` })),
      manyPlans ? el('td', {}, plan, !ov.superadmin ? null : el('button', { class: 'btn', type: 'button', text: 'Change', onclick: () => act(`/admin/users/${u.id}/plan`, { plan: plan.value }) })) : null,
      el('td', { class: u.left_minutes <= 0 ? 'num bad' : 'num', title: 'Minutes they can still use: extra minutes bought or given, plus any monthly allowance left', text: String(u.left_minutes) }),
      el('td', { class: 'num', title: 'Minutes of video uploaded this calendar month', text: String(u.used_minutes) }),
      el('td', { class: 'num', title: 'Jobs they have made', text: String(u.jobs) }),
      el('td', {}, el('div', { class: 'acts' },
        el('a', { class: 'btn', href: `#/admin/users/${u.id}`, title: ov.superadmin ? 'Add or remove minutes, see the ledger' : 'See the ledger', text: ov.superadmin ? 'Credits' : 'View credits' }),
        ov.superadmin && !u.is_superadmin ? el('button', { class: 'btn', type: 'button', text: 'View as', title: 'See their jobs exactly as they do (read-only, silent, logged)', onclick: () => viewAs(u) }) : null,
        u.is_superadmin ? null : el('button', { class: 'linkbtn danger', type: 'button', text: u.disabled ? 'Enable' : 'Disable', title: u.disabled ? 'Let them sign in again' : 'Sign them out and stop them signing in',
          onclick: () => { if (confirm(u.disabled ? `Enable ${u.email}?` : `Disable ${u.email} and sign them out?`)) act(`/admin/users/${u.id}/disabled`, { disabled: !u.disabled }); } }))));
  });
  const peopleHead = ['Person', manyPlans ? 'Plan' : null, 'Minutes left', 'Used this month', 'Jobs', 'Actions'].filter(Boolean);
  app.replaceChildren(el('div', { class: 'stack' }, pageHead('Operator', 'What is running now, and the people, money and storage behind it.', el('a', { class: 'btn', href: '#/admin/settings', text: 'Settings' })),
    el('section', { class: 'card stack' }, el('h2', { text: 'Now' }),
      el('div', { class: 'statrow' },
        stat('jobs running', ov.jobs.running), stat('waiting', ov.jobs.queued), stat('failed in the last hour', ov.failed_last_hour, ov.failed_last_hour >= 5),
        stat('server disk free (GB)', ov.disk_free_gb, ov.disk_free_pct < 10), stat('sign-ups today', `${ov.signups_today} of ${ov.signup_cap}`), stat('mail', ov.mail, ov.mail === 'off'),
        stat('GPU worker', ov.gpu_worker.online ? 'online' : 'offline'), stat('GPU tasks stuck', ov.unserved_tasks, ov.unserved_tasks > 0),
        ov.pod && stat('on-demand GPU', ov.pod.state))),
    err,
    storageCard(st, state.config.email, adminView, typeof notice === 'string' ? notice : ''),
    moneyCard(ov.money),
    ai && aiUsageCard(ai),
    el('section', { class: 'card stack' }, el('h2', { text: `People (${people.length})` }),
      el('div', { class: 'tablewrap people' }, el('table', {}, el('thead', {}, el('tr', {}, peopleHead.map((t, i) => el('th', { class: ['Minutes left', 'Used this month', 'Jobs'].includes(t) ? 'num' : '', text: t })))), el('tbody', {}, rows)))),
    ov.superadmin ? el('section', { class: 'card stack' }, el('h2', { text: 'Audit log' }),
      el('p', { class: 'small muted', text: 'Everything privileged that an operator did: credits, plans, disabling, settings, storage clean-ups, giving jobs to an account, and every time an account was viewed. It can only be added to, never edited. People are not notified.' }),
      audit.length ? el('div', { class: 'tablewrap' }, el('table', {}, el('thead', {}, el('tr', {}, ['When (UTC)', 'Who', 'What', 'Account', 'Details'].map((h) => el('th', { text: h })))),
        el('tbody', {}, audit.slice(0, 50).map((e) => el('tr', {}, el('td', { text: e.at.replace('T', ' ').slice(0, 16) }), el('td', { translate: 'no', text: e.by }), el('td', { text: AUDIT_WORDS[e.action] || e.action }), el('td', { translate: 'no', text: e.target }), el('td', { class: 'small', text: e.note }))))))
        : el('p', { class: 'small muted', text: 'Nobody has looked at an account yet.' })) : null,
    el('section', { class: 'card stack' }, el('h2', { text: 'Recent failures' }),
      ov.recent_failed.length ? el('ul', { class: 'plain' }, ov.recent_failed.map((f) => el('li', {}, el('a', { href: `#/jobs/${f.id}`, text: f.id }), ` ${f.owner}: ${f.error || 'no message'}`)))
        : el('p', { class: 'small muted', text: 'None.' }))));
}

// "Posting": the person's own SocioBird connection (a pasted API key, stored encrypted on the server; the key is never shown again).
async function postingCard() {
  let st;
  try { st = await api('/sociobird'); } catch (e) { if (e instanceof SignInNeeded) throw e; return null; }
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const done = async (fn) => { err.hidden = true; try { await fn(); await route(); } catch (ex) { err.textContent = ex.message; err.hidden = false; } };
  const body = [el('h2', { text: 'Posting' })];
  const back = new URLSearchParams(location.search).get('sociobird');                   // where SocioBird sent the browser back to
  if (back) {
    body.push(el('div', { class: back === 'connected' ? 'note' : 'alert', role: back === 'connected' ? 'status' : 'alert', text: back === 'connected' ? 'SocioBird is connected.' : 'SocioBird could not be connected. Try again, or paste your API key instead.' }));
    history.replaceState(null, '', location.pathname + location.hash);
  }
  if (st.connected) {
    body.push(el('p', { class: 'row', style: { margin: 0 } }, el('span', { class: 'chip ok', text: 'SocioBird connected' }), el('span', { class: 'small muted', text: `${st.label || ''}${st.since ? ' · since ' + when(st.since) : ''}` })));
    if (st.last_error) body.push(el('div', { class: 'alert', role: 'alert', text: `${st.last_error}. Connect again with a fresh key below.` }));
    body.push(el('p', { class: 'small muted', style: { margin: 0 }, text: 'Your clips are posted to the channels in your own SocioBird, never anyone else’s. Posts already scheduled stay in SocioBird after you disconnect.' }),
      el('div', { class: 'row' }, el('button', { class: 'btn', type: 'button', text: 'Disconnect SocioBird', onclick: () => { if (confirm('Disconnect SocioBird? We forget your key. Posts already scheduled stay in SocioBird.')) done(() => api('/sociobird', { method: 'DELETE' })); } })));
  } else {
    body.push(el('p', { class: 'small muted', style: { margin: 0 }, text: 'Connect your own SocioBird account to post your clips to your own channels. Only you can see your channels.' }));
  }
  const key = el('input', { id: 'sb-key', type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: 'Paste your SocioBird API key' });
  const go = el('button', { class: st.oauth ? 'btn' : 'btn primary', type: 'button', text: st.connected ? 'Replace key' : 'Connect with a key' });
  go.addEventListener('click', () => done(async () => { await api('/sociobird/key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: key.value }) }); key.value = ''; }));
  const keyForm = el('div', { class: 'stack' }, el('div', {}, fieldLabel('send', 'SocioBird API key', 'sb-key', 'In SocioBird open Settings, then Public API, and copy your API Key. Your SocioBird plan must include API access. We try the key once, then keep it encrypted; it is never shown again, and you can disconnect at any time.'), key),
    el('div', { class: 'row' }, go));
  if (st.oauth && !st.connected) {
    const sign = el('button', { class: 'btn primary', type: 'button', text: 'Connect with SocioBird' });
    sign.addEventListener('click', () => done(async () => { const r = await api('/sociobird/oauth/start', { method: 'POST' }); location.assign(r.url); }));
    body.push(el('div', { class: 'row' }, sign), el('details', { class: 'adv' }, el('summary', { text: 'Use an API key instead' }), keyForm), err);
  } else {
    body.push(keyForm, err);
  }
  return el('section', { class: 'card stack' }, ...body);
}

async function accountView() {
  if (!state.config.accounts) { app.replaceChildren(el('div', { class: 'card empty', text: 'Accounts are not turned on.' })); return; }
  const me = await api('/me');
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const pct = me.plan.monthly_minutes ? Math.min(100, (me.used_minutes / me.plan.monthly_minutes) * 100) : 100;
  const confirmEmail = el('input', { id: 'del-email', type: 'text', inputmode: 'email', autocomplete: 'off' });
  const notify = el('input', { type: 'checkbox', id: 'notify', checked: !!me.notify_job_done, disabled: !me.mail });
  notify.addEventListener('change', async () => { try { await api('/me/notifications', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job_done: notify.checked }) }); } catch (ex) { notify.checked = !notify.checked; err.textContent = ex.message; err.hidden = false; } });
  const delForm = el('form', { class: 'stack', onsubmit: async (e) => {
    e.preventDefault(); err.hidden = true;
    if (!confirm('Delete your account and every job and clip in it? This cannot be undone.')) return;
    try {
      await api('/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: confirmEmail.value }) });
      state.config = await api('/config'); renderAcct(); location.hash = '#/'; route();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
  } },
    el('div', {}, el('label', { class: 'field', for: 'del-email', text: 'Type your email to confirm' }), confirmEmail),
    el('div', {}, el('button', { class: 'btn', type: 'submit', style: { color: 'var(--bad)' }, text: 'Delete my account' })));
  const billing = el('div', { id: 'billing' });
  const postingBox = await postingCard();
  app.replaceChildren(el('div', { class: 'stack' },
    pageHead('Account', 'Your plan and minutes, where you post, and your data.'),
    el('section', { class: 'card stack' },
      el('div', { class: 'row', style: { justifyContent: 'space-between' } },
        el('div', {}, el('strong', { translate: 'no', text: me.email }), el('div', { class: 'small muted', text: `${me.plan.name} plan${me.plan.price_label ? ' · ' + me.plan.price_label : ''}` })),
        me.plan_until && el('div', { class: 'small muted', text: `Renews or ends ${new Date(me.plan_until).toLocaleDateString()}` })),
      me.plan.monthly_minutes === 0
        ? el('div', {}, el('div', { class: 'balance' }, el('span', { class: me.left_minutes < 5 ? 'num bad' : 'num', text: String(me.left_minutes) }), el('span', { text: ' minutes of video left' })),
            el('div', { class: 'small muted', text: `${me.used_minutes} used this month. Minutes you buy never expire.` }))
        : el('div', {}, el('div', { class: 'row small', style: { justifyContent: 'space-between' } }, el('span', { text: 'Minutes of video used this month' }),
            el('span', { text: `${me.used_minutes} of ${me.plan.monthly_minutes}` })),
          el('div', { class: me.left_minutes < 5 ? 'meter low' : 'meter', role: 'img', 'aria-label': `${me.used_minutes} of ${me.plan.monthly_minutes} minutes used` }, el('div', { style: { width: `${pct}%` } }))),
      me.plan.monthly_minutes > 0 && me.credit_minutes > 0 && el('div', { class: 'small' }, `Plus ${me.credit_minutes} purchased minutes. ${me.left_minutes} minutes left in all.`),
      el('div', { class: 'small muted', text: `Finished jobs are kept for ${me.plan.retention_days} days, then deleted.` })),
    billing,
    postingBox,
    el('section', { class: 'card stack' }, el('h2', { text: 'Email' }),
      el('label', { class: 'check', for: 'notify' }, notify, el('span', {}, el('strong', { text: 'Email me when a job finishes' }), el('br'),
        el('span', { class: 'muted', text: me.mail ? 'One mail per job, when it is done or could not finish. Off by default.' : 'Email is not set up on this server.' })))),
    el('section', { class: 'card stack' }, el('h2', { text: 'Delete account' }),
      el('p', { class: 'small muted', style: { margin: 0 }, text: 'Removes your account, every job and every clip. Cancel running jobs first.' }), err, delForm)));
  if (state.config.billing) await renderBilling(billing);
}

async function renderBilling(box) {
  let info;
  try { info = await api('/billing'); } catch (_) { return; }
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const go = async (path, body, label, btn) => {
    err.hidden = true; btn.disabled = true;
    try {
      const r = await api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.url) { location.assign(r.url); return; }          // the hosted checkout page; the plan changes when the payment is confirmed
      await route();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; }
  };
  const buy = info.plans.filter((p) => p.can_subscribe && p.id !== info.current);
  const parts = [el('h2', { text: info.payg ? 'Recharge' : 'Plan and minutes' })];
  if (info.payg) {
    const g = info.payg;
    const amount = el('input', { id: 'recharge-amount', type: 'number', min: String(g.min_recharge), max: String(g.max_recharge), step: '1', inputmode: 'numeric', placeholder: `₹ ${g.min_recharge} or more` });
    const preview = el('div', { class: 'small muted', 'aria-live': 'polite', text: `₹${g.price_per_minute} for each minute of video. Minutes never expire.` });
    const rupeesToMinutes = (r) => { const pct = Math.max(0, ...g.tiers.filter((t) => r >= t.from).map((t) => t.bonus_percent)); return Math.floor(((r / g.price_per_minute) * (100 + pct)) / 100 * 10) / 10; };
    const show = () => { const r = Number(amount.value); preview.textContent = r >= g.min_recharge && r <= g.max_recharge ? `₹${r} adds ${rupeesToMinutes(r)} minutes.` : `₹${g.price_per_minute} for each minute of video. Minutes never expire.`; };
    amount.addEventListener('input', show);
    const pay = async (rupees, btn) => {
      err.hidden = true; btn.disabled = true;
      try { const r = await api('/billing/recharge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rupees }) }); location.assign(r.url); }
      catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; }
    };
    const quick = el('div', { class: 'chips' }, g.quick.map((q) => {
      const b = el('button', { class: 'btn', type: 'button', text: `₹${q.rupees} · ${q.minutes} min${q.bonus_percent ? ` (+${q.bonus_percent}%)` : ''}` });
      b.addEventListener('click', () => pay(q.rupees, b));
      return b;
    }));
    const go = el('button', { class: 'btn primary', type: 'button', text: 'Recharge' });
    go.addEventListener('click', () => { const r = Number(amount.value); if (!(r >= g.min_recharge && r <= g.max_recharge)) { err.textContent = `Enter an amount between ₹${g.min_recharge} and ₹${g.max_recharge}.`; err.hidden = false; return; } pay(r, go); });
    parts.push(quick, el('div', { class: 'row' }, el('div', { class: 'grow' }, el('label', { class: 'field', for: 'recharge-amount', text: 'Or choose an amount (₹)' }), amount), go), preview);
  }
  for (const p of buy) {
    const b = el('button', { class: 'btn dark', type: 'button', text: info.subscribed ? 'Cancel your current plan first' : `Choose ${p.name}`, disabled: info.subscribed });
    if (!info.subscribed) b.addEventListener('click', () => go('/billing/subscribe', { plan: p.id }, p.name, b));
    parts.push(el('div', { class: 'row', style: { justifyContent: 'space-between' } },
      el('div', {}, el('strong', { text: p.name }), el('div', { class: 'small muted', text: `${p.monthly_minutes} minutes of video a month${p.price_label ? ' · ' + p.price_label : ''}` })), b));
  }
  if (info.subscribed) {
    const b = el('button', { class: 'btn', type: 'button', text: 'Cancel subscription' });
    b.addEventListener('click', () => { if (confirm('Cancel your subscription? Your plan stays active until the end of the period you paid for.')) go('/billing/cancel', {}, 'cancel', b); });
    parts.push(el('div', { class: 'row' }, b, el('span', { class: 'small muted', text: 'Your plan stays active until the end of the period you paid for.' })));
  }
  for (const k of info.packs) {
    const b = el('button', { class: 'btn', type: 'button', text: 'Buy' });
    b.addEventListener('click', () => go('/billing/credits', { pack: k.id }, k.label, b));
    parts.push(el('div', { class: 'row', style: { justifyContent: 'space-between' } },
      el('div', {}, el('strong', { text: k.label }), el('div', { class: 'small muted', text: `${k.minutes} extra minutes that do not expire at the end of the month` })), b));
  }
  if (parts.length === 1) return;
  box.replaceChildren(el('section', { class: 'card stack' }, ...parts, err));
}

// ---- uploads ----------------------------------------------------------------------------------------

// The ordinary way: the file goes through this server (and any proxy in front of it, with its own size limit).
function classicUpload(file, options, show) {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('rights', 'true');
    for (const [k, v] of Object.entries(options)) fd.append(k, v);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/jobs');
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) show(ev.loaded, ev.total); };
    xhr.onload = () => {
      let body = {};
      try { body = JSON.parse(xhr.responseText); } catch (_) { /* not JSON */ }
      if (xhr.status === 201) return resolve(body);
      if (xhr.status === 401) { state.config.signed_in = false; return reject(new SignInNeeded('Sign in first.')); }
      const d = body.detail;
      reject(new Error(Array.isArray(d) ? d.map((x) => x.msg).join('; ') : d || 'The upload failed.'));
    };
    xhr.onerror = () => reject(new Error('The upload could not reach the server.'));
    xhr.send(fd);
  });
}

// The direct way (when the server has object storage): the browser sends the file to the bucket in parts, in parallel,
// each retried on its own, and then tells this server it is done. The bytes never pass through this site's proxy.
const PART_PARALLEL = 3;
const PART_RETRIES = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class DirectUpload {
  constructor(file, options, show) {
    this.file = file; this.options = options; this.show = show;
    this.cancelled = false; this.xhrs = new Set(); this.id = null;
  }

  put(url, blob, onLoaded) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      this.xhrs.add(x);
      x.open('PUT', url);
      x.upload.onprogress = (ev) => onLoaded(ev.loaded);
      x.onload = () => {
        this.xhrs.delete(x);
        if (x.status >= 200 && x.status < 300) {
          const etag = x.getResponseHeader('ETag');
          if (etag) return resolve(etag);
          const e = new Error('The browser could not read the storage service\'s answer. The bucket needs a CORS rule for this site: ask whoever runs the server to run "clipcrow r2-cors".');
          e.kind = 'cors';
          return reject(e);
        }
        const e = new Error(`The storage service refused part of the upload (${x.status}).`);
        e.kind = 'status';
        reject(e);
      };
      x.onerror = () => {
        this.xhrs.delete(x);
        const e = new Error('The upload to storage was interrupted. Check your connection and try again. If it keeps failing, the bucket may be missing its CORS rule for this site.');
        e.kind = 'network';
        reject(e);
      };
      x.onabort = () => { this.xhrs.delete(x); const e = new Error('cancelled'); e.cancelled = true; reject(e); };
      x.send(blob);
    });
  }

  cancel() {
    this.cancelled = true;
    for (const x of this.xhrs) x.abort();
    if (this.id) api(`/uploads/${this.id}`, { method: 'DELETE' }).catch(() => { /* the server expires it anyway */ });
  }

  async run() {
    const json = { 'Content-Type': 'application/json' };
    const start = await api('/uploads', { method: 'POST', headers: json, body: JSON.stringify({ filename: this.file.name, size: this.file.size, rights: true }) });
    this.id = start.id;
    const n = start.parts.length;
    const loaded = new Array(n).fill(0);
    const etags = new Array(n);
    const total = this.file.size;
    const report = () => this.show(loaded.reduce((a, b) => a + b, 0), total);
    let next = 0, failure = null;
    const worker = async () => {
      while (failure === null && !this.cancelled) {
        const i = next++;
        if (i >= n) return;
        const part = start.parts[i];
        const blob = this.file.slice(i * start.part_size, i * start.part_size + part.length);
        for (let attempt = 0; ; attempt++) {
          try {
            etags[i] = await this.put(part.url, blob, (b) => { loaded[i] = b; report(); });
            loaded[i] = part.length; report();
            break;
          } catch (e) {
            loaded[i] = 0;
            if (e.cancelled || e.kind === 'cors' || attempt >= PART_RETRIES) { failure = e; return; }
            await sleep(1000 * 2 ** attempt);
          }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(PART_PARALLEL, n) }, worker));
    if (this.cancelled) { const e = new Error('cancelled'); e.cancelled = true; throw e; }
    if (failure) {
      api(`/uploads/${this.id}`, { method: 'DELETE' }).catch(() => { /* expires on its own */ });
      throw failure;
    }
    this.show(total, total);
    return api(`/uploads/${this.id}/complete`, { method: 'POST', headers: json, body: JSON.stringify({ parts: etags.map((etag, i) => ({ n: i + 1, etag })), options: this.options }) });
  }
}


function pictureField() {
  const picked = [];
  const list = el('div', { class: 'pic-list' });
  const msg = el('div', { class: 'hint', role: 'status' });
  const input = el('input', { type: 'file', id: 'pictures_file', accept: 'image/png,image/jpeg,image/webp', multiple: true });
  const paint = () => {
    list.replaceChildren(...picked.map((p, i) => el('div', { class: 'pic' },
      el('img', { src: `/api/pictures/${p.id}`, alt: `Picture ${i + 1}`, loading: 'lazy' }),
      el('button', { class: 'btn', type: 'button', text: 'Remove', 'aria-label': `Remove picture ${i + 1}`, onclick: async () => {
        try { await api(`/pictures/${p.id}`, { method: 'DELETE' }); } catch (_) { /* already gone */ }
        picked.splice(picked.indexOf(p), 1);
        paint();
      } }))));
    input.disabled = picked.length >= 6;
  };
  input.addEventListener('change', async () => {
    msg.textContent = '';
    for (const file of [...input.files]) {
      if (picked.length >= 6) { msg.textContent = 'Up to 6 pictures.'; break; }
      try {
        const fd = new FormData();
        fd.append('file', file);
        picked.push({ id: (await api('/pictures', { method: 'POST', body: fd })).id });
        paint();
      } catch (ex) { msg.textContent = `${file.name}: ${ex.message}`; }
    }
    input.value = '';
  });
  const node = el('div', {}, el('label', { class: 'field', for: 'pictures_file', text: 'Pictures to show (up to 6)' }), input, list, msg,
    el('div', { class: 'hint', text: 'Screenshots of a news page, a chart or a document. PNG, JPEG or WebP, up to 10 MB each. The AI looks at every picture and decides which moment it fits, and may leave one out. The pictures are sent to the AI service so it can see them: only add what you may share.' }));
  return { node, ids: () => picked.map((p) => p.id).join(',') };
}

// ---- the New job form's own parts: a label with its icon and help, a segmented choice, a toggle chip --------------
const GPU_HELP = 'Automatic tries the on-demand GPU first (it wakes when needed and is billed by time) and uses the home GPU only if the on-demand one cannot take the work. The server does it last.';
function fieldLabel(ic, text, forId, help) {
  return el(forId ? 'label' : 'div', { class: 'field ic', for: forId || null }, icon(ic, 16), el('span', { text }), help ? tip(help, text) : null);
}
// a small set of choices shown side by side (one tap, nothing hidden), instead of a drop-down; the chosen value lives in a hidden input with this id
function segmented(id, ic, label, help, options) {
  const input = el('input', { type: 'hidden', id, value: options[0][0] });
  const group = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  const buttons = options.map(([value, text, ico]) => el('button', { type: 'button', role: 'radio', class: 'seg-opt', 'data-value': value, 'aria-checked': 'false' }, icon(ico, 18), el('span', { text })));
  const pick = (value, notify) => {
    buttons.forEach((b) => { const on = b.dataset.value === value; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    input.value = value;
    if (notify) input.dispatchEvent(new Event('change'));
  };
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => pick(b.dataset.value, true));
    b.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = buttons[(i + step + buttons.length) % buttons.length];
      pick(next.dataset.value, true);
      next.focus();
    });
  });
  group.append(...buttons);
  pick(options[0][0], false);
  return el('div', {}, fieldLabel(ic, label, '', help), group, input);
}
// a yes/no option as a pill: icon, short name, a tick when on, and the longer explanation behind an "i"
const tick = () => { const t = icon('check', 16); t.classList.add('tick'); return t; };
function chip(id, ic, text, help) {
  return el('div', { class: 'tchip-wrap' },
    el('label', { class: 'tchip', for: id }, el('input', { type: 'checkbox', id }), icon(ic, 18), el('span', { text }), tick()),
    tip(help, text));
}

// the goals a person can pick on New job: each one sets the options below it, so the page asks about the outcome and not about switches
const GOALS = [
  ['talk', 'scissors', 'Reels from a long talk', 'Finds the best moments of a talk, podcast or lecture and makes several short reels.'],
  ['vox', 'users', 'Reels from vox populi', 'Street interviews: one reel per person’s answer, cutting to whoever is speaking.'],
  ['clean', 'sparkles', 'One clean reel from a raw take', 'Cuts fumbles, fillers and dead air and keeps picture and sound in sync.'],
  ['edited', 'layers', 'Edited explainer', 'An already edited video: the speaker’s face is framed for the reel, and slides, cards and animations are shown whole on screen.'],
  ['explainer', 'image', 'Explainer with pictures', 'Shows your screenshots when the speaker names them, with their source.'],
  ['whole', 'play', 'Whole video as one reel', 'No selection: one title and one hook, up to 15 minutes.'],
];
function pillGroup(label, key, options) {
  const group = el('div', { class: 'pills', role: 'radiogroup', 'aria-label': label, 'data-pills': key },
    options.map(([v, t]) => el('button', { type: 'button', role: 'radio', class: 'pill', 'data-value': v, 'aria-checked': 'false', text: t })));
  return el('div', { class: 'pill-field' }, el('span', { class: 'grp-t', text: label }), group);
}

async function newJobView(goalHint = '') {
  const c = state.config;
  let brand = { logo: false, outro: false, settings: {} };
  try { brand = await api('/brand'); } catch (e) { if (e instanceof SignInNeeded) throw e; }
  let styles = [];
  try { styles = (await api('/styles')).filter((x) => x.status === 'ready'); } catch (e) { if (e instanceof SignInNeeded) throw e; }
  let file = null;
  let ready = false;                                                    // the steps below exist only once the form is built
  const fileName = el('div', { class: 'small muted', text: `MP4, MOV, MKV or WebM, up to ${c.max_upload_mb} MB` });
  const fileTitle = el('div', { class: 'ttl', text: 'Drop a video here, or choose a file' });
  const fileInput = el('input', { type: 'file', id: 'file', accept: 'video/*,.mkv,.m4v', 'aria-label': 'Video file' });
  const drop = el('label', { class: 'drop', for: 'file' }, fileInput, el('span', { class: 'ico' }, icon('upload', 24)), el('div', {}, fileTitle, fileName));
  const setFile = (f) => {
    file = f;
    drop.classList.toggle('has', !!f);
    fileTitle.textContent = f ? f.name : 'Drop a video here, or choose a file';
    fileName.textContent = f ? `${(f.size / 1048576).toFixed(0)} MB` : `MP4, MOV, MKV or WebM, up to ${c.max_upload_mb} MB`;
  };
  // a planning estimate of the GPU cost for this video, from its length (read in the browser) and how many reels were asked for
  let videoSeconds = 0;
  const costTip = tip('Choose a video to see a rough cost.', 'the cost');
  const gpuHelp = () => ($('gpu') ? ` ${GPU_HELP}` : '');
  const setCost = (value, detail) => { const v = $('cost-val'); if (v) v.textContent = value; costTip.dataset.tip = detail; };
  const estimateCost = () => {
    if (c.accounts && c.pricing && $('cost-val')) {                          // pay as you go: a minute of video is a minute of balance, at a price you can see
      if (!file || !videoSeconds) { setCost('— min', 'Choose a video to see how many minutes it uses.' + gpuHelp()); return; }
      const least = c.pricing.min_job_minutes || 1, real = Math.max(1, Math.ceil(videoSeconds / 60)), minutes = Math.max(least, real);
      setCost(`${minutes} min`, `This video uses ${minutes} minute${minutes > 1 ? 's' : ''} of your balance (₹${(minutes * c.pricing.price_per_minute).toLocaleString()} at ₹${c.pricing.price_per_minute} a minute)${minutes > real ? `; every job is charged at least ${least} minutes` : ''}. Failed or cancelled jobs give the minutes back.` + gpuHelp());
      return;
    }
    const n = c.gpu_worker && c.gpu_worker.estimate;
    if (!n || !$('cost-val')) return;
    if (!file || !videoSeconds) { setCost('₹ —', (file ? 'The video length could not be read, so there is no estimate.' : 'Choose a video to see a rough cost.') + gpuHelp()); return; }
    const minutes = videoSeconds / 60, reels = Math.max(1, Number($('clips').value) || Math.max(3, Math.round(minutes / 6)));   // no count asked: about one reel per six minutes
    const l = n.llm;
    const ai = ((l.in_fixed + l.in_per_minute * minutes + l.in_per_reel * reels) * l.usd_in + l.out_per_reel * reels * l.usd_out) / 1e6 * l.usd_inr * n.markup;
    const gpuBase = videoSeconds * n.listen + ($('multi').value !== 'off' ? videoSeconds * n.who : 0) + reels * n.render;
    const gpu = (rate, extra) => ((gpuBase + extra) / 3600) * rate * n.markup;
    const rupees = (x) => `₹${Math.max(1, Math.round(x))}`;
    const choice = $('gpu') ? $('gpu').value : 'auto';
    const home = gpu(n.home_rate, 0), pod = gpu(n.pod_rate, n.wake);
    const use = choice === 'home' ? home : choice === 'pod' ? pod : (c.gpu_worker.pod && c.gpu_worker.pod.enabled !== false ? pod : (c.gpu_worker.online ? home : pod));
    const both = $('gpu') ? ` Home GPU: ${rupees(ai + home)}. On-demand GPU: ${rupees(ai + pod)}.` : '';
    setCost(`≈ ${rupees(ai + use)}`, `Rough cost for ${Math.round(minutes)} min of video and ${reels} reel${reels > 1 ? 's' : ''}: AI planning ${rupees(ai)} + GPU ${use > 0 ? rupees(use) : 'none'}, with a ${Math.round(n.margin_percent)}% margin.${both} A guide, not a quote.${gpuHelp()}`);
  };
  const readLength = () => {
    videoSeconds = 0;
    if (!file) return estimateCost();
    const v = document.createElement('video'), url = URL.createObjectURL(file);
    v.preload = 'metadata';
    v.onloadedmetadata = () => { URL.revokeObjectURL(url); videoSeconds = v.duration || 0; estimateCost(); };
    v.onerror = () => { URL.revokeObjectURL(url); estimateCost(); };
    v.src = url;
  };
  fileInput.addEventListener('change', () => setFile(fileInput.files[0] || null));
  fileInput.addEventListener('change', readLength);
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault(); drop.classList.remove('over');
    if (e.dataTransfer.files[0]) { setFile(e.dataTransfer.files[0]); readLength(); }
  });

  const pics = pictureField();
  const select = (id, label, options, hint) => el('div', {},
    el('label', { class: 'field', for: id, text: label }),
    el('select', { id }, options.map(([v, t]) => el('option', { value: v, text: t }))),
    hint && el('div', { class: 'hint', text: hint }));
  const text = (id, label, extra = {}, hint) => el('div', {},
    el('label', { class: 'field', for: id, text: label }),
    el('input', { id, type: 'text', ...extra }),
    hint && el('div', { class: 'hint', text: hint }));

  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const bar = el('div', {});
  const progress = el('div', { class: 'progress', hidden: true }, bar);
  const status = el('span', { class: 'small muted', 'aria-live': 'polite' });
  const rights = el('input', { type: 'checkbox', id: 'rights' });
  const submit = el('button', { class: 'btn primary', type: 'submit', text: 'Generate clips' });
  const cancelBtn = el('button', { class: 'btn', type: 'button', text: 'Cancel upload', hidden: true });
  const backBtn = el('button', { class: 'btn', type: 'button', text: 'Back', hidden: true });
  const nextBtn = el('button', { class: 'btn primary', type: 'button', text: 'Next: Goal' });

  const form = el('form', { class: 'stack', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    err.hidden = true;
    if (step < 2) { showStep(step + 1); return; }                      // Enter in a field moves on; only the last step sends
    const fail = (m, at) => { if (at !== undefined) showStep(at); err.textContent = m; err.hidden = false; submit.disabled = false; cancelBtn.hidden = true; progress.hidden = true; status.textContent = ''; };
    if (!file) return fail('Choose a video first.', 0);
    if (file.size > c.max_upload_mb * 1048576) return fail(`That file is larger than the ${c.max_upload_mb} MB limit.`, 0);
    if (!rights.checked) return fail('Confirm that you own this video or have the rights to process it.', 0);
    const lo = $('min_clip').value.trim(), hi = $('max_clip').value.trim();
    if ((lo && !(Number(lo) >= 5)) || (hi && !(Number(hi) >= 10))) return fail('The shortest reel is at least 5 seconds and the longest at least 10.', 1);
    if (lo && hi && Number(lo) >= Number(hi)) return fail('The shortest reel must be shorter than the longest.', 1);
    if (Number(lo) > 900 || Number(hi) > 900) return fail('A reel can be at most 15 minutes (900 seconds).', 1);
    const whole = !lo && !hi && !$('style').value;                       // no length asked for: the whole video is one reel
    // only one end given: the other follows from it
    let minClip = lo, maxClip = hi;
    if (lo && !hi) maxClip = String(Math.min(900, Math.max(Number(lo) * 2, Number(lo) + 30)));
    if (hi && !lo) minClip = String(Math.max(5, Math.min(Number(hi) - 5, Math.round(Number(hi) / 3))));
    if ($('style').value) { minClip = ''; maxClip = ''; }               // a style sets the clip length
    const options = {
      style: $('style').value,
      language: $('language').value, clips: $('clips').value, min_clip: minClip, max_clip: maxClip, spread: $('spread').value,
      multi: $('multi').value, graphics: $('graphics').checked ? 'true' : '', whole: whole ? 'true' : '', clean: $('clean').checked ? 'true' : '', gpu: $('gpu') ? $('gpu').value : '', clean_pace: $('clean_pace').value, clean_take: $('clean_take').value, fresh_transcript: $('fresh_transcript').checked ? 'true' : '', brand: $('brand') ? $('brand').value : '', speaker_name: $('speaker').value, speaker_title: $('role').value,
      cutout: $('cutout').checked ? 'true' : '', immersive: $('immersive').checked ? 'true' : '',
      explainer: $('explainer').checked ? 'true' : '', pictures: pics.ids(), ai_images: $('ai_images').checked ? 'true' : '',
      cover: $('cover').checked ? 'true' : '', logo: $('logo').checked ? 'true' : '', overlay: $('overlay').checked ? 'true' : '', banner: $('show_banner').checked ? 'true' : '', outro: $('outro').checked ? 'true' : '', sounds: $('sounds').checked ? 'true' : '', music: $('music').checked ? 'true' : '', transition: $('transition').value,
    };
    submit.disabled = true;
    progress.hidden = false;
    bar.style.width = '0%';
    const show = (done, total) => {
      bar.style.width = `${Math.round((done / total) * 100)}%`;
      status.textContent = done >= total ? 'Starting…' : `Uploading ${Math.round((done / total) * 100)}% (${(done / 1048576).toFixed(0)} of ${(total / 1048576).toFixed(0)} MB)`;
    };
    try {
      let job;
      if (c.direct_upload) {
        const up = new DirectUpload(file, options, show);
        cancelBtn.hidden = false;
        cancelBtn.onclick = () => { up.cancel(); fail('Upload cancelled.'); };
        try {
          job = await up.run();
        } catch (ex) {
          // a file small enough for the proxy in front of this site can still go the ordinary way
          if (ex.kind === 'network' && file.size <= 90 * 1048576 && !up.cancelled) job = await classicUpload(file, options, show);
          else throw ex;
        }
      } else {
        job = await classicUpload(file, options, show);
      }
      location.hash = `#/jobs/${job.id}`;
    } catch (ex) {
      if (ex instanceof SignInNeeded) { route(); return; }
      if (!(ex.cancelled)) fail(ex.message || 'The upload failed.');
    }
  } },
    pageHead('New job', 'Three short steps: your video, what to make, and how it should look.'),
    el('div', { class: 'stepsbar', role: 'group', 'aria-label': 'Steps' }, [['Video', 0], ['Goal', 1], ['Branding', 2]].map(([t, i]) =>
      el('button', { type: 'button', class: 'stepb', 'data-step': String(i) }, el('b', { text: `${i + 1} · ${t}` }), el('span', { class: 'stepv', id: `stepv-${i}` })))),
    el('div', { class: 'panel', id: 'step-0' },
      drop,
      el('div', { class: 'grid2' }, el('div', {}, fieldLabel('languages', 'Spoken language', 'language', 'Marathi, Hindi and Nepali get a script-aware recogniser so text stays in Devanagari.'),
          el('select', { id: 'language' }, c.languages.map((l) => el('option', { value: l.code, text: l.name })))),
        text('speaker', 'Speaker name (lower third)', { autocomplete: 'off', class: 'deva' }),
        text('role', 'Role', { autocomplete: 'off', class: 'deva' })),
      el('label', { class: 'check', for: 'rights' }, rights, el('span', { text: 'I own this video or have the rights to process it.' })),
      el('section', { class: 'callout' }, el('h2', { text: 'How AI is used' }),
        el('p', { class: 'small', text: 'AI chooses the cut points, titles, hooks and emphasised words. Your footage stays real. Nothing AI-generated is added, and every job keeps a record of what the AI decided.' }))),
    el('div', { class: 'panel', id: 'step-1', hidden: true },
      el('div', { class: 'goals', role: 'radiogroup', 'aria-label': 'What do you want to make' }, GOALS.map(([id, ic, title, desc]) =>
        el('button', { type: 'button', role: 'radio', class: 'goalopt', 'data-goal': id, 'aria-checked': 'false' }, el('span', { class: 'goal-ic' }, icon(ic, 20)),
          el('span', {}, el('strong', { text: title }), el('span', { class: 'goal-d', text: desc }))))),
      el('div', { class: 'row2', id: 'sizing' },
        pillGroup('How many reels', 'count', [['', 'Auto'], ['3', '3'], ['5', '5'], ['8', '8'], ['other', 'Other']]),
        pillGroup('How long', 'len', [['15-30', '15–30 s'], ['30-60', '30–60 s'], ['60-120', '60–120 s'], ['other', 'Other']])),
      el('div', { class: 'grid2', id: 'sizing-custom', hidden: true }, el('div', {}, fieldLabel('layers', 'Clips to make', 'clips', 'Leave empty for about one per two minutes of video.'),
          el('input', { id: 'clips', type: 'number', min: '1', max: '20', placeholder: 'Auto', inputmode: 'numeric' })), el('div', {}, fieldLabel('timer', 'Reel length, seconds', 'min_clip', 'Shortest to longest. Leave both empty and the whole video becomes one reel (up to 15 minutes), with one title and hook. Give only one and the other follows from it. Longer reels suit a cleaned raw recording.'),
          el('div', { class: 'range2' },
            el('input', { id: 'min_clip', type: 'number', min: '5', max: '900', value: '30', inputmode: 'numeric', 'aria-label': 'Shortest reel, seconds' }),
            el('span', { class: 'to', text: 'to' }),
            el('input', { id: 'max_clip', type: 'number', min: '10', max: '900', value: '120', inputmode: 'numeric', 'aria-label': 'Longest reel, seconds' })))),
      segmented('multi', 'users', 'People in the video',
        'One person on screen is the quickest. Choose “Cut to speaker” or “Stack two” for interviews and podcasts filmed with a wide shot: it finds who is talking and either cuts to them or shows two at once.',
        [['off', 'One person', 'user-round'], ['switch', 'Cut to speaker', 'users'], ['split', 'Stack two', 'columns-2']]),
      el('div', { id: 'clean-opts', class: 'pair2', hidden: true },
          select('clean_pace', 'How tight', [['natural', 'Natural'], ['fast', 'Fast'], ['tight', 'Tight']],
            'Natural keeps short pauses (talks, courses, interviews). Fast is tighter (YouTube talking head). Tight is jump-cut style (Reels and Shorts).'),
          select('clean_take', 'A passage said twice', [['last', 'Keep the last take'], ['best', 'Keep the best take']],
            'Keep the last take is the usual retake. Keep the best take lets the AI judge which one is better.')),
      el('div', { id: 'explainer-opts', class: 'stack', hidden: true, style: { paddingLeft: '30px' } },
        pics.node,
        el('label', { class: c.ai_images ? 'check' : 'check muted', for: 'ai_images' }, el('input', { type: 'checkbox', id: 'ai_images', disabled: !c.ai_images }),
          el('span', {}, el('strong', { text: 'Also generate images with AI' }), el('br'),
            el('span', { class: 'muted', text: c.ai_images ? 'AI-generated pictures mean most platforms ask you to label the video as AI content.' : 'Not set up on this server.' })))),
      el('details', { class: 'adv fine' }, el('summary', {}, 'Fine-tune', el('span', { class: 'sub', text: 'selection, cutting, look, sound' })),
        el('div', { class: 'stack' },
          el('div', { class: 'grp-t', text: 'Selection' }),
          el('div', { class: 'grid2' }, select('spread', 'Spread across the video', [['0.5', 'Balanced (recommended)'], ['0', 'Off: best clips first'], ['0.8', 'Wide']],
        'Keeps clips from being slices of one section.'), select('style', 'Style from a reference', [['', 'None'], ...styles.map((x) => [x.id, x.name])],
        styles.length ? 'Uses what was measured in that reference: clip length, caption size, colour and position, and how often the picture pushes in.'
          : 'Measure a reference video on the Styles page, then pick it here.')),
          el('div', { class: 'grp-t', text: 'Cutting' }),
          el('div', { class: 'chips' }, chip('clean', 'scissors', 'Raw recording: cut fumbles and dead air',
        'Removes ums and ahs, stutters, a sentence the speaker started again, “sorry, once more” takes and long silences, keeping picture and sound in sync. Best for one person talking to camera; the clips are made from the cleaned video. Uses the AI to spot restarted takes.')),
          el('label', { class: 'check', for: 'fresh_transcript' }, el('input', { type: 'checkbox', id: 'fresh_transcript' }),
        el('span', {}, el('strong', { text: 'Listen to the recording again' }), el('br'),
          el('span', { class: 'muted', text: 'If you already made a job from this very file, its words are used again and nothing is transcribed twice. Tick this to transcribe it afresh (for example after changing the recogniser).' }))),
          el('div', { class: 'grp-t', text: 'Look' }),
          select('transition', 'Effect on every hard cut', [['none', 'None'], ['flash', 'Flash'], ['blur', 'Blur'], ['dip', 'Dip to black'], ['whip', 'Whip']],
        'A short effect where two stretches of the recording were joined, the speaker changes or a slide starts. You can change it per clip afterwards.'),
          el('label', { class: 'check', for: 'cutout' }, el('input', { type: 'checkbox', id: 'cutout' }),
        el('span', {}, el('strong', { text: 'Text behind the speaker' }), el('br'),
          el('span', { class: 'muted', text: 'Cuts the person out so a big word can sit behind them. Slower to render; best for a single face.' }))),
          el('label', { class: 'check', for: 'immersive' }, el('input', { type: 'checkbox', id: 'immersive' }),
        el('span', {}, el('strong', { text: 'Slow push-ins' }), el('br'),
          el('span', { class: 'muted', text: 'The picture eases in as a new sentence begins, then snaps back. Suits a person talking to camera.' }))),
          el('label', { class: 'check', for: 'graphics' }, el('input', { type: 'checkbox', id: 'graphics' }),
        el('span', {}, el('strong', { text: 'Video has slides, cards or graphics' }), el('br'),
          el('span', { class: 'muted', text: 'For explainers that cut away from the speaker to text cards, charts or pictures. Those moments are shown whole instead of cropped to the middle, so the text is not cut off. Moments with the speaker are still framed on their face.' }))),
          el('label', { class: 'check', for: 'explainer' }, el('input', { type: 'checkbox', id: 'explainer' }),
        el('span', {}, el('strong', { text: 'Explainer: show pictures' }), el('br'),
          el('span', { class: 'muted', text: 'Puts a picture over the video where the speaker names something: a picture you add below (the AI looks at it and picks the moment), or an AI-generated image.' }))),
          el('div', { class: 'grp-t', text: 'Sound' }),
          el('label', { class: 'check', for: 'sounds' }, el('input', { type: 'checkbox', id: 'sounds' }),
        el('span', {}, el('strong', { text: 'Quiet sound cues' }), el('br'),
          el('span', { class: 'muted', text: 'A soft pop, whoosh or tick under the speech where a title, card, picture or push-in appears, never on every word. Switch it off per clip when you edit.' })))))),
    el('div', { class: 'panel', id: 'step-2', hidden: true },
      el('div', { class: 'brandrow' },
        el('div', { class: 'stack' }, el('div', {}, fieldLabel('badge-check', 'Brand', brand.brands && brand.brands.length > 1 ? 'brand' : '', 'What goes on every clip. Logo, ending video, music, look, speaker and captions come from the chosen brand; set them up on the Brand page.'),
        brand.brands && brand.brands.length > 1 && el('select', { id: 'brand', class: 'brand-pick' }, brand.brands.map((b) => el('option', { value: b.id, text: b.name + (b.default ? ' (default)' : '') }))),
        el('div', { class: 'chips' },
          chip('logo', 'badge-check', 'Logo', 'Your logo in a corner of every clip.'),
          chip('overlay', 'layers', 'Overlay', 'Your PNG overlay (a frame or a graphic) on top of the video.'),
          chip('cover', 'type', 'Cover title', 'A bold title (the hook line) for the first quarter-second, so the poster frame says what the clip is about. You also get it as a picture. Platforms choose their own thumbnail, so this raises the odds, it cannot force it.'),
          chip('show_banner', 'megaphone', 'Full-video banner', 'A “watch the full video” line with your channel name.'),
          chip('outro', 'film', 'Ending video', 'Your branding video, added at the end of each clip.')),
        el('p', { class: 'note', id: 'brand-note', 'aria-live': 'polite' })), el('label', { class: brand.music ? 'check' : 'check muted', for: 'music' }, el('input', { type: 'checkbox', id: 'music', disabled: !brand.music, checked: brand.music && !!brand.settings.default_music }),
        el('span', {}, el('strong', { text: 'Background music (ducks under the speech)' }), el('br'),
          el('span', { class: 'muted', id: 'music-hint', 'data-keep': '1' }, brand.music ? `${brand.music_name} (${brand.music_seconds} s), kept below the voice and lowered further while someone talks.` : ['No music chosen. ', el('a', { href: '#/brand', text: 'Pick a track or add your own on the Brand page' }), '.'])))),
        el('div', { class: 'cpv-wrap' },
          el('div', { class: 'cpv', id: 'cpv', role: 'img', 'aria-label': 'Preview of a clip with the chosen branding' },
            el('span', { class: 'cpv-face' }), el('span', { class: 'cpv-cap' }, 'तुमची झोप ', el('em', { text: 'का' }), ' महत्त्वाची आहे'),
            el('i', { class: 'cpv-t cpv-logo', text: 'Logo' }), el('i', { class: 'cpv-t cpv-banner', text: 'Watch the full video' }), el('i', { class: 'cpv-t cpv-cover', text: 'Cover title' }),
            el('i', { class: 'cpv-t cpv-overlay' }), el('i', { class: 'cpv-t cpv-outro', text: '+ ending video' })),
          el('p', { class: 'small muted', text: 'A sample clip with your choices.' })))),
    err, progress,
    el('div', { class: 'actionbar' }, el('div', { class: 'abar' },
      el('div', { class: 'sum', id: 'sum', 'aria-live': 'polite' }),
      el('div', { class: 'grp' },
        c.gpu_worker && c.gpu_worker.enabled && el('div', { class: 'gpu' }, icon('cpu', 18),
          el('select', { id: 'gpu', 'aria-label': 'Which GPU does the heavy work' }, [['auto', 'GPU: automatic'], ['pod', 'GPU: on-demand (billed by time)'], ['home', 'GPU: home only']].map(([v, t]) => el('option', { value: v, text: t }))),
          !(c.gpu_worker.estimate || (c.accounts && c.pricing)) && tip(GPU_HELP, 'the GPU choice')),
        ((c.gpu_worker && c.gpu_worker.estimate) || (c.accounts && c.pricing)) && el('div', { class: 'cost' }, icon('wallet', 18), el('span', { class: 'cost-val', id: 'cost-val', 'aria-live': 'polite', text: '₹ —' }), costTip),
        status, cancelBtn, backBtn, nextBtn, submit))));


  const $ = (id) => form.querySelector('#' + id);
  for (const id of ['clips', 'multi', 'gpu']) if ($(id)) $(id).addEventListener('change', estimateCost);
  if ($('clips')) $('clips').addEventListener('input', estimateCost);
  const lengthChanged = () => {
    const whole = !$('min_clip').value.trim() && !$('max_clip').value.trim() && !$('style').value;
    const styled = !!$('style').value;
    $('clips').disabled = whole; $('style').disabled = whole;
    $('min_clip').disabled = styled; $('max_clip').disabled = styled;
  };
  $('min_clip').addEventListener('input', lengthChanged); $('max_clip').addEventListener('input', lengthChanged); $('style').addEventListener('change', lengthChanged);
  $('clean').addEventListener('change', () => {
    $('clean-opts').hidden = !$('clean').checked;
    const hi = Number($('max_clip').value);
    if ($('clean').checked && !$('style').value && hi > 0 && hi <= 90) { $('min_clip').value = ''; $('max_clip').value = ''; lengthChanged(); }       // a cleaned recording is one reel
    else if (!$('clean').checked && !$('min_clip').value.trim() && !$('max_clip').value.trim()) { $('min_clip').value = '30'; $('max_clip').value = '120'; lengthChanged(); }
  });
  $('explainer').addEventListener('change', () => { $('explainer-opts').hidden = !$('explainer').checked; });
  const applyBrand = (b) => {                                                                      // the rows that depend on the chosen brand
    const missing = [];
    const chipSet = (id, have, on, what, haveText) => {
      const box = $(id), wrap = box.closest('.tchip-wrap');
      box.disabled = !have; box.checked = have && !!on; wrap.classList.toggle('off', !have);
      wrap.querySelector('.info').dataset.tip = have ? haveText : `No ${what} for this brand yet: add one on the Brand page.`;
      if (!have) missing.push(what);
    };
    chipSet('logo', b.logo, b.settings.default_logo, 'logo', 'Your logo in a corner of every clip.');
    chipSet('overlay', b.overlay, b.settings.default_overlay, 'overlay', 'Your PNG overlay on top of every clip.');
    chipSet('show_banner', !!b.settings.banner_handle, b.settings.default_banner, 'channel name', b.settings.banner_handle ? `A “watch the full video” line with your channel: ${b.settings.banner_handle}.` : '');
    chipSet('outro', b.outro, b.settings.default_outro, 'ending video', b.outro ? `Your branding video (${b.outro_seconds} s), added at the end of each clip.` : '');
    $('cover').checked = !!b.settings.default_cover;
    $('brand-note').replaceChildren(...(missing.length ? [`Not set up for this brand: ${missing.join(', ')}. `, el('a', { href: '#/brand', text: 'Open the Brand page' }), '.'] : []));
    const mbox = $('music'), mlabel = mbox.closest('label');
    mbox.disabled = !b.music; mbox.checked = !!b.music && !!b.settings.default_music; mlabel.className = b.music ? 'check' : 'check muted';
    $('music-hint').replaceChildren(...[].concat(b.music ? `${b.music_name} (${b.music_seconds} s), kept below the voice and lowered further while someone talks.` : ['No music for this brand. ', el('a', { href: '#/brand', text: 'Open the Brand page' }), '.']));
    $('speaker').placeholder = b.settings.speaker_name || ''; $('role').placeholder = b.settings.speaker_title || '';
    syncUI();
  };
  if ($('brand')) {
    $('brand').value = brand.id;
    $('brand').addEventListener('change', async () => { try { applyBrand(await api(`/brand?brand=${$('brand').value}`)); } catch (e) { if (e instanceof SignInNeeded) route(); } });
  }
  applyBrand(brand);
  $('style').addEventListener('change', lengthChanged);                                              // the style sets the clip length

  // ---- steps, goals, sizing, the live summary and the sample clip ---------------------------------------------------------------------
  const stepBtns = [...form.querySelectorAll('.stepb')];
  const panels = [0, 1, 2].map((i) => $(`step-${i}`));
  const GOAL_NAME = Object.fromEntries(GOALS.map(([id, , t]) => [id, t]));
  let step = 0, goal = '';
  const custom = { count: false, len: false };
  function showStep(i, scroll = true) {
    step = i;
    panels.forEach((p, k) => { p.hidden = k !== i; });
    stepBtns.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.classList.toggle('done', k < i); });
    backBtn.hidden = i === 0; nextBtn.hidden = i === 2; submit.hidden = i !== 2;
    nextBtn.textContent = i === 0 ? 'Next: Goal' : 'Next: Branding';
    syncUI();
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function syncUI() {
    if (!ready) return;
    const opt = $('language').selectedOptions[0];
    const feats = [['logo', 'Logo'], ['overlay', 'Overlay'], ['cover', 'Cover title'], ['show_banner', 'Banner'], ['outro', 'Ending video'], ['music', 'Music']].filter(([id]) => $(id) && $(id).checked).map(([, t]) => t);
    const single = goal === 'whole' || goal === 'clean';
    const n = $('clips').value.trim(), lo = $('min_clip').value.trim(), hi = $('max_clip').value.trim();
    const made = single ? '1 reel' : `${n || 'auto'} reels${lo && hi ? ` of ${lo}–${hi} s` : ''}`;
    $('sum').textContent = [opt ? opt.textContent : '', GOAL_NAME[goal], made, feats.length ? feats.join(', ') : 'no branding'].filter(Boolean).join(' · ');
    $('stepv-0').textContent = file ? file.name : 'Choose a video';
    $('stepv-1').textContent = GOAL_NAME[goal] || '';
    $('stepv-2').textContent = feats.length ? feats.join(', ') : 'none';
    const pv = $('cpv');
    for (const [id, cls] of [['logo', 'logo'], ['overlay', 'overlay'], ['cover', 'cover'], ['show_banner', 'banner'], ['outro', 'outro']]) pv.classList.toggle(`on-${cls}`, !!$(id).checked);
    $('sizing').hidden = single;
    $('sizing-custom').hidden = single || !(custom.count || custom.len);
  }
  const setPill = (key, value) => form.querySelectorAll(`[data-pills="${key}"] .pill`).forEach((b) => b.setAttribute('aria-checked', b.dataset.value === value ? 'true' : 'false'));
  const setLen = (lo, hi) => { $('min_clip').value = lo; $('max_clip').value = hi; $('min_clip').dispatchEvent(new Event('input')); };
  const setClips = (v) => { $('clips').value = v; $('clips').dispatchEvent(new Event('input')); };
  const toggleBox = (id, on) => { if ($(id).checked !== on) { $(id).checked = on; $(id).dispatchEvent(new Event('change')); } };
  const pickMulti = (v) => { const b = $('multi').parentElement.querySelector(`[data-value="${v}"]`); if (b) b.click(); };
  function applyGoal(g) {
    goal = g;
    form.querySelectorAll('.goalopt').forEach((b) => b.setAttribute('aria-checked', b.dataset.goal === g ? 'true' : 'false'));
    toggleBox('clean', false); toggleBox('explainer', false); $('graphics').checked = false; $('immersive').checked = false; pickMulti('off');         // every goal starts from the same plain settings
    custom.count = false; custom.len = false;
    setClips(''); setPill('count', ''); setLen('30', '60'); setPill('len', '30-60');
    if (g === 'vox') { pickMulti('switch'); setLen('15', '45'); setPill('len', 'other'); custom.len = true; }
    else if (g === 'clean') toggleBox('clean', true);
    else if (g === 'explainer') toggleBox('explainer', true);
    else if (g === 'edited') { $('graphics').checked = true; $('immersive').checked = true; }
    else if (g === 'whole') setLen('', '');
    syncUI();
  }
  form.addEventListener('click', (e) => {
    const goalBtn = e.target.closest('.goalopt');
    if (goalBtn) { applyGoal(goalBtn.dataset.goal); return; }
    const pill = e.target.closest('.pill');
    if (!pill) return;
    const key = pill.parentElement.dataset.pills, v = pill.dataset.value;
    setPill(key, v);
    custom[key] = v === 'other';
    if (key === 'count' && v !== 'other') setClips(v);
    if (key === 'len' && v !== 'other') { const [lo, hi] = v.split('-'); setLen(lo, hi); }
    syncUI();
    if (v === 'other') $(key === 'count' ? 'clips' : 'min_clip').focus();
  });
  stepBtns.forEach((b, i) => b.addEventListener('click', () => showStep(i)));
  backBtn.addEventListener('click', () => showStep(Math.max(0, step - 1)));
  nextBtn.addEventListener('click', () => showStep(Math.min(2, step + 1)));
  form.addEventListener('change', syncUI);
  form.addEventListener('input', syncUI);
  drop.addEventListener('drop', syncUI);
  app.replaceChildren(form);
  ready = true;
  showStep(0, false);
  applyGoal(goalHint || 'talk');
}

// ---- shared page header: every screen starts the same way (title, one line of purpose, the page's actions) ------------------------------
function pageHead(title, purpose, ...actions) {
  return el('header', { class: 'phead' },
    el('div', { class: 'phead-text' }, el('h1', { text: title }), purpose ? el('p', { class: 'lead', text: purpose }) : null),
    actions.filter(Boolean).length ? el('div', { class: 'phead-actions' }, ...actions.filter(Boolean)) : null);
}
const DAY = 86400000;
const ago = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return 'just now';
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 129600) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
};

// ---- Home: where a person lands after signing in. What is running, what needs them, and the next thing to do ---------------------------
async function homeView() {
  const c = state.config;
  const [jobs, me, brand] = await Promise.all([
    api('/jobs').catch((e) => { if (e instanceof SignInNeeded) throw e; return []; }),
    c.accounts && c.signed_in ? api('/me').catch((e) => { if (e instanceof SignInNeeded) throw e; return null; }) : null,
    api('/brand').catch((e) => { if (e instanceof SignInNeeded) throw e; return null; }),
  ]);
  const running = jobs.filter((j) => j.status === 'running' || j.status === 'queued');
  const ready = jobs.filter((j) => j.status === 'done' && Date.now() - new Date(j.created_at).getTime() < 3 * DAY && j.clips.some((k) => k.ready));
  const failed = jobs.filter((j) => j.status === 'failed' && Date.now() - new Date(j.created_at).getTime() < 7 * DAY);

  // what needs the person, most urgent first. Every item says what to do and links there.
  const todo = [];
  failed.slice(0, 3).forEach((j) => todo.push({ tone: 'bad', ic: 'triangle-alert', title: 'A job did not finish', text: `${j.name} · ${ago(j.created_at)}`, href: `#/jobs/${j.id}`, go: 'See why' }));
  if (me && me.left_minutes < 10) todo.push({ tone: 'warn', ic: 'wallet', title: `${me.left_minutes} minutes left`, text: 'Add minutes before your next job so it does not stop at the start.', href: '#/account', go: 'Add minutes' });
  ready.slice(0, 3).forEach((j) => {
    const n = j.clips.filter((k) => k.ready).length;
    todo.push({ tone: 'ok', ic: 'send', title: `${n} clip${n > 1 ? 's' : ''} ready to share`, text: `${j.name} · ${ago(j.created_at)}`, href: `#/jobs/${j.id}`, go: 'Open' });
  });
  if (brand && !brand.logo && !(brand.settings && brand.settings.banner_handle) && jobs.length) todo.push({ tone: 'info', ic: 'badge-check', title: 'Your brand is empty', text: 'Add a logo, a channel name or an overlay once and every clip carries it.', href: '#/brand', go: 'Set up brand' });

  const tile = (label, value, hint, href) => el(href ? 'a' : 'div', { class: 'tile', href: href || null }, el('span', { class: 'tile-l', text: label }), el('span', { class: 'tile-v', text: value }), el('span', { class: 'tile-h', text: hint }));
  const tiles = el('div', { class: 'tiles' },
    me ? tile('Minutes left', String(me.left_minutes), `${me.plan.name}${me.credit_minutes ? ` · ${me.credit_minutes} added` : ''}`, '#/account') : null,
    me ? tile('Used this month', String(me.used_minutes), me.plan.monthly_minutes ? `of ${me.plan.monthly_minutes} in your plan` : 'minutes of video', '#/account') : null,
    tile('Running now', String(running.length), running.length ? 'open Jobs to follow them' : 'nothing in progress', '#/jobs'),
    tile('Jobs made', String(jobs.length), jobs.length ? `last one ${ago(jobs[0].created_at)}` : 'none yet', '#/jobs'));

  const startCard = jobs.length ? null : el('section', { class: 'card hero' },
    el('h2', { text: 'Make your first reel' }),
    el('p', { class: 'muted', text: 'Upload one video. ClipCrow listens, picks the best moments, frames the speaker and burns in captions. It takes three short steps.' }),
    el('ol', { class: 'flow' }, [['Video', 'Choose the file and its language.'], ['Goal', 'Reels from a long talk, a clean take, an explainer or the whole video.'], ['Branding', 'Logo, overlay, cover title and ending, with a preview.']].map(([t, d]) => el('li', {}, el('strong', { text: t }), el('span', { text: d })))),
    el('div', { class: 'row' }, el('a', { class: 'btn primary', href: '#/new', text: 'New job' })));

  const attention = el('section', { class: 'card stack' }, el('h2', { text: 'Needs you' }),
    todo.length ? el('ul', { class: 'todo' }, todo.map((t) => el('li', { class: `todo-${t.tone}` }, el('span', { class: 'todo-ic' }, icon(t.ic, 18)),
      el('span', { class: 'todo-t' }, el('strong', { text: t.title }), el('span', { text: t.text })), el('a', { class: 'btn', href: t.href, text: t.go }))))
      : el('p', { class: 'muted', text: running.length ? 'Nothing needs you. Your jobs are running; we email you when they finish if you turned that on.' : 'Nothing needs you right now.' }));

  const recent = el('section', { class: 'card stack' }, el('div', { class: 'row between' }, el('h2', { text: 'Recent jobs' }), el('a', { href: '#/jobs', text: 'All jobs' })),
    jobs.length ? el('ul', { class: 'recent' }, jobs.slice(0, 5).map((j) => el('li', {},
      el('a', { href: `#/jobs/${j.id}`, translate: 'no', text: j.name }),
      el('span', { class: `badge ${STATUS_CLASS[j.status]}`, text: statusText(j) }),
      el('span', { class: 'small muted', text: ago(j.created_at) }))))
      : el('p', { class: 'muted', text: 'Jobs you start appear here.' }));

  const guides = el('section', { class: 'stack' }, el('h2', { text: 'Get more out of ClipCrow' }),
    el('div', { class: 'guides' }, [
      ['badge-check', 'Brand once, use everywhere', 'Logo, overlay, cover title, channel banner and ending video are saved to your brand and ticked on every new job.', '#/brand', 'Open Brand'],
      ['scissors', 'Clean up a raw recording', 'Cuts ums, restarts and dead air and keeps picture and sound in sync. Best for one person to camera.', '#/new?goal=clean', 'Start a clean take'],
      ['image', 'Explain with your screenshots', 'Add pictures and ClipCrow shows each one when the speaker names it, with its source, and moves the captions out of the way.', '#/new?goal=explainer', 'Start an explainer'],
      ['palette', 'Copy a look you like', 'Measure a reference video once and reuse its clip length, caption style and pace on new jobs.', '#/styles', 'Open Styles'],
    ].map(([ic, t, d, href, go]) => el('a', { class: 'guide', href }, el('span', { class: 'guide-ic' }, icon(ic, 20)), el('strong', { text: t }), el('span', { text: d }), el('span', { class: 'guide-go', text: go })))));

  app.replaceChildren(pageHead('Home', 'What is running, what needs you, and the next thing to make.', jobs.length ? el('a', { class: 'btn primary', href: '#/new', text: 'New job' }) : null),
    startCard, tiles, el('div', { class: 'two' }, attention, recent), guides);
}

const STATUS_CLASS = { queued: 'queued', running: 'running', done: 'done', failed: 'failed', cancelled: 'cancelled' };
const STAGE_LABEL = { transcribe: 'Transcribe', plan: 'Plan', assets: 'Pictures', frame: 'Frame', render: 'Render' };
const STAGE_WORD = { transcribe: 'Transcribing', plan: 'Planning', assets: 'Making pictures', frame: 'Framing clips', render: 'Rendering' };
const STATE_TEXT = { pending: 'Waiting', running: 'Working…', done: 'Done', skipped: 'Skipped', failed: 'Failed' };

function statusText(job) {
  if (job.status === 'queued') return job.queue_position > 1 ? `Waiting (${job.queue_position - 1} ahead)` : 'Waiting to start';
  if (job.status === 'running') {
    if (job.cancel_requested) return 'Stopping…';
    const s = job.stages.find((x) => x.state === 'running');
    return s ? STAGE_WORD[s.name] : 'Working';
  }
  return { done: 'Done', failed: 'Failed', cancelled: 'Cancelled' }[job.status];
}

async function jobView(jobId) {
  let job = await api(`/jobs/${jobId}`);
  let timer = null, dead = false, usageLoaded = false;

  const title = el('h1', { translate: 'no' });
  const meta = el('div', { class: 'small muted' });
  const badge = el('span', { class: 'badge', 'aria-live': 'polite' });
  const cancelBtn = el('button', { class: 'btn', type: 'button', text: 'Cancel job', onclick: async () => {
    cancelBtn.disabled = true;
    try { job = await api(`/jobs/${jobId}/cancel`, { method: 'POST' }); update(); } catch (e) { cancelBtn.disabled = false; alert(e.message); }
  } });
  // where "Run again" starts: from the beginning, or from a step this job already finished (only the steps that really can be continued are offered)
  const RESUME_WORDS = { plan: 'Planning (keeps the words)', frame: 'Framing (keeps the plan)', render: 'Rendering (keeps finished clips)' };
  const resumeSel = el('select', { class: 'resume-pick', 'aria-label': 'Where to continue from', hidden: true });
  const retryBtn = el('button', { class: 'btn primary', type: 'button', text: 'Run again', hidden: true, onclick: async () => {
    retryBtn.disabled = true;
    const from = resumeSel.hidden ? '' : resumeSel.value;
    try {
      job = await api(`/jobs/${jobId}/retry`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(from ? { resume_from: from } : {}) });
      retryBtn.disabled = false; update();
    } catch (e) { retryBtn.disabled = false; alert(e.message); }
  } });
  const syncResume = () => {                                                     // fills the list from the job's own "resumable" steps
    const steps = (job && job.resumable) || [];
    const stopped = job && ['failed', 'cancelled'].includes(job.status);
    resumeSel.hidden = !(stopped && steps.length);
    if (resumeSel.hidden) return;
    const keep = resumeSel.value;
    resumeSel.replaceChildren(...[...steps].reverse().map((st) => el('option', { value: st, text: `Continue from: ${RESUME_WORDS[st] || st}` })), el('option', { value: '', text: 'Start over (everything again)' }));
    resumeSel.value = [...resumeSel.options].some((o) => o.value === keep) ? keep : steps[steps.length - 1];
  };
  const deleteBtn = el('button', { class: 'btn', type: 'button', text: 'Delete', onclick: async () => {
    if (!confirm('Delete this job and its clips?')) return;
    try { await api(`/jobs/${jobId}`, { method: 'DELETE' }); location.hash = '#/jobs'; } catch (e) { alert(e.message); }
  } });
  const errBox = el('div', { class: 'alert', role: 'alert', hidden: true });
  const stages = el('div', { class: 'stages' });
  const logPre = el('pre', { tabindex: '0', 'aria-label': 'Job log' });
  const logCard = el('details', { class: 'activity log', open: true }, el('summary', { text: 'Activity' }), logPre);
  let logClosed = false;
  const timeline = el('div', {});
  const clipsGrid = el('div', { class: 'clips' });
  const zipLink = el('a', { class: 'btn dark', href: `/api/jobs/${jobId}/clips.zip`, hidden: true });
  const picked = new Set();                                                       // reels ticked for scheduling
  const pickAll = el('button', { class: 'btn', type: 'button', hidden: true, onclick: () => {
    const ready = job.clips.filter((c) => c.ready);
    const every = ready.every((c) => picked.has(c.id));
    for (const c of ready) { if (every) picked.delete(c.id); else picked.add(c.id); }
    for (const [id, e] of cards) { const b = e.card.querySelector('input.pick'); if (b) b.checked = picked.has(id); }
    paintPick();
  } });
  const pickBar = el('div', { class: 'actionbar', hidden: true }, el('div', { class: 'row' }, el('span', { role: 'status', 'aria-live': 'polite' }),
    el('a', { class: 'btn primary', href: '#' })));
  function paintPick() {
    const n = picked.size;
    pickBar.hidden = n === 0;
    pickBar.querySelector('span').textContent = `${n} reel${n === 1 ? '' : 's'} chosen`;
    const a = pickBar.querySelector('a');
    a.textContent = 'Schedule on channels';
    a.href = `#/jobs/${jobId}/schedule?clips=${[...picked].join(',')}`;
    const ready = job.clips.filter((c) => c.ready);
    pickAll.textContent = ready.length && ready.every((c) => picked.has(c.id)) ? 'Clear choice' : 'Choose all reels';
  }
  const clipsSection = el('section', { hidden: true }, el('div', { class: 'row', style: { justifyContent: 'space-between' } }, el('h2', { text: 'Clips' }), el('div', { class: 'row' }, pickAll, zipLink)), timeline, el('div', { style: { height: '20px' } }), clipsGrid, pickBar);
  const usageBody = el('div', { class: 'small muted', text: 'The usage record appears once the plan is ready.' });
  const usage = el('details', { class: 'card usage', hidden: true }, el('summary', { text: 'AI usage and disclosure' }), el('div', { style: { marginTop: '12px' } }, usageBody));
  const cutBody = el('div', { class: 'small muted', text: 'Loading…' });
  const cutCard = el('details', { class: 'card usage', hidden: true }, el('summary', { text: 'What was cut from your recording' }), el('div', { style: { marginTop: '12px' } }, cutBody));
  const trBody = el('div', { class: 'small muted', text: 'Loading…' });
  const trCard = el('details', { class: 'card usage', hidden: true }, el('summary', { text: 'Check or fix the words (optional)' }), el('div', { style: { marginTop: '12px' } }, trBody));
  const whoBody = el('div', { class: 'small muted', text: 'Loading…' });
  const whoCard = el('details', { class: 'card usage', hidden: true }, el('summary', { text: 'Who is who on screen (optional)' }), el('div', { style: { marginTop: '12px' } }, whoBody));
  let whoLoaded = false;
  async function loadWho() {
    if (whoLoaded || job.status !== 'done' || job.source_removed) return;
    whoLoaded = true;
    try {
      const r = await api(`/jobs/${jobId}/speakers`);
      if (!r.available) {
        if (!r.can_build && !r.building) { whoCard.hidden = true; return; }
        whoCard.hidden = false;
        const go = el('button', { class: 'btn', type: 'button', text: 'Find who is speaking', disabled: !!r.building });
        const note = el('div', { class: 'small', role: 'status', text: r.building ? 'Working on it. This takes a few minutes; the activity log says how far it is.' : '' });
        go.addEventListener('click', async () => {
          go.disabled = true;
          try { await api(`/jobs/${jobId}/speakers/build`, { method: 'POST' }); note.textContent = 'Started. This takes a few minutes; the clips are framed again when it is done.'; } catch (ex) { note.textContent = ex.message; go.disabled = false; }
        });
        whoBody.className = '';
        whoBody.replaceChildren(el('p', { class: 'small muted', text: 'If several people sit in the picture and one or two talk at a time, the app can listen to the voices and show the one who is speaking. This video was made without it.' }), el('div', { class: 'row' }, go, note));
        setTimeout(() => { whoLoaded = false; }, 15000);
        return;
      }
      whoCard.hidden = false;
      const msg = el('div', { class: 'small', role: 'status' });
      const save = el('button', { class: 'btn primary', type: 'button', text: 'Save and frame the clips again', disabled: true });
      const picks = [];
      const rows = r.voices.map((v) => {
        const sel = el('select', { id: `voice-${v.voice}` }, [el('option', { value: '', text: 'Off screen (nobody here)' }), ...r.seats.map((s) => el('option', { value: String(s.n), text: `Person ${s.n}` }))]);
        sel.value = v.seat ? String(v.seat) : '';
        sel.addEventListener('change', () => { save.disabled = !picks.some(([vv, ss]) => ss.value !== (vv.seat ? String(vv.seat) : '')); });
        picks.push([v, sel]);
        const mins = v.seconds >= 90 ? `${Math.round(v.seconds / 60)} min` : `${v.seconds} s`;
        return el('div', { class: 'who-row' },
          el('div', {}, el('strong', { text: `Voice ${v.voice + 1}` }), el('span', { class: 'muted', text: ` · speaks for about ${mins}${v.changed ? ' · set by you' : ''}` })),
          el('audio', { controls: true, preload: 'none', src: `/api/jobs/${jobId}/speakers/${v.voice}/sample`, 'aria-label': `Hear voice ${v.voice + 1}` }),
          el('div', {}, el('label', { class: 'field', for: sel.id, text: 'Whose voice is this?' }), sel));
      });
      save.addEventListener('click', async () => {
        const voices = {};
        for (const [v, sel] of picks) voices[String(v.voice)] = sel.value ? parseInt(sel.value, 10) : null;
        save.disabled = true;
        msg.textContent = 'Saving…';
        try {
          const done = await api(`/jobs/${jobId}/speakers`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voices }) });
          msg.textContent = done.clips.length ? `Saved. ${done.clips.length} clip(s) are being framed again.` : 'Nothing changed.';
          whoLoaded = false;
          setTimeout(() => { whoBody.replaceChildren(); loadWho(); }, 1200);
        } catch (ex) { msg.textContent = ex.message; }
      });
      whoBody.className = '';
      whoBody.replaceChildren(...[
        el('p', { class: 'small muted', text: 'Each clip cuts to the person whose voice you hear. The app matched the voices to the people by watching whose mouth moves. If a voice is matched to the wrong person, or to nobody because the speaker is off camera, say so here: only the clips that followed the voices are framed again.' }),
        r.picture ? el('img', { class: 'who-pic', src: `/api/jobs/${jobId}/speakers/picture`, alt: 'The people on screen, numbered from the left' }) : null,
        el('div', {}, rows), el('div', { class: 'row' }, save, msg)].filter(Boolean));
    } catch (_) { whoLoaded = false; whoCard.hidden = true; }
  }
  let trLoaded = false;
  async function loadTranscript() {
    if (trLoaded || job.status !== 'done' || job.source_removed) return;
    trLoaded = true;
    try {
      const r = await api(`/jobs/${jobId}/transcript`);
      trCard.hidden = false;
      const areas = new Map();
      const msg = el('div', { class: 'small', role: 'status' });
      const save = el('button', { class: 'btn primary', type: 'button', text: 'Save and re-render the clips', disabled: true });
      const dirty = () => { save.disabled = ![...areas].some(([s, a]) => a.value.trim() !== s.text.trim()); };
      const rows = r.sentences.map((s) => {
        const a = el('textarea', { class: 'tr-text deva', rows: '2', translate: 'no', maxlength: '600', spellcheck: 'false', 'aria-label': `Words at ${fmt(s.start)}` });
        a.value = s.text;
        a.addEventListener('input', dirty);
        areas.set(s, a);
        return el('div', { class: 'tr-row' },
          el('div', { class: 'tr-meta small muted' }, el('span', { class: 'num', text: fmt(s.start) }),
            s.original && el('span', { class: 'chip plain', text: 'AI corrected' }),
            s.clips.length ? el('span', { text: s.clips.join(', ') }) : el('span', { text: 'not in a clip' })),
          a,
          s.original && el('details', { class: 'small muted' }, el('summary', { text: 'What was first heard' }), el('div', { class: 'deva', translate: 'no', text: s.original })));
      });
      save.addEventListener('click', async () => {
        const edits = [...areas].filter(([s, a]) => a.value.trim() !== s.text.trim()).map(([s, a]) => ({ id: s.id, start: s.start, text: a.value }));
        save.disabled = true;
        msg.textContent = 'Saving…';
        try {
          const done = await api(`/jobs/${jobId}/transcript`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edits }) });
          msg.textContent = done.changed ? `Saved. ${done.clips.length} clip(s) are rendering again with the new words.` : 'Nothing changed.';
          trLoaded = false;
          setTimeout(() => { trBody.replaceChildren(); loadTranscript(); }, 1200);
        } catch (ex) { msg.textContent = ex.message; dirty(); }
      });
      trBody.className = '';
      trBody.replaceChildren(
        el('p', { class: 'small muted', text: 'The words the captions are made from. Fix a word and save: only the clips that use that sentence are rendered again, and the cut points stay where they are. You never have to do this.' }),
        el('div', { class: 'tr-list' }, rows), el('div', { class: 'row' }, save, msg));
    } catch (ex) { trBody.textContent = ex.message; trLoaded = false; }
  }
  let cutLoaded = false;
  const KIND = { filler: 'Hesitation sound', stutter: 'Stutter', false_start: 'False start', retake: 'Earlier take', restart: 'Earlier take', judged: 'Judged by the AI', hidden_filler: 'Noise with no word', suggested: 'Suggested (not cut)' };
  async function loadCuts() {
    if (cutLoaded || job.status !== 'done' || !job.params.clean) return;
    cutLoaded = true;
    try {
      const r = await api(`/jobs/${jobId}/cleanup`);
      cutCard.hidden = false;
      const boxes = [];
      const msg = el('div', { class: 'small', role: 'status' });
      const again = el('button', { class: 'btn primary', type: 'button', text: 'Cut again with my choices', disabled: true });
      const changed = () => { again.disabled = !boxes.some(([c, cb]) => cb.checked !== c.applied); };
      const rows = r.cuts.map((c) => {
        const cb = el('input', { type: 'checkbox', 'aria-label': `Cut ${fmt(c.start)} to ${fmt(c.end)}` });
        cb.checked = c.applied;
        cb.disabled = !r.can_review;
        cb.addEventListener('change', changed);
        boxes.push([c, cb]);
        return el('tr', {}, el('td', {}, cb), el('td', { class: 'num', text: `${fmt(c.start)}–${fmt(c.end)}` }), el('td', { text: KIND[c.kind] || c.kind }),
          el('td', {}, el('div', { class: 'deva', translate: 'no', text: c.text || c.reason }), c.kind === 'suggested' && c.reason ? el('div', { class: 'small muted', text: c.reason }) : null));
      });
      again.addEventListener('click', async () => {
        if (!confirm('Cut the recording again with these choices? Every clip is planned and rendered again from your original recording, so any edits you made to the clips or the words are lost.')) return;
        again.disabled = true;
        msg.textContent = 'Starting…';
        try {
          await api(`/jobs/${jobId}/cleanup/review`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ applied: boxes.filter(([, cb]) => cb.checked).map(([c]) => c.index) }) });
          location.reload();
        } catch (ex) { msg.textContent = ex.message; changed(); }
      });
      cutBody.className = '';
      const rd = r.reading || {};
      cutBody.replaceChildren(...[
        rd.intent ? el('div', {}, el('h3', { style: { margin: '0 0 6px', fontSize: '14px' }, text: 'How the AI read your recording' }),
          el('p', { class: 'small deva', translate: 'no', text: rd.intent }),
          rd.passages && rd.passages.length ? el('div', { class: 'chips' }, rd.passages.map((p) => el('span', { class: 'chip plain', translate: 'no', text: `${fmt(p.start)}–${fmt(p.end)} ${p.role}` }))) : null,
          rd.verify ? el('p', { class: 'small', style: { marginTop: '10px' }, text: rd.verify.reads_cleanly ? 'Its read-through of the result: it flows as one clean take.'
            : `Its read-through of the result found: ${rd.verify.problems.join('; ') || 'something to check'}.` }) : null) : null,
        r.applied ? el('p', { class: 'small', text: `${fmt(r.before_seconds)} became ${fmt(r.after_seconds)}. Times are in your original recording. Pauses were also shortened (${r.pace}).` })
          : el('p', { class: 'alert', role: 'alert', text: `These cuts were NOT applied: they would have removed ${Math.round((r.removed_share || 0) * 100)}% of your recording, which is more than the cleanup trusts itself with, so the video was used as it is. Check the list below; if it is right, tell us and we will let it through.` }),
        r.missed_speech.length ? el('p', { class: 'small', text: `Speech the recogniser could not write down was kept as it is, without captions: ${r.missed_speech.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join(', ')}.` }) : null,
        r.reviewed ? el('p', { class: 'small', text: 'This is the cut you chose.' }) : null,
        rows.length ? el('div', {}, el('p', { class: 'small muted', text: r.can_review ? 'Tick what should be cut. Untick a cut to keep those words, or tick a suggestion to cut it, then cut again.' : 'These cuts can no longer be changed (the original recording is gone).' }),
          el('div', { style: { overflowX: 'auto' } }, el('table', {}, el('thead', {}, el('tr', {}, ['Cut', 'Original time', 'What', 'Removed'].map((h) => el('th', { text: h })))), el('tbody', {}, rows))),
          r.can_review ? el('div', { class: 'row' }, again, msg) : null)
          : el('p', { class: 'small muted', text: 'No words were removed; only long pauses were shortened.' })].filter(Boolean));
    } catch (_) { cutLoaded = false; cutCard.hidden = true; }
  }
  const cards = new Map();

  function renderStages() {
    // a job that has stopped has no step that is still working, whatever an older record says
    const stopped = ['failed', 'cancelled'].includes(job.status);
    stages.replaceChildren(...job.stages.map((raw) => {
      const s = stopped && raw.state === 'running' ? { ...raw, state: job.status === 'failed' ? 'failed' : 'pending', detail: raw.detail || 'stopped' } : raw;
      return el('div', { class: `stage ${s.state}` },
        el('div', { class: 'k', text: STAGE_LABEL[s.name] }),
        el('div', { class: 'v', text: STATE_TEXT[s.state] }),
        s.detail && el('div', { class: 'small muted', text: s.detail }),
        s.seconds != null && s.state !== 'pending' && s.seconds >= 1 ? el('div', { class: 'small muted', text: `took ${s.seconds >= 90 ? `${Math.floor(s.seconds / 60)} min ${Math.round(s.seconds % 60)} s` : `${Math.round(s.seconds)} s`}` }) : null);
    }));
  }

  function renderTimeline() {
    const d = job.source.duration;
    if (!d || !job.clips.length) { timeline.replaceChildren(); return; }
    const span = (a, b) => ({ left: `${(a / d) * 100}%`, width: `${((b - a) / d) * 100}%` });
    const strip = el('div', { class: 'timeline', role: 'img', 'aria-label': 'Where the clips come from in the video' },
      job.left_out.map((o) => el('div', { class: 'out', style: span(o.start, o.end), title: o.reason })),
      job.clips.map((c, i) => el('div', { class: 'clip', style: span(c.start, c.end), text: `Clip ${i + 1}` })));
    timeline.replaceChildren(
      el('div', { class: 'row small', style: { justifyContent: 'space-between' } }, el('strong', { text: 'Where the clips come from' }),
        job.left_out.length ? el('span', { class: 'muted', text: 'One clip left out for sitting right next to another' }) : null),
      strip,
      el('div', { class: 'legend' }, el('span', { text: '0:00' }), el('span', {}, el('i'), 'chosen'),
        job.left_out.length ? el('span', {}, el('i', { class: 'out' }), 'left out (too close)') : null,
        el('span', { style: { marginLeft: 'auto' }, text: fmt(d) })));
  }

  const FRAMING_TEXT = { track: 'face-tracked crop', fit_blur: 'whole frame', cover: 'centre crop', split: 'two people stacked' };
  const busy = (c) => c.render === 'queued' || c.render === 'rendering';

  function scoreRing(score) {
    const ring = el('div', { class: 'ring', role: 'img', 'aria-label': `Clip score ${score} out of 100`, title: `Clip score ${score} / 100` }, el('span', { text: String(score) }));
    ring.style.setProperty('--p', `${score}%`);
    return ring;
  }

  function clipCard(c, i) {
    const url = `/api/jobs/${jobId}/clips/${c.id}`;
    const player = el('div', { class: 'player' });
    if (c.ready) {
      player.replaceChildren(el('video', { controls: true, playsinline: true, preload: 'metadata', src: `${url}/video?v=${c.rev}`, 'aria-label': `Clip ${i + 1}: ${c.title}` }));
    } else {
      player.textContent = job.status === 'running' ? 'Rendering…' : 'Not rendered';
      player.classList.toggle('wait', job.status === 'running');
    }
    const score = c.score == null ? null : Math.round(c.score * 100);
    const actions = el('div', { class: 'row' });
    if (c.ready) actions.append(el('a', { class: 'btn dark', href: `${url}/download`, text: 'Download MP4' }));
    if (c.ready && c.has_cover) actions.append(el('a', { class: 'btn', href: `${url}/cover?download=1`, text: 'Cover image' }));
    if (c.ready && job.status === 'done' && state.config.publishing) {
      actions.append(el('a', { class: 'btn', href: `#/jobs/${jobId}/clips/${c.id}/share`, text: 'Share' }));
      const box = el('input', { class: 'pick', type: 'checkbox', id: `pick-${c.id}`, checked: picked.has(c.id) });
      box.addEventListener('change', () => { if (box.checked) picked.add(c.id); else picked.delete(c.id); paintPick(); });
      actions.append(el('label', { class: 'check', for: `pick-${c.id}` }, box, el('span', { text: 'Choose for scheduling' })));
    }
    if (c.ready && job.status === 'done' && job.source_removed) actions.append(el('span', { class: 'small muted', text: 'Original video removed: no more edits' }));
    else if (c.ready && job.status === 'done') actions.append(el('a', { class: 'btn', href: `#/jobs/${jobId}/clips/${c.id}`, text: 'Edit' }));
    return el('article', { class: 'card clipcard', 'data-clip': c.id }, player,
      el('div', { class: 'clipbody' },
        el('div', { class: 'chips' },
          el('span', { class: 'chip plain', text: `${fmt(c.start)} – ${fmt(c.end)}` }),
          el('span', { class: 'chip plain', text: `${Math.round(c.end - c.start)} s` }),
          el('span', { class: 'chip plain', text: FRAMING_TEXT[c.framing] || c.framing }),
          c.edited && el('span', { class: 'chip', text: 'edited by you' })),
        el('div', { class: 'cliphead' }, el('h2', { class: 'deva', style: { fontSize: '18px', lineHeight: '1.4', margin: 0 }, translate: 'no', text: c.title }),
          score != null && scoreRing(score)),
        c.hook && el('div', { class: 'small muted' }, 'Hook: ', el('span', { class: 'deva', text: c.hook })),
        c.why && el('p', { class: 'small muted', style: { margin: 0 }, text: c.why }),
        c.notes && c.notes.map((n) => el('div', { class: 'small', style: { color: 'var(--warn)' }, text: n })),
        busy(c) && el('div', { class: 'badge running', role: 'status', text: c.render === 'queued' ? 'Re-render queued…' : 'Re-rendering…' }),
        c.render === 'failed' && el('div', { class: 'alert', role: 'alert', style: { margin: 0 } }, el('div', { text: `Re-render failed: ${c.render_error}` }),
          el('button', { class: 'btn', type: 'button', style: { marginTop: '8px' }, text: 'Try again', onclick: async () => {
            try { job = await api(`/jobs/${jobId}`); await api(`${'/jobs/' + jobId}/clips/${c.id}/render`, { method: 'POST' }); job = await api(`/jobs/${jobId}`); update(); schedule(); } catch (e) { alert(e.message); }
          } })),
        c.ai_decided.length > 0 && el('div', {}, el('div', { class: 'tiny muted', style: { marginBottom: '4px' }, text: 'AI decided' }),
          el('div', { class: 'chips' }, c.ai_decided.map((t) => el('span', { class: 'chip', text: t })))),
        actions));
  }

  function renderClips() {
    clipsSection.hidden = job.clips.length === 0;
    const ready = job.clips.filter((c) => c.ready).length;                       // once the job has finished: every reel in one file
    zipLink.hidden = job.status !== 'done' || ready < 1;
    pickAll.hidden = !(job.status === 'done' && state.config.publishing && ready > 1);
    for (const id of [...picked]) { const c = job.clips.find((x) => x.id === id); if (!c || !c.ready) picked.delete(id); }
    paintPick();
    zipLink.textContent = ready === 1 ? 'Download the reel' : `Download all ${ready} reels (.zip)`;
    if (ready === 1) zipLink.href = `/api/jobs/${jobId}/clips/${job.clips.find((c) => c.ready).id}/download`;
    else zipLink.href = `/api/jobs/${jobId}/clips.zip`;
    job.clips.forEach((c, i) => {
      // a card is rebuilt only when something it shows has changed, so a playing video is not interrupted
      const sig = JSON.stringify([c.ready, c.render, c.rev, c.title, c.hook, c.start, c.end, c.framing, c.edited, c.render_error, c.notes, job.status === 'done']);
      const entry = cards.get(c.id);
      if (entry && entry.sig === sig) return;
      const card = clipCard(c, i);
      if (entry) entry.card.replaceWith(card); else clipsGrid.append(card);
      cards.set(c.id, { card, sig });
    });
  }

  async function loadUsage() {
    if (usageLoaded || !job.clips.length) return;
    try {
      const u = await api(`/jobs/${jobId}/usage`);
      usageLoaded = true;
      const cost = (n) => (n == null ? '—' : `$${n.toFixed(4)}`);
      const dur = (sec) => (sec >= 60 ? `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} s` : `${Math.round(sec)} s`);
      usage.hidden = false;
      usageBody.className = '';
      usageBody.replaceChildren(
        el('p', { class: 'small muted', text: 'Estimated from list prices, not an invoice.' }),
        el('table', {}, el('thead', {}, el('tr', {}, ['Step', 'Model', 'Tokens in', 'Tokens out', 'Est. cost'].map((h, i) => el('th', { class: i > 1 ? 'num' : '', text: h })))),
          el('tbody', {}, u.calls.map((c) => el('tr', {}, el('td', { text: purposeLabel(c.purpose) }), el('td', { text: c.model }),
            el('td', { class: 'num', text: c.input_tokens.toLocaleString() }), el('td', { class: 'num', text: c.output_tokens.toLocaleString() }),
            el('td', { class: 'num', text: cost(c.est_cost_usd) }))),
            el('tr', {}, el('td', { text: 'Total' }), el('td'), el('td', { class: 'num', text: u.input_tokens.toLocaleString() }),
              el('td', { class: 'num', text: u.output_tokens.toLocaleString() }), el('td', { class: 'num', text: cost(u.est_cost_usd) })))),
        ...(u.gpu && u.gpu.tasks.length ? [
          el('h2', { style: { marginTop: '20px' }, text: 'GPU time' }),
          el('p', { class: 'small muted', text: u.gpu.rented ? 'GPU time is costed by the second at each worker’s hourly rate (the same way for a rented GPU and one at home). Time a machine waits between jobs is not charged to a job.' : 'No hourly rate is set for this worker, so no cost is counted.' }),
          el('table', {}, el('thead', {}, el('tr', {}, ['Step', 'Worker', 'Time', '₹ per hour', 'Est. cost'].map((h, i) => el('th', { class: i > 1 ? 'num' : '', text: h })))),
            el('tbody', {}, u.gpu.tasks.map((t) => el('tr', {}, el('td', { text: t.ok ? t.step : `${t.step} (failed)` }), el('td', { translate: 'no', text: t.worker }),
              el('td', { class: 'num', text: dur(t.seconds) }), el('td', { class: 'num', text: t.rate_per_hour ? t.rate_per_hour.toFixed(2) : 'no rate' }), el('td', { class: 'num', text: t.rate_per_hour ? `₹${t.est_cost.toFixed(2)}` : '—' }))),
              el('tr', {}, el('td', { text: 'Total' }), el('td'), el('td', { class: 'num', text: dur(u.gpu.seconds) }), el('td'), el('td', { class: 'num', text: u.gpu.rented ? `₹${u.gpu.est_cost.toFixed(2)}` : '—' }))))] : []),
        ...(u.economics ? [el('h2', { style: { marginTop: '20px' }, text: 'Money (operator only)' }),
          el('p', { class: u.economics.below_target ? 'alert' : 'small', text: `Charged ${u.economics.minutes} min = ₹${u.economics.revenue}, cost ₹${u.economics.cost} (AI ₹${u.economics.cost_ai}, GPU ₹${u.economics.cost_gpu}): markup ${u.economics.markup_percent == null ? 'n/a' : u.economics.markup_percent + '%'} against a target of ${u.economics.target_markup_percent}%.` })] : []),
        el('h2', { style: { marginTop: '20px' }, text: 'Assets and AI involvement' }),
        el('div', { class: 'chips' }, u.assets.map((a) => el('span', { class: 'chip plain', text: `${a.id}: AI ${a.ai}` }))),
        el('p', { class: 'small', style: { marginTop: '12px' } },
          el('strong', { text: 'Platform AI disclosure: ' }), u.disclosure_recommended ? 'recommended (AI-generated media is included).' : 'not recommended. The footage is yours and unaltered; the AI chose cuts and wrote text.'));
    } catch (_) { /* the plan is not on disk yet: try again on the next poll */ }
  }

  function update() {
    title.textContent = job.name;
    const len = job.source.duration ? `${fmt(job.source.duration)} · ` : '';
    meta.textContent = `${len}started ${when(job.created_at)}${job.demo ? ' · demo mode' : ''}${job.expires_at ? ` · kept until ${when(job.expires_at)}` : ''}`;
    badge.textContent = statusText(job);
    badge.className = `badge ${STATUS_CLASS[job.status]}`;
    cancelBtn.hidden = !['queued', 'running'].includes(job.status);
    deleteBtn.hidden = ['queued', 'running'].includes(job.status);
    retryBtn.hidden = !['failed', 'cancelled'].includes(job.status);
    syncResume();
    errBox.hidden = !job.error;
    errBox.textContent = job.error || '';
    renderStages();
    if (job.status === 'done' && !logClosed) { logClosed = true; logCard.open = false; }      // the result matters now, not the log
    const nearBottom = logPre.scrollHeight - logPre.scrollTop - logPre.clientHeight < 40;
    logPre.textContent = job.log.length ? job.log.join('\n') : 'Waiting to start…';
    if (nearBottom) logPre.scrollTop = logPre.scrollHeight;
    renderTimeline();
    renderClips();
    loadUsage();
    loadCuts();
    loadWho();
    loadTranscript();
  }

  const needsPolling = () => ['queued', 'running'].includes(job.status) || job.clips.some(busy)
    || (job.status === 'done' && !usageLoaded && job.clips.length);
  async function poll() {
    if (dead) return;
    if (needsPolling()) {
      try { job = await api(`/jobs/${jobId}`); update(); }
      catch (e) { if (e instanceof SignInNeeded) { route(); return; } }
      if (!dead) timer = setTimeout(poll, pollDelay());
    }
  }
  // a hidden tab asks rarely and a queued job changes slowly: this page used to ask every 1.5 s for hours
  const pollDelay = () => (document.hidden ? 10000 : job.status === 'queued' ? 4000 : 1500);
  const onVisible = () => { if (!document.hidden && !dead) { clearTimeout(timer); poll(); } };
  document.addEventListener('visibilitychange', onVisible);
  function schedule() { clearTimeout(timer); if (!dead) timer = setTimeout(poll, pollDelay()); }

  app.replaceChildren(
    el('div', { class: 'stack' },
      el('div', { class: 'row' }, el('div', { class: 'grow' }, title, meta), badge, cancelBtn, resumeSel, retryBtn, deleteBtn),
      errBox,
      el('section', { class: 'card' }, stages),
      clipsSection,
      logCard,
      cutCard, whoCard, trCard, usage));
  update();
  timer = setTimeout(poll, 1500);
  return { cleanup() { dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); } };
}

async function jobsView() {
  const jobs = await api('/jobs');
  const body = jobs.length
    ? el('div', { class: 'card tablewrap', style: { padding: '8px 24px' } }, el('table', {},
      el('thead', {}, el('tr', {}, ['Video', 'Status', 'Started', 'Clips'].map((h) => el('th', { text: h })))),
      el('tbody', {}, jobs.map((j) => el('tr', { class: 'jobrow' },
        el('td', {}, icon('film', 18), el('a', { href: `#/jobs/${j.id}`, translate: 'no', text: j.name })),
        el('td', {}, el('span', { class: `badge ${STATUS_CLASS[j.status]}`, text: statusText(j) })),
        el('td', { text: when(j.created_at) }),
        el('td', { text: j.clips.length ? `${j.clips.filter((c) => c.ready).length} of ${j.clips.length}` : '—' }))))))
    : el('div', { class: 'card empty' }, el('div', { class: 'ico' }, icon('film', 26)), 'No jobs yet. ', el('a', { href: '#/new', text: 'Start one' }), '.');
  app.replaceChildren(pageHead('Jobs', 'Everything you have made. Open a job to follow it, edit its clips, download or share them.', el('a', { class: 'btn primary', href: '#/new', text: 'New job' })), body);
}

// ---- clip editor ----------------------------------------------------------------------------------

async function clipEditorView(jobId, clipId) {
  let view = await api(`/jobs/${jobId}/clips/${clipId}`);
  let seatInfo = null;
  try { seatInfo = await api(`/jobs/${jobId}/speakers`); } catch (_) { seatInfo = null; }        // only a video with several people has seats
  if (!seatInfo || !seatInfo.available || !Array.isArray(seatInfo.seats)) seatInfo = null;           // one person: the answer is {available: false} with no seats
  let timer = null, dead = false, pick = 'start', shownRev = null;
  const base = `/jobs/${jobId}/clips/${clipId}`;
  const f = {};

  const player = el('div', { class: 'player', style: { width: '270px' } });
  const status = el('div', { class: 'small', role: 'status', 'aria-live': 'polite' });
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const field = (label, control, hint) => el('div', {}, el('label', { class: 'field', for: control.id, text: label }), control,
    hint && el('div', { class: 'hint', text: hint }));
  const textIn = (id, value, max, deva = true) => (f[id] = el('input', { id, type: 'text', maxlength: String(max), autocomplete: 'off', class: deva ? 'deva' : null, value }));
  const choose = (id, options, value) => {
    const sel = (f[id] = el('select', { id }, options.map(([v, label]) => el('option', { value: v, text: label }))));
    sel.value = value;
    return sel;
  };

  textIn('title', view.title, 120);
  textIn('hook', view.hook, 120);
  textIn('speaker_name', view.speaker_name, 60);
  textIn('speaker_title', view.speaker_title, 60);
  textIn('stat', view.stat, 40, false);

  const num = (id, value) => (f[id] = el('input', { id, type: 'number', min: '0', max: String(Math.ceil(view.source_duration)), step: '0.1', value: String(value) }));
  num('source_in', view.source_in); num('source_out', view.source_out);
  const length = el('span', { class: 'small muted' });
  const wordBox = el('div', { class: 'words', role: 'group', 'aria-label': 'Transcript of the recording' });
  const wordNote = el('div', { class: 'small muted', role: 'status', text: 'Loading the whole script…' });
  let words = view.words.map((w) => ({ w: w.w, s: w.s, e: w.e }));           // the words around the clip at first, the whole script once it has loaded
  let wordEls = [];
  const drawWords = () => {
    wordEls = words.map((w) => el('button', {
      type: 'button', class: 'word deva', translate: 'no', title: `${fmt(w.s)}`, text: w.w,
      onclick: () => { f[pick === 'start' ? 'source_in' : 'source_out'].value = (pick === 'start' ? w.s : w.e).toFixed(2); trimChanged(); },
    }));
    wordBox.replaceChildren(...wordEls);
  };
  drawWords();
  const pickBtn = (which, label) => el('button', { type: 'button', class: 'btn', 'data-pick': which, text: label, 'aria-pressed': which === pick ? 'true' : 'false',
    onclick: () => { pick = which; for (const b of pickRow.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.pick === pick)); } });
  const pickRow = el('div', { class: 'row' }, pickBtn('start', 'Click a word to set the start'), pickBtn('end', 'Click a word to set the end'));
  function trimChanged() {
    const a = parseFloat(f.source_in.value), b = parseFloat(f.source_out.value);
    length.textContent = Number.isFinite(a) && Number.isFinite(b) ? `${(b - a).toFixed(1)} s` : '';
    wordEls.forEach((el_, i) => { const w = words[i]; el_.classList.toggle('in', w.s >= a - 0.01 && w.e <= b + 0.01); });
  }
  f.source_in.addEventListener('input', trimChanged); f.source_out.addEventListener('input', trimChanged);

  const cap = view.captions;
  f.cap_enabled = el('input', { id: 'cap_enabled', type: 'checkbox' }); f.cap_enabled.checked = cap.enabled;
  choose('cap_words', [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), `${n} word${n > 1 ? 's' : ''} at a time`]), String(cap.max_words));
  choose('cap_font', view.fonts.map((x) => [x, x]), cap.font_family);
  choose('tx', [['none', 'None'], ['flash', 'Flash'], ['blur', 'Blur'], ['dip', 'Dip to black'], ['whip', 'Whip']], view.transition.style);
  choose('cap_anim', [['pop', 'Pop (words bounce in)'], ['karaoke', 'Highlight the word being said'], ['fade', 'Fade (calm)'], ['slide', 'Slide up']], cap.animation || 'pop');
  f.cap_color = el('input', { id: 'cap_color', type: 'color', value: cap.color });
  f.cap_hl = el('input', { id: 'cap_hl', type: 'color', value: cap.highlight_color });
  const capPos = el('output', { text: String(cap.top_px) });
  f.cap_top = el('input', { id: 'cap_top', type: 'range', min: '0', max: '1800', step: '10', value: String(cap.top_px) });
  f.cap_top.addEventListener('input', () => { capPos.textContent = f.cap_top.value; });

  choose('framing', [['', `Keep (${{ track: 'face-tracked crop', fit_blur: 'whole frame', cover: 'centre crop', split: 'two people stacked' }[view.framing]})`],
    ['auto', 'Follow the faces (plan it again)'], ['cover', 'Centre crop'], ['fit_blur', 'Whole frame over a blurred copy']], '');
  choose('multi', [['switch', 'Cut to whoever is talking'], ['split', 'Stack two people'], ['off', 'One person on screen']], 'switch');
  const multiField = field('When several people are on screen', f.multi);
  choose('follow', [['', 'Leave as it is'], ['-1', 'Follow whoever is speaking'], ...(seatInfo ? seatInfo.seats.map((s) => [String(s.n - 1), `Stay on person ${s.n} (from the left)`]) : [])], '');
  const followField = field('Which person', f.follow, 'The picture stays on one person for the whole clip, or follows the voices.');
  followField.hidden = !seatInfo;
  const syncMulti = () => { multiField.hidden = f.framing.value !== 'auto'; };
  f.framing.addEventListener('change', syncMulti); syncMulti();
  f.punch = el('input', { id: 'punch', type: 'checkbox' }); f.punch.checked = view.punch_ins;
  f.cover = el('input', { id: 'cover_on', type: 'checkbox' }); f.cover.checked = view.cover.on;
  textIn('cover_text', view.cover.text, 80);
  f.logo = el('input', { id: 'logo_on', type: 'checkbox', disabled: !view.logo.available }); f.logo.checked = view.logo.on;
  f.banner = el('input', { id: 'banner_on', type: 'checkbox', disabled: !view.banner.available }); f.banner.checked = view.banner.on;
  f.outro = el('input', { id: 'outro_on', type: 'checkbox', disabled: !view.outro.available }); f.outro.checked = view.outro.on;
  f.sfx = el('input', { id: 'sfx_on', type: 'checkbox' }); f.sfx.checked = view.sfx.on;
  f.music = el('input', { id: 'music_on', type: 'checkbox', disabled: !view.music.available }); f.music.checked = view.music.on;

  function body() {
    const out = {};
    const text = (key, id = key) => { if (f[id].value !== view[key]) out[key] = f[id].value; };
    text('title'); text('hook'); text('speaker_name'); text('speaker_title'); text('stat');
    const a = parseFloat(f.source_in.value), b = parseFloat(f.source_out.value);
    if (Math.abs(a - view.source_in) > 0.001) out.source_in = a;
    if (Math.abs(b - view.source_out) > 0.001) out.source_out = b;
    const c = {};
    if (f.cap_enabled.checked !== cap.enabled) c.enabled = f.cap_enabled.checked;
    if (Number(f.cap_words.value) !== cap.max_words) c.max_words = Number(f.cap_words.value);
    if (f.cap_font.value !== cap.font_family) c.font_family = f.cap_font.value;
    if (f.cap_anim.value !== (cap.animation || 'pop')) c.animation = f.cap_anim.value;
    if (f.cap_color.value.toLowerCase() !== cap.color.toLowerCase()) c.color = f.cap_color.value.toUpperCase();
    if (f.cap_hl.value.toLowerCase() !== cap.highlight_color.toLowerCase()) c.highlight_color = f.cap_hl.value.toUpperCase();
    if (Number(f.cap_top.value) !== cap.top_px) c.top_px = Number(f.cap_top.value);
    if (Object.keys(c).length) out.captions = c;
    if (f.punch.checked !== view.punch_ins) out.punch_ins = f.punch.checked;
    if (f.cover.checked !== view.cover.on) out.cover = f.cover.checked;
    if (f.cover.checked && f.cover_text.value.trim() !== view.cover.text) out.cover_text = f.cover_text.value;
    if (f.logo.checked !== view.logo.on) out.logo = f.logo.checked;
    if (f.banner.checked !== view.banner.on) out.banner = f.banner.checked;
    if (f.outro.checked !== view.outro.on) out.outro = f.outro.checked;
    if (f.sfx.checked !== view.sfx.on) out.sfx = f.sfx.checked;
    if (f.music.checked !== view.music.on) out.music = f.music.checked;
    if (f.tx.value !== view.transition.style) out.transition = f.tx.value;
    const drop = [...app.querySelectorAll('[data-drop]')].filter((x) => x.checked).map((x) => x.dataset.drop);
    if (drop.length) out.drop_pictures = drop;
    if (f.framing.value) { out.framing = f.framing.value; if (f.framing.value === 'auto') out.multi = f.multi.value; }
    if (f.follow.value !== '') out.follow = parseInt(f.follow.value, 10);
    return out;
  }

  function showPlayer(r) {
    if (shownRev === r.rev && player.firstChild) return;
    shownRev = r.rev;
    player.replaceChildren(el('video', { controls: true, playsinline: true, preload: 'metadata', src: `/api/jobs/${jobId}/clips/${clipId}/video?v=${r.rev}`, 'aria-label': 'Preview of this clip' }));
  }
  function showStatus(r) {
    if (r.render === 'queued' || r.render === 'rendering') status.textContent = 'Re-rendering with your changes… the video above updates when it is ready.';
    else if (r.render === 'failed') status.textContent = `The re-render failed: ${r.render_error} Press Save again to retry.`;
    else status.textContent = '';
    saveBtn.disabled = r.render === 'queued' || r.render === 'rendering';
    resetBtn.hidden = !view.edited;
  }
  const refresh = async () => {
    view = await api(base);
    showPlayer(view.render); showStatus(view.render);
    return view.render;
  };
  async function poll() {
    if (dead) return;
    try {
      const r = await refresh();
      if (r.render === 'queued' || r.render === 'rendering') { timer = setTimeout(poll, 1500); }
    } catch (e) { if (e instanceof SignInNeeded) { route(); return; } if (!dead) timer = setTimeout(poll, 3000); }
  }

  const saveBtn = el('button', { class: 'btn primary', type: 'button', text: 'Save and re-render', onclick: async () => {
    err.hidden = true;
    const b = body();
    if (!Object.keys(b).length) { status.textContent = 'Nothing has changed.'; return; }
    saveBtn.disabled = true;
    try {
      const r = await api(base, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
      status.textContent = r.changed ? 'Saved. Re-rendering…' : 'Nothing has changed.';
      await refresh();
      f.framing.value = ''; syncMulti();
      view.render.render === 'ready' || (clearTimeout(timer), (timer = setTimeout(poll, 1500)));
    } catch (e) { if (e instanceof SignInNeeded) { route(); return; } err.textContent = e.message; err.hidden = false; saveBtn.disabled = false; }
  } });
  const resetBtn = el('button', { class: 'btn', type: 'button', text: 'Reset to the AI plan', hidden: true, onclick: async () => {
    if (!confirm('Throw away your edits to this clip and go back to the AI plan?')) return;
    try { await api(`${base}/reset`, { method: 'POST' }); await route(); } catch (e) { err.textContent = e.message; err.hidden = false; }
  } });

  const group = (title, ...kids) => el('fieldset', { class: 'card group' }, el('legend', { text: title }), ...kids);
  app.replaceChildren(el('div', { class: 'stack' },
    pageHead('Edit clip', view.title, el('a', { class: 'btn', href: `#/jobs/${jobId}`, text: 'Back to the job' })),
    el('div', { class: 'cols' },
      el('div', { class: 'stack edcol sticky', style: { gap: '12px' } }, player, status),
      el('div', { class: 'stack grow', style: { flex: '999 1 420px' } },
        group('Words on screen', field('Title', f.title, 'The title you post with. It is not drawn on the video; the hook line and the cover words are. A cover nobody worded follows the hook line, or the title when there is no hook.'), field('Hook line (first seconds)', f.hook, 'Leave empty to remove it.'),
          el('div', { class: 'grid2', style: { marginTop: 0 } }, field('Speaker name', f.speaker_name), field('Role', f.speaker_title)),
          field('Stat pill', f.stat, 'A short figure like "10x". Leave empty to remove it.')),
        group('Cut points', el('div', { class: 'grid2', style: { marginTop: 0 } }, field('Start (seconds)', f.source_in), field('End (seconds)', f.source_out)),
          length, pickRow, wordBox, wordNote),
        group('Captions', el('label', { class: 'check', for: 'cap_enabled' }, f.cap_enabled, el('span', { text: 'Show captions' })),
          el('div', { class: 'grid2', style: { marginTop: '12px' } }, field('Words per line', f.cap_words), field('Font', f.cap_font), field('Motion', f.cap_anim),
            field('Text colour', f.cap_color), field('Highlight colour', f.cap_hl)),
          el('div', { style: { marginTop: '12px' } }, el('label', { class: 'field', for: 'cap_top' }, 'Height on screen ', capPos, ' px from the top'), f.cap_top)),
        view.pictures.length > 0 && group('Pictures over the video',
          ...view.pictures.map((p) => el('label', { class: 'check', for: `drop-${p.id}` },
            el('input', { type: 'checkbox', id: `drop-${p.id}`, 'data-drop': p.id }),
            el('span', {}, el('strong', { translate: 'no', text: p.caption || 'Picture' }), ` at ${fmt(p.t || 0)}`, el('br'),
              el('span', { class: 'muted', text: `${p.ai === 'generated' ? 'AI-generated' : 'Page screenshot'} · tick to remove it` }))))),
        group('Cover and branding',
          el('label', { class: 'check', for: 'cover_on' }, f.cover, el('span', {}, el('strong', { text: 'Cover title on the first frames' }), el('br'),
            el('span', { class: 'muted', text: 'Shown for the first fraction of a second, so the poster frame carries the title.' }))),
          field('Cover words', f.cover_text, 'Leave empty to use the hook line.'),
          el('label', { class: view.logo.available ? 'check' : 'check muted', for: 'logo_on' }, f.logo, el('span', { text: view.logo.available ? 'Logo in a corner' : 'Logo (this job has none)' })),
          el('label', { class: view.banner.available ? 'check' : 'check muted', for: 'banner_on' }, f.banner, el('span', { text: view.banner.available ? 'Watch-full-video banner' : 'Banner (this job has none)' })),
          el('label', { class: view.outro.available ? 'check' : 'check muted', for: 'outro_on' }, f.outro, el('span', { text: view.outro.available ? 'Ending video' : 'Ending video (this job has none)' }))),
        group('Cuts', field('Effect on every cut', f.tx, view.transition.cuts
          ? `This clip has ${view.transition.cuts} hard cut${view.transition.cuts > 1 ? 's' : ''} (a joined stretch, a speaker change or a slide).`
          : 'This clip has no hard cuts, so nothing would show.')),
        group('Sound', el('label', { class: view.music.available ? 'check' : 'check muted', for: 'music_on' }, f.music, el('span', { text: view.music.available ? 'Background music (ducks under the speech)' : 'Background music (this job has none)' })),
          el('label', { class: 'check', for: 'sfx_on' }, f.sfx, el('span', {}, el('strong', { text: 'Quiet sound cues' }), el('br'),
          el('span', { class: 'muted', text: 'A soft pop, whoosh or tick under the speech where a title, card, picture or push-in appears. Never on every word.' })))),
        group('Framing', field('Picture', f.framing), multiField, followField,
          el('label', { class: 'check', for: 'punch' }, f.punch, el('span', {}, el('strong', { text: 'Slow push-ins' }), el('br'),
            el('span', { class: 'muted', text: 'The picture eases in as a new sentence begins, then snaps back.' })))),
        err,
        el('div', { class: 'row' }, saveBtn, resetBtn)))));
  trimChanged();
  api(`${base}/script`).then((r) => {                                       // the whole recording, so a start or an end can be picked anywhere
    if (dead) return;
    words = r.words.map(([w, st, en]) => ({ w, s: st, e: en }));
    drawWords();
    trimChanged();
    wordNote.textContent = `The whole script (${words.length.toLocaleString()} words)${r.truncated ? ', the first part only: type the time for the rest' : ''}. Pick Start or End above, then click a word.`;
    const first = wordEls.find((x) => x.classList.contains('in'));
    if (first) wordBox.scrollTop = Math.max(0, first.getBoundingClientRect().top - wordBox.getBoundingClientRect().top + wordBox.scrollTop - 40);
  }).catch(() => { wordNote.textContent = 'Only the words around the clip could be loaded: type a time to go further.'; });
  showPlayer(view.render); showStatus(view.render);
  if (view.render.render === 'queued' || view.render.render === 'rendering') timer = setTimeout(poll, 1500);
  return { cleanup() { dead = true; clearTimeout(timer); } };
}

// ---- brand kit -------------------------------------------------------------------------------------

async function brandView(bid) {
  let brand;
  try { brand = await api(bid ? `/brand?brand=${bid}` : '/brand'); } catch (e) { if (e instanceof SignInNeeded) throw e; location.hash = '#/brand'; return; }
  bid = brand.id;
  const q = `?brand=${bid}`;
  const s = brand.settings;
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const note = el('div', { class: 'small', role: 'status', 'aria-live': 'polite' });
  const fail = (e) => { if (e instanceof SignInNeeded) { route(); return; } err.textContent = e.message; err.hidden = false; };
  const stamp = () => `?v=${Date.now()}`;

  async function send(path, input, what) {
    err.hidden = true;
    if (!input.files[0]) return fail(new Error(`Choose ${what} first.`));
    const fd = new FormData();
    fd.append('file', input.files[0]);
    note.textContent = 'Uploading…';
    try { if (!(await save(true))) return; await api(path + q, { method: 'POST', body: fd }); await route(); } catch (e) { note.textContent = ''; fail(e); }
  }
  async function remove(what) {
    if (!confirm('Remove it? Clips already made keep their copy.')) return;
    try { if (!(await save(true))) return; await api(`/brand/${what}${q}`, { method: 'DELETE' }); await route(); } catch (e) { fail(e); }
  }

  const switcher = el('section', { class: 'card stack' },
    el('div', { class: 'row' },
      el('div', {}, el('label', { class: 'field', for: 'brand_pick', text: 'Brand' }),
        (() => { const sel = el('select', { id: 'brand_pick' }, brand.brands.map((b) => el('option', { value: b.id, text: b.name + (b.default ? ' (default)' : '') }))); sel.value = bid; sel.onchange = () => { location.hash = `#/brand/${sel.value}`; }; return sel; })()),
      el('button', { class: 'btn', type: 'button', text: 'New brand', onclick: async () => {
        const name = prompt('Name of the new brand (up to 40 characters)'); if (!name) return;
        try { const b = await api('/brands', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); location.hash = `#/brand/${b.id}`; } catch (e) { fail(e); }
      } }),
      el('button', { class: 'btn', type: 'button', text: 'Rename', onclick: async () => {
        const name = prompt('New name', brand.name); if (!name) return;
        try { await api(`/brands/${bid}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); await route(); } catch (e) { fail(e); }
      } }),
      !brand.is_default && el('button', { class: 'btn', type: 'button', text: 'Make default', onclick: async () => {
        try { await api(`/brands/${bid}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ default: true }) }); await route(); } catch (e) { fail(e); }
      } }),
      brand.brands.length > 1 && el('button', { class: 'btn', type: 'button', text: 'Delete brand', onclick: async () => {
        if (!confirm('Delete this brand and its files? Clips already made keep their copy.')) return;
        try { await api(`/brands/${bid}`, { method: 'DELETE' }); location.hash = '#/brand'; await route(); } catch (e) { fail(e); }
      } })));

  const logoIn = el('input', { type: 'file', id: 'logo_file', accept: 'image/png,image/jpeg,image/webp' });
  const overlayIn = el('input', { type: 'file', id: 'overlay_file', accept: 'image/png' });
  overlayIn.addEventListener('change', () => { if (overlayIn.files[0]) send('/brand/overlay', overlayIn, 'an overlay'); });
  const outroIn = el('input', { type: 'file', id: 'outro_file', accept: 'video/*' });
  const musicIn = el('input', { type: 'file', id: 'music_file', accept: 'audio/*' });
  logoIn.addEventListener('change', () => { if (logoIn.files[0]) send('/brand/logo', logoIn, 'a logo'); });
  outroIn.addEventListener('change', () => { if (outroIn.files[0]) send('/brand/outro', outroIn, 'a video'); });
  const logoBox = el('section', { class: 'card stack' }, el('h2', { text: 'Logo' }),
    brand.logo ? el('img', { src: `/api/brand/logo/file${q}&v=${Date.now()}`, alt: 'Your logo', class: 'logo-preview' })
      : el('p', { class: 'small muted', text: 'No logo yet.' }),
    el('div', {}, el('label', { class: 'field', for: 'logo_file' }, 'PNG, JPEG or WebP · up to 3 MB', tip('A transparent PNG looks best. SVG is not accepted.', 'the logo file')), logoIn),
    el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'button', text: brand.logo ? 'Replace logo' : 'Upload logo', onclick: () => send('/brand/logo', logoIn, 'a logo') }),
      brand.logo && el('button', { class: 'btn', type: 'button', text: 'Remove', onclick: () => remove('logo') })));
  const overlayBox = el('section', { class: 'card stack' }, el('h2', { text: 'Overlay' }),
    brand.overlay ? el('img', { src: `/api/brand/overlay/file${q}&v=${Date.now()}`, alt: 'Your overlay', class: 'logo-preview overlay-preview' })
      : el('p', { class: 'small muted', text: 'No overlay yet.' }),
    brand.overlay && brand.overlay_info && !brand.overlay_info.transparent && el('p', { class: 'small muted', text: 'This picture has no transparent area, so it is placed as a graphic rather than laid over the whole frame.' }),
    el('div', {}, el('label', { class: 'field', for: 'overlay_file' }, 'PNG with a transparent background · up to 8 MB', tip('A frame, a lower-third or a sticker laid over the video. Drawn above the picture and below the captions and logo. 1080×1920 works best for a frame.', 'the overlay file')), overlayIn),
    el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'button', text: brand.overlay ? 'Replace overlay' : 'Upload overlay', onclick: () => send('/brand/overlay', overlayIn, 'an overlay') }),
      brand.overlay && el('button', { class: 'btn', type: 'button', text: 'Remove', onclick: () => remove('overlay') })));
  const trackSel = el('select', { id: 'music_track' }, [['', brand.uploaded_music ? 'Your upload' : 'None'], ...brand.tracks.map((t) => [t.id, `${t.title} (${t.mood})`])]
    .map(([v, t]) => el('option', { value: v, text: t })));
  trackSel.value = brand.settings.music_track || '';
  trackSel.addEventListener('change', () => {                                       // saved with everything else; here only the sample you hear changes
    const a = document.getElementById('music_sample');
    if (a) { a.src = trackSel.value ? `/api/brand/tracks/${trackSel.value}/file` : (brand.music ? `/api/brand/music/file${q}&v=${Date.now()}` : ''); }
    note.textContent = 'Not saved yet.';
  });
  const previewSrc = brand.settings.music_track ? `/api/brand/tracks/${brand.settings.music_track}/file` : (brand.music ? `/api/brand/music/file${q}&v=${Date.now()}` : '');
  const musicBox = el('section', { class: 'card stack' }, el('h2', { text: 'Background music' }),
    el('div', {}, el('label', { class: 'field', for: 'music_track', text: 'Track' }), trackSel,
      el('div', { class: 'hint', text: 'The built-in tracks are instrumental and made for this app. Or add your own below.' })),
    previewSrc ? el('audio', { id: 'music_sample', src: previewSrc, controls: true, preload: 'none', style: { width: '100%' }, 'aria-label': 'Preview of the chosen track' }) : el('p', { class: 'small muted', text: 'No music chosen.' }),
    el('div', {}, el('label', { class: 'field', for: 'music_file' }, 'Your own track · MP3, M4A or WAV, up to 30 MB', tip('5 seconds to 15 minutes. Only upload music you have the right to use in your videos: platforms can mute or claim music they recognise. It plays under the voice and is lowered further while someone talks.', 'your own music track')), musicIn),
    el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'button', text: brand.uploaded_music ? 'Replace my upload' : 'Upload music', onclick: async () => {
      if (musicIn.files[0]) { try { await api('/brand' + q, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ music_track: '' }) }); } catch (_) { /* the upload reports its own problem */ } }
      send('/brand/music', musicIn, 'a music file');
    } }),
      brand.uploaded_music && el('button', { class: 'btn', type: 'button', text: 'Remove my upload', onclick: () => remove('music') })));
  const outroBox = el('section', { class: 'card stack' }, el('h2', { text: 'Ending video' }),
    brand.outro ? el('video', { src: `/api/brand/outro/file${q}&v=${Date.now()}`, controls: true, playsinline: true, preload: 'metadata', style: { width: '180px' }, 'aria-label': 'Your ending video' })
      : el('p', { class: 'small muted', text: 'No ending video yet.' }),
    el('div', {}, el('label', { class: 'field', for: 'outro_file' }, 'A short branding clip · up to 90 MB', tip('0.5 to 20 seconds. It is converted to a vertical 1080×1920 video.', 'the ending video file')), outroIn),
    el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'button', text: brand.outro ? 'Replace ending video' : 'Upload ending video', onclick: () => send('/brand/outro', outroIn, 'a video') }),
      brand.outro && el('button', { class: 'btn', type: 'button', text: 'Remove', onclick: () => remove('outro') })));

  const f = {};
  const opt = (id, label, options, value) => {
    const sel = (f[id] = el('select', { id }, options.map(([v, t]) => el('option', { value: v, text: t })))); sel.value = value;
    return el('div', {}, el('label', { class: 'field', for: id, text: label }), sel);
  };
  const num = (id, label, min, max, step, value) => {
    f[id] = el('input', { id, type: 'number', min: String(min), max: String(max), step: String(step), value: String(value) });
    return el('div', {}, el('label', { class: 'field', for: id, text: label }), f[id]);
  };
  const color = (id, label, value) => { f[id] = el('input', { id, type: 'color', value }); return el('div', {}, el('label', { class: 'field', for: id, text: label }), f[id]); };
  const tick = (id, label, value) => { f[id] = el('input', { id, type: 'checkbox' }); f[id].checked = value; return el('label', { class: 'check', for: id }, f[id], el('span', { text: label })); };

  const group = (title, hint, ...kids) => el('details', { class: 'card', open: true }, el('summary', { text: title }), el('div', { class: 'stack', style: { marginTop: '16px' } }, hint ? el('p', { class: 'small muted', text: hint }) : null, ...kids));
  const text = (id, label, value, max, placeholder = '') => { f[id] = el('input', { id, maxlength: String(max), value: value || '', placeholder, autocomplete: 'off' }); return el('div', {}, el('label', { class: 'field', for: id, text: label }), f[id]); };
  const optional = (id, label, min, max, step, value, placeholder) => {                // empty = the app's own default (no magic 0)
    f[id] = el('input', { id, type: 'number', min: String(min), max: String(max), step: String(step), value: value ? String(value) : '', placeholder, inputmode: 'numeric' });
    return el('div', {}, el('label', { class: 'field', for: id, text: label }), f[id]);
  };
  const overlayPlacement = group('Overlay', 'How your PNG overlay sits on every clip. “Whole frame” stretches a PNG with transparency over the full picture; “A graphic” puts it at one spot.',
    el('div', { class: 'grid2', style: { marginTop: 0 } },
      opt('overlay_fit', 'Use as', [['frame', 'Whole frame'], ['placed', 'A graphic at one spot']], s.overlay_fit),
      opt('overlay_position', 'Spot (for a graphic)', [['tl', 'Top left'], ['tc', 'Top middle'], ['tr', 'Top right'], ['cl', 'Middle left'], ['cc', 'Centre'], ['cr', 'Middle right'], ['bl', 'Bottom left'], ['bc', 'Bottom middle'], ['br', 'Bottom right']], s.overlay_position),
      num('overlay_size_pct', 'Width (% of the screen)', 5, 100, 1, s.overlay_size_pct),
      num('overlay_opacity', 'Opacity (%)', 10, 100, 5, Math.round(s.overlay_opacity * 100)),
      num('overlay_margin_px', 'Margin from the edge (px)', 0, 300, 10, s.overlay_margin_px),
      opt('overlay_show', 'Shown', [['always', 'The whole clip'], ['first', 'At the start'], ['last', 'At the end']], s.overlay_show),
      num('overlay_seconds', 'Seconds (start or end)', 0.5, 60, 0.5, s.overlay_seconds)));
  const coverBg = color('cover_bg_color', 'Cover solid colour', s.cover_bg_color);
  const logoPlacement = group('Logo placement', 'Where the logo sits on every clip. When a face or the captions would be covered, a clip moves it down the side, or keeps its size and makes it more transparent; the preview shows the same.',
    el('div', { class: 'grid2', style: { marginTop: 0 } },
      opt('logo_position', 'Corner', [['tr', 'Top right'], ['tl', 'Top left'], ['br', 'Bottom right'], ['bl', 'Bottom left']], s.logo_position),
      num('logo_size_pct', 'Width (% of the screen)', 5, 40, 1, s.logo_size_pct),
      num('logo_opacity', 'Opacity (%)', 10, 100, 5, Math.round(s.logo_opacity * 100)),
      num('logo_margin_px', 'Margin from the edge (px)', 0, 300, 10, s.logo_margin_px)));
  const banner = group('Watch-full-video banner', 'A small banner low in the frame: a line of words over a pill with the platform mark and your channel name. Leave the words empty to use the language of the video.',
    el('div', { class: 'grid2', style: { marginTop: 0 } },
      text('banner_handle', 'Channel name', s.banner_handle, 40, 'your.channel'),
      text('banner_text', 'Words above it', s.banner_text, 60, 'Watch full video:'),
      opt('banner_platform', 'Platform', brand.platforms.map((x) => [x.id, x.name]), s.banner_platform),
      optional('banner_seconds', 'Only in the last … seconds', 0, 60, 1, s.banner_seconds, 'The whole clip'),
      num('banner_top_px', 'Height from the top (px on the 1080×1920 video)', 0, 1800, 10, s.banner_top_px)));
  const coverGroup = group('Cover title', 'The title shown for the first fraction of a second so the poster frame says what the clip is about.',
    el('div', { class: 'grid2', style: { marginTop: 0 } },
      num('cover_ms', 'Shows for (ms)', 100, 1500, 50, s.cover_ms),
      opt('cover_background', 'Background', [['frame', 'The video, darkened'], ['color', 'A solid colour']], s.cover_background),
      color('cover_color', 'Text colour', s.cover_color), color('cover_accent', 'Last-word colour', s.cover_accent), coverBg));
  const syncCover = () => { coverBg.hidden = f.cover_background.value !== 'color'; };
  f.cover_background.addEventListener('change', syncCover); syncCover();
  const endingGroup = group('Ending video settings', '',
    el('div', { class: 'grid2', style: { marginTop: 0 } },
      num('outro_max_seconds', 'Use at most (seconds)', 1, 30, 0.5, s.outro_max_seconds),
      num('outro_gap_ms', 'Pause before it (ms; 0 is a straight cut)', 0, 1500, 50, s.outro_gap_ms)));
  const speakerGroup = group('Speaker', 'The name and role shown low on every clip, unless a job names someone else.',
    el('div', { class: 'grid2', style: { marginTop: 0 } }, text('speaker_name', 'Name', s.speaker_name, 60), text('speaker_title', 'Role', s.speaker_title, 60)));
  const colourField = (id, label, value, base) => {
    f[id] = el('input', { id, type: 'color', value: value || base });
    f[id + '_on'] = el('input', { id: id + '_on', type: 'checkbox' }); f[id + '_on'].checked = !!value;
    f[id].addEventListener('input', () => { f[id + '_on'].checked = true; });                 // choosing a colour means using it
    return el('div', {}, el('label', { class: 'field', for: id, text: label }), f[id],
      el('label', { class: 'check', for: id + '_on' }, f[id + '_on'], el('span', { text: 'Use it (otherwise the app default)' })));
  };
  const fontSelect = (id, label, groups, value) => {                          // grouped by script: the long catalogue stays findable
    const sel = (f[id] = el('select', { id }, el('option', { value: '', text: 'App default' }),
      groups.filter(([, list]) => list.length).map(([title, list]) => el('optgroup', { label: title }, list.map((x) => el('option', { value: x.name, text: x.name }))))));
    sel.value = value;
    return el('div', {}, el('label', { class: 'field', for: id, text: label }), sel);
  };
  const captionsGroup = group('Captions', 'Used on new jobs unless you pick a reference style. A field left on “App default” keeps the built-in look.',
    el('div', { class: 'grid2', style: { marginTop: 0 } },
      fontSelect('caption_font', 'Font for Marathi / Hindi', [['Devanagari fonts', brand.font_list.filter((x) => x.deva)]], s.caption_font || ''),
      fontSelect('caption_font_latin', 'Font for English', [['English fonts', brand.font_list.filter((x) => !x.deva)], ['Also cover Devanagari', brand.font_list.filter((x) => x.deva)]], s.caption_font_latin || ''),
      opt('caption_animation', 'Animation', [['', 'App default'], ...brand.animations.map((x) => [x, x])], s.caption_animation || ''),
      optional('caption_words', 'Words per line', 1, 8, 1, s.caption_words, 'App default'),
      optional('caption_top_px', 'Height from the top (px)', 100, 1800, 10, s.caption_top_px, 'App default'),
      colourField('caption_color', 'Colour', s.caption_color, brand.caption_base.color),
      colourField('caption_highlight', 'Highlight colour', s.caption_highlight, brand.caption_base.highlight)));
  const defaultsGroup = group('Ticked by default on a new job', '',
    tick('default_cover', 'Cover title', s.default_cover), tick('default_logo', 'Logo', s.default_logo), tick('default_overlay', 'Overlay', s.default_overlay), tick('default_banner', 'Watch-full-video banner', s.default_banner),
    tick('default_outro', 'Ending video', s.default_outro), tick('default_music', 'Background music', s.default_music));

  async function save(quiet) {                                   // returns whether it was saved
    err.hidden = true;
    const n = (id) => Number(f[id].value);
    const orNone = (id) => (f[id].value.trim() === '' ? 0 : Number(f[id].value));
    const body = { logo_position: f.logo_position.value, logo_size_pct: n('logo_size_pct'), logo_opacity: n('logo_opacity') / 100,
      logo_margin_px: n('logo_margin_px'),
      overlay_fit: f.overlay_fit.value, overlay_position: f.overlay_position.value, overlay_size_pct: n('overlay_size_pct'), overlay_opacity: n('overlay_opacity') / 100,
      overlay_margin_px: n('overlay_margin_px'), overlay_show: f.overlay_show.value, overlay_seconds: n('overlay_seconds'), cover_ms: n('cover_ms'), cover_background: f.cover_background.value,
      cover_color: f.cover_color.value.toUpperCase(), cover_accent: f.cover_accent.value.toUpperCase(), cover_bg_color: f.cover_bg_color.value.toUpperCase(),
      outro_max_seconds: n('outro_max_seconds'), outro_gap_ms: n('outro_gap_ms'),
      speaker_name: f.speaker_name.value, speaker_title: f.speaker_title.value, caption_font: f.caption_font.value, caption_font_latin: f.caption_font_latin.value, caption_animation: f.caption_animation.value,
      caption_words: orNone('caption_words'), caption_top_px: orNone('caption_top_px'),
      caption_color: f.caption_color_on.checked ? f.caption_color.value.toUpperCase() : '', caption_highlight: f.caption_highlight_on.checked ? f.caption_highlight.value.toUpperCase() : '',
      banner_handle: f.banner_handle.value, banner_text: f.banner_text.value, banner_platform: f.banner_platform.value, banner_seconds: orNone('banner_seconds'), banner_top_px: n('banner_top_px'),
      music_track: trackSel.value,
      default_cover: f.default_cover.checked, default_logo: f.default_logo.checked, default_overlay: f.default_overlay.checked, default_banner: f.default_banner.checked, default_outro: f.default_outro.checked, default_music: f.default_music.checked };
    try { await api('/brand' + q, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!quiet) note.textContent = 'Saved. New jobs use this.'; return true; }
    catch (e) { fail(e); return false; }
  }
  const saveBtn = el('button', { class: 'btn primary', type: 'button', text: 'Save', onclick: () => save(false) });

  // ---- live preview: a vertical frame with a sample picture, your logo and a caption line, redrawn as the fields change. Where the logo goes is asked of the server,
  // which uses the very placement a real clip gets (it keeps the logo off the face). ----
  const SAMPLES = { close: { label: 'Close-up (the head fills the width)', zone: [0.1, 0.14, 0.82, 0.57] }, mid: { label: 'Head and shoulders', zone: [0.3, 0.2, 0.7, 0.4] }, none: { label: 'No face found', zone: null } };
  const pvSel = el('select', { id: 'pv_sample', 'aria-label': 'Sample picture' }, Object.entries(SAMPLES).map(([k, v]) => el('option', { value: k, text: v.label })));
  const pvKeepOn = el('input', { type: 'checkbox', id: 'pv_keep' });
  const pvHead = el('div', { class: 'pv-head' }), pvBody = el('div', { class: 'pv-body' }), pvKeep = el('div', { class: 'pv-keep' });
  const pvCap = el('div', { class: 'pv-cap', translate: 'no' });
  const pvMark = el('span', { class: 'i' }), pvHandle = el('span', { class: 'pv-handle', translate: 'no' }), pvWords = el('div', { class: 'pv-b1', translate: 'no' });
  const pvBanner = el('div', { class: 'pv-banner' }, pvWords, el('div', { class: 'pv-b2' }, pvMark, pvHandle));
  const pvLogo = brand.logo ? el('img', { class: 'pv-logo', src: `/api/brand/logo/file${q}&v=${Date.now()}`, alt: '' }) : el('div', { class: 'pv-logo pv-logo-empty', text: 'Logo' });
  const pvNote = el('div', { class: 'small muted', 'aria-live': 'polite' });
  const pvFrame = el('div', { class: 'pv', role: 'img', 'aria-label': 'Preview of a clip with your logo and a caption' }, pvBody, pvHead, pvKeep, pvCap, pvBanner, pvLogo);
  const pct = (x) => `${(x * 100).toFixed(2)}%`;
  const loadedFonts = new Map();
  async function fontFor(name) {                                                // the chosen font from the server, so the preview is drawn in it ('' = the page's own)
    if (!name) return '';
    if (!loadedFonts.has(name)) {
      const family = `pv-${loadedFonts.size}`;
      loadedFonts.set(name, family);
      try { const face = new FontFace(family, `url(/api/fonts/file?name=${encodeURIComponent(name)})`); await face.load(); document.fonts.add(face); } catch (_) { loadedFonts.set(name, ''); }
    }
    return loadedFonts.get(name);
  }
  let pvTimer = 0, pvSeq = 0;
  async function drawPreview() {
    const seq = ++pvSeq;
    const zone = SAMPLES[pvSel.value].zone;
    const n = (id) => Number(f[id].value);
    const capTop = n('caption_top_px') || brand.caption_base.top_px;
    const bannerOn = f.banner_handle.value.trim() !== '';
    pvHead.hidden = pvBody.hidden = pvKeep.hidden = !zone;
    if (zone) {
      const [x0, y0, x1, y1] = zone;
      Object.assign(pvHead.style, { left: pct(x0), top: pct(y0), width: pct(x1 - x0), height: pct(y1 - y0) });
      const bx0 = Math.max(0, x0 - 0.12), bx1 = Math.min(1, x1 + 0.12);
      Object.assign(pvBody.style, { left: pct(bx0), width: pct(bx1 - bx0), top: pct(y1 - 0.02) });
      const kx0 = Math.max(0, x0 - 0.04), kx1 = Math.min(1, x1 + 0.04), ky0 = Math.max(0, y0 - 0.08), ky1 = Math.min(1, y1 + 0.03);
      Object.assign(pvKeep.style, { left: pct(kx0), top: pct(ky0), width: pct(kx1 - kx0), height: pct(ky1 - ky0), display: pvKeepOn.checked ? 'block' : 'none' });
    }
    const colour = f.caption_color_on.checked ? f.caption_color.value : brand.caption_base.color;
    const light = f.caption_highlight_on.checked ? f.caption_highlight.value : brand.caption_base.highlight;
    pvCap.replaceChildren(el('div', { style: { fontFamily: await fontFor(f.caption_font.value) } }, 'तुमचे ', el('span', { text: 'कॅप्शन', style: { color: light } }), ' असे दिसतील'),
      el('div', { style: { fontFamily: await fontFor(f.caption_font_latin.value) } }, 'Your ', el('span', { text: 'captions', style: { color: light } }), ' look like this'));
    Object.assign(pvCap.style, { top: pct(capTop / 1920), color: colour });
    pvBanner.hidden = !bannerOn;
    if (bannerOn) {
      pvBanner.style.top = pct(n('banner_top_px') / 1920);
      pvWords.textContent = f.banner_text.value.trim() || 'Watch full video:';
      pvHandle.textContent = f.banner_handle.value.trim();
      pvMark.className = `i i-plat-${f.banner_platform.value}`; pvMark.style.color = `var(--plat-${f.banner_platform.value})`;
    }
    let place = { position: f.logo_position.value, top_px: null, shrink: 1, side_px: null, aspect: 1 };
    try {
      place = await api('/brand/preview' + q, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ position: f.logo_position.value, size_pct: n('logo_size_pct'), margin_px: n('logo_margin_px'), zone, caption_top: capTop, banner_top: bannerOn ? n('banner_top_px') : null }) });
    } catch (e) { if (e instanceof SignInNeeded) return; }
    if (seq !== pvSeq) return;                                                    // a newer drawing is under way
    const wPct = n('logo_size_pct') * place.shrink / 100, hPct = wPct * place.aspect * 1080 / 1920;
    const gap = (place.side_px == null ? n('logo_margin_px') : place.side_px) / 1080;
    const top = place.top_px != null ? place.top_px / 1920 : (place.position[0] === 't' ? (250 + n('logo_margin_px')) / 1920 : 1 - (380 + n('logo_margin_px')) / 1920 - hPct);
    pvLogo.style.left = place.position[1] === 'l' ? pct(gap) : 'auto';
    pvLogo.style.right = place.position[1] === 'r' ? pct(gap) : 'auto';
    const brandOpacity = Math.min(1, Math.max(0.1, n('logo_opacity') / 100));
    Object.assign(pvLogo.style, { top: pct(top), width: pct(wPct), opacity: String(place.faded_opacity == null ? brandOpacity : Math.min(brandOpacity, place.faded_opacity)) });
    pvNote.textContent = place.top_px != null || place.faded_opacity != null
      ? (place.faded_opacity != null ? 'No spot is clear of the face here, so the logo keeps its size and fades. Clips do the same.' : 'The logo moves here, so it does not cover the face. Clips do the same.')
      : (zone ? 'The corner you chose is clear of the face here.' : 'No face known: the logo stays in your corner.');
  }
  const redraw = () => { clearTimeout(pvTimer); pvTimer = setTimeout(drawPreview, 150); };
  for (const id of ['logo_position', 'logo_size_pct', 'logo_opacity', 'logo_margin_px', 'caption_top_px', 'caption_color', 'caption_highlight', 'caption_color_on', 'caption_highlight_on', 'banner_handle', 'banner_text', 'banner_platform', 'banner_top_px']) {
    f[id].addEventListener('input', redraw); f[id].addEventListener('change', redraw);
  }
  for (const id of ['caption_font', 'caption_font_latin']) f[id].addEventListener('change', redraw);
  pvSel.addEventListener('change', drawPreview); pvKeepOn.addEventListener('change', drawPreview);
  drawPreview();
  const preview = el('section', { class: 'card stack' }, el('h2', { text: 'Preview' }),
    el('div', {}, el('label', { class: 'field', for: 'pv_sample', text: 'Sample picture' }), pvSel),
    pvFrame,
    el('label', { class: 'check', for: 'pv_keep' }, pvKeepOn, el('span', { text: 'Show the face area the logo keeps clear of' })),
    pvNote);

  app.replaceChildren(el('div', { class: 'stack' },
    pageHead('Brand', 'Added to clips when you tick them on a new job. Clips already made keep the copy they were made with.'),
    switcher,
    el('div', { class: 'layout' }, el('div', { class: 'stack' },
      el('div', { class: 'stepsbar tabs4', role: 'group', 'aria-label': 'Brand sections' }, BRAND_TABS.map(([id, t, hint]) =>
        el('button', { type: 'button', class: 'stepb', 'data-tab': id }, el('b', { text: t }), el('span', { class: 'stepv', text: hint })))),
      el('div', { class: 'panel', 'data-panel': 'marks' }, el('div', { class: 'pair' }, logoBox, outroBox), logoPlacement, el('div', { class: 'pair' }, overlayBox), overlayPlacement, banner),
      el('div', { class: 'panel', 'data-panel': 'look', hidden: true }, coverGroup, endingGroup, speakerGroup, captionsGroup),
      el('div', { class: 'panel', 'data-panel': 'sound', hidden: true }, musicBox),
      el('div', { class: 'panel', 'data-panel': 'defaults', hidden: true }, defaultsGroup),
      el('div', { class: 'actionbar' }, err, el('div', { class: 'row' }, note, saveBtn))), el('div', { class: 'aside first-on-phone' }, preview))));
  const tabBtns = [...app.querySelectorAll('[data-tab]')], tabPanels = [...app.querySelectorAll('[data-panel]')];
  const showTab = (id) => {
    tabPanels.forEach((p) => { p.hidden = p.dataset.panel !== id; });
    tabBtns.forEach((b) => { if (b.dataset.tab === id) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    try { sessionStorage.setItem('brandTab', id); } catch (_) { /* a private window: the tab is just not remembered */ }
  };
  tabBtns.forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  let firstTab = 'marks';
  try { firstTab = sessionStorage.getItem('brandTab') || 'marks'; } catch (_) { /* not remembered */ }
  showTab(BRAND_TABS.some(([id]) => id === firstTab) ? firstTab : 'marks');
}
const BRAND_TABS = [['marks', 'Logo and marks', 'logo, overlay, banner'], ['look', 'Cover and captions', 'cover, speaker, captions'], ['sound', 'Music', 'background track'], ['defaults', 'Defaults', 'ticked on a new job']];

// ---- sharing ---------------------------------------------------------------------------------------

const STATUS_WORD = { queued: 'Waiting…', sent: 'Posted', scheduled: 'Scheduled', failed: 'Failed' };
const PLATFORM_WORD = { youtube: 'YouTube', instagram: 'Instagram', 'instagram-standalone': 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', x: 'X', linkedin: 'LinkedIn', 'linkedin-page': 'LinkedIn', telegram: 'Telegram', threads: 'Threads' };
const YT_SHORTS_SECONDS = 180;               // YouTube's help page: vertical videos up to 3 minutes are Shorts (checked 2026-11; other platforms' limits are not known reliably, so only this one is mentioned)
const MAX_CHANNELS = 6;                      // the server accepts at most this many channels in one post

const needsSocioBird = (e) => /^Connect your SocioBird|^SocioBird refused your connection/.test(e.message || '');
function connectCard(message) {
  return el('div', { class: 'stack' }, pageHead('Share', 'Post your clips to your channels.'), el('section', { class: 'card stack' }, el('h2', { text: 'Connect SocioBird to post' }),
    el('p', { text: message }), el('div', { class: 'row' }, el('a', { class: 'btn primary', href: '#/account', text: 'Open my Account page' }))));
}

async function shareView(jobId, clipId) {
  let job, channels, usage;
  try { [job, channels, usage] = await Promise.all([api(`/jobs/${jobId}`), api('/publish/channels'), api(`/jobs/${jobId}/usage`).catch(() => ({ disclosure_recommended: false }))]); }
  catch (e) { if (needsSocioBird(e)) { app.replaceChildren(connectCard(e.message)); return { cleanup() {} }; } throw e; }
  const clip = job.clips.find((c) => c.id === clipId);
  if (!clip) { app.replaceChildren(el('div', { class: 'card empty', text: 'No such clip.' })); return { cleanup() {} }; }
  let timer = null, dead = false;
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const list = el('div', { class: 'stack', style: { gap: '8px' } });
  const boxes = channels.map((ch) => ({ ch, box: el('input', { type: 'checkbox', id: `ch-${ch.id}`, 'data-ch': ch.id }) }));
  const title = el('input', { id: 'sh-title', type: 'text', maxlength: '100', class: 'deva', value: clip.title });
  const caption = el('textarea', { id: 'sh-caption', rows: '4', class: 'deva', maxlength: '5000' });
  const capWarn = el('div', { class: 'hint', role: 'status' });
  caption.value = [clip.title, clip.hook].filter(Boolean).join('\n');
  const privacy = el('select', { id: 'sh-privacy' }, [['public', 'Public'], ['unlisted', 'Unlisted (YouTube; followers only on TikTok)'], ['private', 'Private']].map(([v, t]) => el('option', { value: v, text: t })));
  const when = el('input', { id: 'sh-when', type: 'datetime-local' });
  const kids = el('input', { id: 'sh-kids', type: 'checkbox' });
  const ai = el('input', { id: 'sh-ai', type: 'checkbox' });
  const send = el('button', { class: 'btn primary', type: 'button', text: 'Post' });
  const counter = el('span', { class: 'chip plain', text: `0 of ${MAX_CHANNELS} chosen` });
  const chosenBoxes = () => boxes.filter((b) => b.box.checked);
  function onPick() {                                       // at most MAX_CHANNELS at once; warn where the caption is longer than a platform allows
    const n = chosenBoxes().length;
    counter.textContent = `${n} of ${MAX_CHANNELS} chosen`;
    for (const b of boxes) b.box.disabled = !b.box.checked && n >= MAX_CHANNELS;
    const over = [...new Map(chosenBoxes().filter((b) => caption.value.length > b.ch.limit).map((b) => [b.ch.platform, b.ch])).values()];
    const notes = [];
    if (over.length) notes.push(`Too long for ${over.map((c) => `${PLATFORM_WORD[c.platform] || c.platform} (${c.limit})`).join(', ')}: the end is cut off there.`);
    if (clip.end - clip.start > YT_SHORTS_SECONDS && chosenBoxes().some((b) => b.ch.platform === 'youtube')) {
      notes.push(`This clip is ${fmt(clip.end - clip.start)} long. YouTube only treats vertical videos up to 3 minutes as Shorts, so there it will be a regular video.`);
    }
    capWarn.textContent = notes.join(' ');
  }
  for (const b of boxes) b.box.addEventListener('change', onPick);
  caption.addEventListener('input', onPick);
  const byBrand = new Map();                                // brand -> channels; channels with no brand go last
  for (const b of boxes) { const k = b.ch.brand || ''; if (!byBrand.has(k)) byBrand.set(k, []); byBrand.get(k).push(b); }
  const brandNames = [...byBrand.keys()].sort((a, c) => (a === '') - (c === '') || a.localeCompare(c));
  const brandBlock = (name) => {
    const rows = byBrand.get(name).sort((a, c) => (PLATFORM_WORD[a.ch.platform] || '').localeCompare(PLATFORM_WORD[c.ch.platform] || '') || a.ch.name.localeCompare(c.ch.name));
    const all = el('button', { class: 'btn small', type: 'button', text: 'Choose all' });
    all.addEventListener('click', () => {
      const every = rows.every((b) => b.box.checked);
      for (const b of rows) { if (every) b.box.checked = false; else if (!b.box.checked && chosenBoxes().length < MAX_CHANNELS) b.box.checked = true; }
      all.textContent = rows.every((b) => b.box.checked) ? 'Clear' : 'Choose all';
      onPick();
    });
    return el('div', { class: 'brand-group' },
      el('div', { class: 'brand-head' }, el('h3', { translate: 'no', text: name || 'Other channels' }), el('span', { class: 'chip plain', text: String(rows.length) }), el('span', { class: 'grow' }), all),
      el('div', { class: 'brand-channels' },
        ...rows.map(({ ch, box }) => el('label', { class: 'check', for: box.id }, box, platformMark(ch.platform), el('span', {}, el('strong', { translate: 'no', text: ch.name }), el('br'), el('span', { class: 'muted', text: PLATFORM_WORD[ch.platform] || ch.platform }))))));
  };

  function paint(rows) {
    if (!rows.length) { list.replaceChildren(el('p', { class: 'small muted', text: 'Nothing has been posted from this clip yet.' })); return; }
    list.replaceChildren(...rows.map((r) => el('div', { class: 'row small' },
      el('span', { class: `badge ${r.status === 'failed' ? 'failed' : r.status === 'queued' ? 'running' : 'done'}`, text: STATUS_WORD[r.status] || r.status }),
      el('span', { translate: 'no' }, platformMark(r.platform), `${PLATFORM_WORD[r.platform] || r.platform} · ${r.name}`),
      r.when && el('span', { class: 'muted', text: `for ${when_(r.when)}` }),
      r.detail && el('span', { class: 'muted', text: r.detail }))));
  }
  const when_ = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  async function refresh() {
    if (dead) return;
    try {
      const rows = await api(`/jobs/${jobId}/clips/${clipId}/posts`);
      paint(rows);
      if (rows.some((r) => r.status === 'queued')) timer = setTimeout(refresh, 1500);
    } catch (e) { if (e instanceof SignInNeeded) route(); }
  }
  send.addEventListener('click', async () => {
    err.hidden = true;
    const chosen = chosenBoxes().map((b) => b.ch.id);
    if (!chosen.length) { err.textContent = 'Choose at least one channel.'; err.hidden = false; return; }
    const body = { channels: chosen, title: title.value, caption: caption.value, privacy: privacy.value, made_for_kids: kids.checked, ai_confirmed: ai.checked };
    if (when.value) body.when = new Date(when.value).toISOString();
    send.disabled = true;
    try {
      await api(`/jobs/${jobId}/clips/${clipId}/publish`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      await refresh();
    } catch (e) { if (e instanceof SignInNeeded) { route(); return; } err.textContent = e.message; err.hidden = false; }
    send.disabled = false;
  });
  const field = (label, control, hint) => el('div', {}, el('label', { class: 'field', for: control.id, text: label }), control, hint && el('div', { class: 'hint', text: hint }));
  app.replaceChildren(el('div', { class: 'stack' },
    pageHead('Share clip', clip.title, el('a', { class: 'btn', href: `#/jobs/${jobId}`, text: 'Back to the job' })),
    channels.length === 0 ? el('div', { class: 'card empty', text: 'No channels we can post to are connected in SocioBird yet.' }) : el('div', { class: 'card stack' },
      el('fieldset', { class: 'stack', style: { border: 0, padding: 0, margin: 0 } },
        el('legend', { class: 'field', text: 'Post to' }), el('div', { class: 'row' }, counter, el('span', { class: 'small muted', text: 'Channels are grouped by brand, as in SocioBird.' })),
        ...brandNames.map(brandBlock)),
      field('Title', title, 'YouTube and TikTok show it; the other platforms use the caption.'),
      el('div', {}, field('Caption', caption, 'Plain text. Hashtags and links are fine. X allows 280 characters.'), capWarn),
      el('div', { class: 'grid2', style: { marginTop: 0 } }, field('Who can see it', privacy), field('Post at (your time, optional)', when, 'Leave empty to post now.')),
      el('label', { class: 'check', for: 'sh-kids' }, kids, el('span', {}, el('strong', { text: 'This video is made for kids' }), el('br'), el('span', { class: 'muted', text: 'YouTube asks every creator to declare this.' }))),
      usage.disclosure_recommended && el('label', { class: 'check', for: 'sh-ai' }, ai, el('span', {}, el('strong', { text: 'I will label this video as AI content' }), el('br'),
        el('span', { class: 'muted', text: 'It includes AI-generated pictures. TikTok’s own AI label is switched on for you; on YouTube and Instagram set the label in the app if it asks.' }))),
      err, el('div', {}, send)),
    el('section', { class: 'card stack', hidden: false }, el('h2', { text: 'Posts' }), list)));
  await refresh();
  return { cleanup() { dead = true; clearTimeout(timer); } };
}

// ---- bulk scheduling: chosen reels, chosen channels, N posts a day at each platform's best times --------------------------------------

async function scheduleView(jobId, clipsParam) {
  let job, channels, prefs, usage;
  try { [job, channels, prefs, usage] = await Promise.all([api(`/jobs/${jobId}`), api('/publish/channels'), api('/publish/schedule/prefs'),
    api(`/jobs/${jobId}/usage`).catch(() => ({ disclosure_recommended: false }))]); }
  catch (e) { if (needsSocioBird(e)) { app.replaceChildren(connectCard(e.message)); return { cleanup() {} }; } throw e; }
  const ready = job.clips.filter((c) => c.ready);
  let dead = false, timer = null;
  if (job.status !== 'done' || !ready.length) { app.replaceChildren(el('div', { class: 'card empty', text: 'This job has no finished reels to schedule.' })); return { cleanup() {} }; }
  const want = new Set((clipsParam || '').split(',').filter(Boolean));
  const reelBoxes = ready.map((c) => ({ c, box: el('input', { type: 'checkbox', id: `sr-${c.id}`, checked: want.size ? want.has(c.id) : true }) }));
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const fail = (e) => { if (e instanceof SignInNeeded) { route(); return; } err.textContent = e.message; err.hidden = false; };
  const boxes = channels.map((ch) => ({ ch, box: el('input', { type: 'checkbox', id: `sch-${ch.id}` }) }));
  const chosen = () => boxes.filter((b) => b.box.checked);
  const picked = () => reelBoxes.filter((r) => r.box.checked).map((r) => r.c);
  const counter = el('span', { class: 'chip plain' });
  const perDay = el('input', { id: 'sc-perday', type: 'number', min: '1', max: '10', step: '1', value: '2', inputmode: 'numeric' });
  const browserTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (_) { return ''; } })();
  const tz = el('input', { id: 'sc-tz', list: 'sc-tzs', value: prefs.saved ? prefs.timezone : (browserTz || prefs.timezone), autocomplete: 'off', spellcheck: 'false' });
  const tzList = el('datalist', { id: 'sc-tzs' }, ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney', browserTz].filter(Boolean).map((z) => el('option', { value: z })));
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: tz.value || 'UTC' }); } catch (_) { return new Date().toISOString().slice(0, 10); } };
  const start = el('input', { id: 'sc-start', type: 'date', value: today() });
  const suffix = el('textarea', { id: 'sc-suffix', rows: '2', maxlength: '300', class: 'deva', placeholder: '#हॅशटॅग  लिंक' });
  const privacy = el('select', { id: 'sc-privacy' }, [['public', 'Public'], ['unlisted', 'Unlisted (YouTube; followers only on TikTok)'], ['private', 'Private']].map(([v, t]) => el('option', { value: v, text: t })));
  const kids = el('input', { id: 'sc-kids', type: 'checkbox' });
  const ai = el('input', { id: 'sc-ai', type: 'checkbox' });
  const saveTimes = el('input', { id: 'sc-save', type: 'checkbox' });
  const timesBox = el('div', { class: 'stack' });
  const timeIn = new Map();                                                          // platform -> input with "18:30, 13:00"
  const preview = el('section', { class: 'card stack', hidden: true });
  const results = el('section', { class: 'card stack', hidden: true });
  const previewBtn = el('button', { class: 'btn primary', type: 'button', text: 'Preview the schedule' });
  const note = el('div', { class: 'small', role: 'status', 'aria-live': 'polite' });

  function onPick() {
    const n = chosen().length;
    counter.textContent = `${n} of ${MAX_CHANNELS} chosen`;
    for (const b of boxes) b.box.disabled = !b.box.checked && n >= MAX_CHANNELS;
    const platforms = [...new Set(chosen().map((b) => b.ch.platform))];
    for (const p of platforms) if (!timeIn.has(p)) timeIn.set(p, el('input', { id: `sc-t-${p}`, value: (prefs.times[p] || []).join(', '), spellcheck: 'false', autocomplete: 'off' }));
    timesBox.replaceChildren(...(platforms.length ? platforms.map((p) => el('div', {}, el('label', { class: 'field', for: `sc-t-${p}` }, platformMark(p), ` ${PLATFORM_WORD[p] || p}: best times, best first`), timeIn.get(p))) :
      [el('p', { class: 'small muted', text: 'Choose channels to see the best times of their platforms.' })]));
    preview.hidden = true; results.hidden = true;
  }
  for (const b of boxes) b.box.addEventListener('change', onPick);
  const byBrand = new Map();
  for (const b of boxes) { const k = b.ch.brand || ''; if (!byBrand.has(k)) byBrand.set(k, []); byBrand.get(k).push(b); }
  const brandNames = [...byBrand.keys()].sort((a, c) => (a === '') - (c === '') || a.localeCompare(c));
  const brandBlock = (name) => el('div', { class: 'brand-group' },
    el('div', { class: 'brand-head' }, el('h3', { translate: 'no', text: name || 'Other channels' }), el('span', { class: 'chip plain', text: String(byBrand.get(name).length) })),
    el('div', { class: 'brand-channels' }, ...byBrand.get(name).sort((a, c) => (PLATFORM_WORD[a.ch.platform] || '').localeCompare(PLATFORM_WORD[c.ch.platform] || '') || a.ch.name.localeCompare(c.ch.name))
      .map(({ ch, box }) => el('label', { class: 'check', for: box.id }, box, platformMark(ch.platform), el('span', {}, el('strong', { translate: 'no', text: ch.name }), el('br'), el('span', { class: 'muted', text: PLATFORM_WORD[ch.platform] || ch.platform }))))));

  const parseTimes = (text) => text.split(/[,\s]+/).filter(Boolean);
  function request(dry) {
    const times = {};
    for (const [p, input] of timeIn) if (chosen().some((b) => b.ch.platform === p)) times[p] = parseTimes(input.value);
    return { clips: picked().map((c) => c.id), channels: chosen().map((b) => b.ch.id), per_day: Number(perDay.value), start: start.value, timezone: tz.value.trim(), times, suffix: suffix.value,
      privacy: privacy.value, made_for_kids: kids.checked, ai_confirmed: ai.checked, dry_run: dry };
  }
  const post = (body) => api(`/jobs/${jobId}/publish/bulk`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const dayLabel = (local) => { const d = new Date(`${local.slice(0, 10)}T12:00:00`); return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };

  async function savePrefs() {
    if (!saveTimes.checked) return;
    const times = { ...prefs.times };
    for (const [p, input] of timeIn) times[p] = parseTimes(input.value);
    const saved = await api('/publish/schedule/prefs', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ timezone: tz.value.trim(), times }) });
    Object.assign(prefs, saved, { saved: true });
  }

  previewBtn.addEventListener('click', async () => {
    err.hidden = true; results.hidden = true; note.textContent = '';
    if (!picked().length) return fail(new Error('Choose at least one reel.'));
    if (!chosen().length) return fail(new Error('Choose at least one channel.'));
    previewBtn.disabled = true;
    try {
      const plan = await post(request(true));
      const days = new Map();
      for (const r of plan.posts) { const k = r.local.slice(0, 10); if (!days.has(k)) days.set(k, []); days.get(k).push(r); }
      const go = el('button', { class: 'btn primary', type: 'button', text: `Schedule these ${plan.count} posts` });
      go.addEventListener('click', async () => {
        err.hidden = true; go.disabled = true;
        try {
          await savePrefs();
          const done = await post(request(false));
          preview.hidden = true;
          note.textContent = '';
          showResults(done.rows);
        } catch (e) { fail(e); go.disabled = false; }
      });
      preview.replaceChildren(el('h2', { text: `The plan: ${plan.count} posts over ${plan.days} day${plan.days === 1 ? '' : 's'}` }),
        el('p', { class: 'small muted', text: `Times are in ${plan.timezone}.` }),
        ...[...days.entries()].map(([k, rows]) => el('div', { class: 'stack', style: { gap: '6px' } }, el('h3', { text: dayLabel(rows[0].local) }),
          ...rows.sort((a, c) => a.when.localeCompare(c.when)).map((r) => el('div', { class: 'row small' }, el('strong', { text: r.local.slice(11) }), el('span', { translate: 'no' }, platformMark(r.platform), ` ${r.name}`),
            el('span', { class: 'muted deva', translate: 'no', text: r.title }))))),
        el('div', { class: 'row' }, go, el('span', { class: 'small muted', text: 'Nothing is posted until you press this.' })));
      preview.hidden = false;
      preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) { fail(e); } finally { previewBtn.disabled = false; }
  });

  function showResults(rows) {
    const ids = new Set(rows.map((r) => r.id));
    results.hidden = false;
    async function refresh() {
      if (dead) return;
      try {
        const all = (await api(`/jobs/${jobId}/posts`)).filter((r) => ids.has(r.id));
        const n = (st) => all.filter((r) => r.status === st).length;
        results.replaceChildren(el('h2', { text: 'Scheduling' }),
          el('p', { role: 'status', 'aria-live': 'polite', text: `${n('scheduled')} scheduled, ${n('queued')} waiting, ${n('failed')} failed of ${all.length}.` }),
          ...all.filter((r) => r.status === 'failed').map((r) => el('div', { class: 'alert', role: 'alert' }, `${PLATFORM_WORD[r.platform] || r.platform} · ${r.name}: ${r.detail || 'failed'}`)),
          el('div', { class: 'row' }, el('a', { class: 'btn', href: `#/jobs/${jobId}`, text: 'Back to the job' })));
        if (n('queued')) timer = setTimeout(refresh, 1500);
      } catch (e) { if (e instanceof SignInNeeded) route(); }
    }
    refresh();
  }

  const field = (label, control, hint) => el('div', {}, el('label', { class: 'field', for: control.id, text: label }), control, hint && el('div', { class: 'hint', text: hint }));
  onPick();
  app.replaceChildren(el('div', { class: 'stack' },
    pageHead('Schedule reels', job.name, el('a', { class: 'btn', href: `#/jobs/${jobId}`, text: 'Back to the job' })),
    channels.length === 0 ? el('div', { class: 'card empty', text: 'No channels we can post to are connected in SocioBird yet.' }) : el('div', { class: 'stack' },
      el('section', { class: 'card stack' }, el('h2', { text: 'Reels' }),
        ...reelBoxes.map(({ c, box }) => el('label', { class: 'check', for: box.id }, box, el('span', {}, el('strong', { class: 'deva', translate: 'no', text: c.title }), el('br'), el('span', { class: 'muted', text: `${Math.round(c.end - c.start)} s` }))))),
      el('section', { class: 'card stack' }, el('h2', { text: 'Channels' }), el('div', { class: 'row' }, counter, el('span', { class: 'small muted', text: 'Every chosen reel goes to every chosen channel.' })), ...brandNames.map(brandBlock)),
      el('section', { class: 'card stack' }, el('h2', { text: 'When' }),
        el('div', { class: 'grid2', style: { marginTop: 0 } }, field('Posts per day, on each channel', perDay, 'Reels go out in the order shown above, this many each day.'), field('First day', start),
          field('Time zone', tz, 'Times below are in this zone.')), tzList,
        timesBox,
        el('label', { class: 'check', for: 'sc-save' }, saveTimes, el('span', { text: 'Remember this time zone and these times for next time' })),
        el('p', { class: 'small muted', text: 'The suggested times are defaults from general advice for short video in India, not measurements of your audience. Change them to what works for you.' })),
      el('section', { class: 'card stack' }, el('h2', { text: 'Posts' }),
        field('Under every caption', suffix, 'Each post starts with the reel’s title and hook. Hashtags and links go here.'),
        el('div', { class: 'grid2', style: { marginTop: 0 } }, field('Who can see it', privacy)),
        el('label', { class: 'check', for: 'sc-kids' }, kids, el('span', {}, el('strong', { text: 'These videos are made for kids' }), el('br'), el('span', { class: 'muted', text: 'YouTube asks every creator to declare this.' }))),
        usage.disclosure_recommended && el('label', { class: 'check', for: 'sc-ai' }, ai, el('span', {}, el('strong', { text: 'I will label these videos as AI content' }), el('br'), el('span', { class: 'muted', text: 'Some reels include AI-generated pictures.' })))),
      err, el('div', { class: 'row' }, previewBtn, note), preview, results)));
  return { cleanup() { dead = true; clearTimeout(timer); } };
}

// ---- styles: measure a reference video once, apply its pacing to your own clips ------------------------------------

async function stylesView() {
  let list = await api('/styles');
  let dead = false, timer = null;
  const err = el('div', { class: 'alert', role: 'alert', hidden: true });
  const note = el('div', { class: 'small', role: 'status', 'aria-live': 'polite' });
  const fail = (e) => { if (e instanceof SignInNeeded) { route(); return; } err.textContent = e.message; err.hidden = false; };

  const fileIn = el('input', { type: 'file', id: 'style_file', accept: 'video/*,.mkv,.m4v' });
  const nameIn = el('input', { id: 'style_name', type: 'text', maxlength: '60', autocomplete: 'off', placeholder: 'e.g. Fast podcast reel' });
  const rights = el('input', { type: 'checkbox', id: 'style_rights' });
  const measureBtn = el('button', { class: 'btn primary', type: 'button', text: 'Measure this reference', onclick: async () => {
    err.hidden = true;
    if (!fileIn.files[0]) return fail(new Error('Choose a reference video first.'));
    if (!rights.checked) return fail(new Error('Confirm that you may use this video as a reference.'));
    const fd = new FormData();
    fd.append('file', fileIn.files[0]);
    fd.append('name', nameIn.value);
    fd.append('rights', 'true');
    measureBtn.disabled = true;
    note.textContent = 'Uploading…';
    try { await api('/styles', { method: 'POST', body: fd }); list = await api('/styles'); draw(); } catch (e) { fail(e); } finally { measureBtn.disabled = false; note.textContent = ''; }
  } });

  const num = (id, label, value, min, max, step, hint) => {
    const input = el('input', { id, type: 'number', min, max, step, value });
    return { input, node: el('div', {}, el('label', { class: 'field', for: id, text: label }), input, hint && el('div', { class: 'hint', text: hint })) };
  };

  function card(s) {
    const m = s.measured || {};
    const head = el('div', { class: 'row' }, el('h2', { class: 'grow', translate: 'no', text: s.name }),
      el('span', { class: 'small muted', text: s.status === 'ready' ? 'Ready' : s.status === 'analyzing' ? 'Measuring…' : 'Could not be measured' }));
    const del = el('button', { class: 'btn', type: 'button', text: 'Delete', onclick: async () => {
      if (!confirm('Delete this style? Jobs already made keep their copy.')) return;
      try { await api(`/styles/${s.id}`, { method: 'DELETE' }); list = await api('/styles'); draw(); } catch (e) { fail(e); }
    } });
    if (s.status === 'analyzing') {
      const minutes = (Date.now() - new Date(s.created_at).getTime()) / 60000;
      const slow = minutes > 3;
      return el('section', { class: 'card stack' }, head,
        el('p', { class: 'small muted', text: slow ? 'This is taking longer than usual. You can delete it and upload the reference again.' : 'Measuring cuts, loudness and the caption look. This normally takes under a minute.' }),
        slow ? el('div', {}, del) : null);
    }
    if (s.status === 'failed') return el('section', { class: 'card stack' }, head, el('p', { class: 'small', translate: 'no', text: s.error }), el('div', {}, del));
    const st = s.settings;
    const f = {
      name: el('input', { id: `${s.id}-name`, type: 'text', maxlength: '60', value: s.name, autocomplete: 'off' }),
      min: num(`${s.id}-min`, 'Shortest clip (s)', st.min_clip, 10, 170, 1),
      max: num(`${s.id}-max`, 'Longest clip (s)', st.max_clip, 15, 180, 1),
      words: num(`${s.id}-words`, 'Words per caption', st.caption_max_words, 1, 8, 1, 'Fast speech reads better in longer groups.'),
      pause: num(`${s.id}-pause`, 'Caption pause (s)', st.caption_pause_break, 0.05, 1, 0.05, 'A silence this long starts a new caption.'),
      gap: num(`${s.id}-gap`, 'Rest between push-ins (s)', st.punch.min_gap, 0.5, 8, 0.5),
      per: num(`${s.id}-per`, 'Push-ins per clip, at most', st.punch.max_per_clip, 0, 12, 1),
      on: el('input', { type: 'checkbox', id: `${s.id}-on`, checked: st.punch_ins }),
      top: num(`${s.id}-top`, 'Caption height from the top (px of 1920)', st.captions.top_px, 0, 1800, 10),
      scale: num(`${s.id}-scale`, 'Caption size', st.captions.size_scale, 0.6, 1.6, 0.05, '1 is ClipCrow\u2019s own size.'),
      color: el('input', { type: 'color', id: `${s.id}-color`, value: st.captions.color }),
      hot: el('input', { type: 'color', id: `${s.id}-hot`, value: st.captions.highlight_color }),
      caps: el('input', { type: 'checkbox', id: `${s.id}-caps`, checked: st.captions.uppercase }),
    };
    const saved = el('span', { class: 'small', role: 'status', 'aria-live': 'polite' });
    const save = el('button', { class: 'btn primary', type: 'button', text: 'Save', onclick: async () => {
      err.hidden = true; saved.textContent = '';
      const body = { name: f.name.value, settings: {
        min_clip: Number(f.min.input.value), max_clip: Number(f.max.input.value), caption_max_words: Number(f.words.input.value),
        caption_pause_break: Number(f.pause.input.value), punch_ins: f.on.checked,
        punch: { min_gap: Number(f.gap.input.value), max_per_clip: Number(f.per.input.value) },
        captions: { from_reference: st.captions.from_reference, top_px: Number(f.top.input.value), size_scale: Number(f.scale.input.value),
          uppercase: f.caps.checked, color: f.color.value.toUpperCase(), highlight_color: f.hot.value.toUpperCase(), face: st.captions.face } } };
      try { await api(`/styles/${s.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); saved.textContent = 'Saved. New jobs use this.'; } catch (e) { fail(e); }
    } });
    const facts = [`${m.duration} s long`, `${m.cuts} cuts (${m.cuts_per_minute} a minute)`, `typical shot ${m.median_shot_seconds} s`,
      m.speech_share == null ? null : `sound ${Math.round(m.speech_share * 100)}% of the time`,
      m.words_per_minute == null ? null : `${m.words_per_minute} words a minute`].filter(Boolean);
    const colorField = (label, input) => el('div', { class: 'row' }, el('label', { class: 'field', for: input.id, text: label }), input);
    return el('section', { class: 'card stack' }, head,
      el('p', { class: 'small muted', text: `Measured: ${facts.join(' · ')}.` }),
      m.breakdown ? el('details', {}, el('summary', { class: 'small', text: 'What this reference does' }),
        el('p', { class: 'small', style: { whiteSpace: 'pre-line' }, text: m.breakdown })) : null,
      (m.notes || []).map((n) => el('p', { class: 'small muted', text: n })),
      el('div', { class: 'grid2', style: { marginTop: 0 } },
        el('div', {}, el('label', { class: 'field', for: f.name.id, text: 'Name' }), f.name),
        f.min.node, f.max.node, f.words.node, f.pause.node, f.gap.node, f.per.node, f.top.node, f.scale.node),
      el('label', { class: 'check', for: f.on.id }, f.on, el('span', {}, el('strong', { text: 'Push the picture in on new sentences' }))),
      el('div', { class: 'row' }, colorField('Caption colour', f.color), colorField('Highlighted word', f.hot),
        el('label', { class: 'check', for: f.caps.id }, f.caps, el('span', { text: 'CAPITALS (Latin text only)' }))),
      el('p', { class: 'small muted', text: st.captions.from_reference ? 'The caption look was read from the reference’s own frames.' : 'No captions were seen in the reference, so these are ClipCrow’s own caption settings.' }),
      el('div', { class: 'row' }, save, del, saved));
  }

  function draw() {
    app.replaceChildren(el('div', { class: 'stack' },
      pageHead('Styles', 'Upload a video whose pacing you like. ClipCrow measures how fast it cuts and how fast the speaker talks, and your own clips follow that rhythm. The reference itself is deleted once it has been measured.'),
      el('section', { class: 'card stack' }, el('h2', { text: 'New style' }),
        el('div', {}, el('label', { class: 'field', for: 'style_file', text: 'Reference video (5 s to 3 minutes, up to 200 MB)' }), fileIn),
        el('div', {}, el('label', { class: 'field', for: 'style_name', text: 'Name' }), nameIn),
        el('label', { class: 'check', for: 'style_rights' }, rights, el('span', { text: 'I own this video or may use it as a reference.' })),
        el('div', { class: 'row' }, measureBtn, note)),
      err,
      list.length ? list.map(card) : el('div', { class: 'card empty', text: 'No styles yet.' })));
    clearTimeout(timer);
    if (!dead && list.some((x) => x.status === 'analyzing')) timer = setTimeout(poll, 2000);
  }

  async function poll() {
    if (dead) return;
    try {
      const next = await api('/styles');
      const key = (l) => l.map((x) => `${x.id}:${x.status}`).join(',');
      if (key(next) !== key(list)) { list = next; draw(); } else timer = setTimeout(poll, 2000);
    } catch (e) { if (e instanceof SignInNeeded) { route(); return; } if (!dead) timer = setTimeout(poll, 4000); }
  }

  draw();
  return { cleanup() { dead = true; clearTimeout(timer); } };
}

// ---- router -----------------------------------------------------------------------------------
let cleanup = null;
function legalView(kind) {
  const doc = LEGAL[kind];
  document.title = `${doc.title} - ClipCrow`;
  app.replaceChildren(el('article', { class: 'card legal stack' }, el('h1', { text: doc.title }),
    el('p', { class: 'small muted', text: `Last updated ${LEGAL_UPDATED}. Questions: ${CONTACT}` }),
    ...doc.sections.flatMap(([head, paras]) => [el('h2', { text: head }), ...paras.map((t) => el('p', { text: t }))])));
}

async function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  const hash = location.hash || '#/';
  renderAcct();
  document.querySelectorAll('nav a').forEach((a) => {
    const on = (a.dataset.nav === 'home' && (hash === '#/' || hash === '#')) || (a.dataset.nav === 'new' && hash.startsWith('#/new')) || (a.dataset.nav === 'jobs' && hash.startsWith('#/jobs')) || (a.dataset.nav === 'brand' && hash.startsWith('#/brand')) || (a.dataset.nav === 'styles' && hash === '#/styles') || (a.dataset.nav === 'account' && hash === '#/account');
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  try {
    if (hash === '#/terms') return legalView('terms');           // readable without signing in
    if (hash === '#/privacy') return legalView('privacy');
    if (state.config.needs_login && !state.config.signed_in) return loginView();
    let m;
    if (hash === '#/' || hash === '#') await homeView();
    else if ((m = hash.match(/^#\/new(?:\?goal=(talk|vox|clean|edited|explainer|whole))?$/))) await newJobView(m[1] || '');
    else if ((m = hash.match(/^#\/brand(?:\/([a-f0-9]{12}))?$/))) await brandView(m[1]);
    else if (hash === '#/styles') { const v = await stylesView(); cleanup = v.cleanup; }
    else if (hash === '#/jobs') await jobsView();
    else if (hash === '#/account') await accountView();
    else if (hash === '#/admin' && state.config.admin) await adminView();
    else if (hash === '#/admin/settings' && state.config.admin) await adminSettingsView();
    else if (state.config.admin && (m = hash.match(/^#\/admin\/users\/([a-f0-9]{32})$/))) await adminUserView(m[1]);
    else if ((m = hash.match(/^#\/jobs\/([a-f0-9]{12})\/clips\/(c\d{1,3})\/share$/))) { const v = await shareView(m[1], m[2]); cleanup = v.cleanup; }
    else if ((m = hash.match(/^#\/jobs\/([a-f0-9]{12})\/schedule(?:\?clips=((?:c\d{1,3},?){1,30}))?$/))) { const v = await scheduleView(m[1], m[2] || ''); cleanup = v.cleanup; }
    else if ((m = hash.match(/^#\/jobs\/([a-f0-9]{12})\/clips\/(c\d{1,3})$/))) { const v = await clipEditorView(m[1], m[2]); cleanup = v.cleanup; }
    else if ((m = hash.match(/^#\/jobs\/([a-f0-9]{12})$/))) { const v = await jobView(m[1]); cleanup = v.cleanup; }
    else app.replaceChildren(el('div', { class: 'card empty', text: 'Page not found.' }));
    document.title = 'ClipCrow';
  } catch (e) {
    if (e instanceof SignInNeeded) return loginView();
    app.replaceChildren(el('div', { class: 'alert', role: 'alert', text: e.message }));
  }
}

window.addEventListener('hashchange', route);
(async () => {
  try {
    state.config = await api('/config');
  } catch (e) {
    app.replaceChildren(el('div', { class: 'alert', role: 'alert', text: 'Could not reach the ClipCrow server.' }));
    return;
  }
  showBanner();
  route();
})();

// a page is decorated (long hints into "i" popovers, icons on buttons) every time its content changes
let decorating = false;
const decorator = new MutationObserver(() => {
  if (decorating) return;
  decorating = true;
  requestAnimationFrame(() => {
    decorator.disconnect();
    try { decorate(app); } finally { decorator.observe(app, { childList: true, subtree: true }); decorating = false; }
  });
});
decorator.observe(app, { childList: true, subtree: true });
decorate(app);
