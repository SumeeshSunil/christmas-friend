import { createIdentity, unlockIdentity, decryptResult } from './crypto.js';
import { animatedSanta, animatedSleigh } from './santa-animation.js';
import { createChristmasAtmosphere } from './christmas-atmosphere.js';
import { createChristmasSound } from './christmas-music.js';
import { startGoldenStarTrail } from './golden-star-trail.js';

startGoldenStarTrail();

const $ = (selector, root = document) => root.querySelector(selector);
const view = $('#view');
const updateSoundControl = (button, enabled, playing, error = '') => {
  if (!button) return;
  button.setAttribute('aria-pressed', String(playing));
  button.setAttribute('aria-label', playing ? 'Mute Jingle Bells' : 'Play Jingle Bells background music');
  button.classList.toggle('needs-gesture', enabled && !playing);
  button.title = error || (playing ? 'Jingle Bells is playing. Tap to mute.' : 'Tap to play the Christmas music.');
  button.innerHTML = `<span aria-hidden="true">♪</span> ${error ? 'Retry music' : playing ? 'Music on' : enabled ? 'Tap to play music' : 'Play music'}`;
};
const backgroundSound = createChristmasSound();
backgroundSound.subscribe((enabled, playing, error) => updateSoundControl($('#global-sound'), enabled, playing, error));
$('#global-sound').addEventListener('click', async () => {
  try { await backgroundSound.toggle(); } catch (error) { toast(error.message); }
});
backgroundSound.start();
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paths = {
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  shuffle: '<path d="m18 3 3 3-3 3M18 15l3 3-3 3M3 6h3c5 0 7 12 12 12h3M3 18h3c2 0 4-3 6-6s4-6 6-6h3"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2"/>',
  gift: '<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8M12 9v12M12 9H8.5A3.5 3.5 0 1 1 12 5.5Zm0 0h3.5A3.5 3.5 0 1 0 12 5.5Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 14 6M4 12a8 8 0 0 0 14 6"/>',
  note: '<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.gift}</svg>`;
const storage = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* App works without local storage. */ } }
};
let names = [];
let route = null;
let generation = 0;
let pollTimer;
let toastTimer;
let identity = null;
let eventData = null;
let currentResult = null;
let cancelDelivery = () => {};

async function api(action, values = {}) {
  const response = await fetch('/api/draw', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...values }), cache: 'no-store', signal: AbortSignal.timeout(25000) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Please try again in a moment.');
  return data;
}
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 4000);
}
function dialog(content) { $('#dialog-content').innerHTML = content; $('#info-dialog').showModal(); }
$('#close-dialog').addEventListener('click', () => $('#info-dialog').close());
$('#info-dialog').addEventListener('click', event => { if (event.target === $('#info-dialog')) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.target.close(); } });
async function copy(value, message = 'Copied. A little joy, ready to share!') {
  try { await navigator.clipboard.writeText(value); toast(message); }
  catch { dialog(`<h2>Your link, ready to share.</h2><p>Copy the link below and send it privately.</p><textarea class="copy-fallback" rows="4" readonly aria-label="Link to copy">${escape(value)}</textarea>`); $('.copy-fallback').select(); }
}
function saveCircle(title, type, link) {
  const circles = storage.get('merry-circles', []).filter(c => c.link !== link);
  circles.unshift({ title, type, link, saved: Date.now() });
  storage.set('merry-circles', circles.slice(0, 30));
}
const groupHash = (id, key) => `#join/${id}/${key}`;
const absoluteLink = hash => `${location.origin}/${hash}`;
function busy(button, message) { button.disabled = true; button.dataset.oldHtml = button.innerHTML; button.innerHTML = `${escape(message)} <span aria-hidden="true">✧</span>`; }
function unbusy(button) { if (!button.isConnected) return; button.disabled = false; button.innerHTML = button.dataset.oldHtml; }
function errorAt(id, error) { const element = $(id); if (element) { element.textContent = error.message || 'Something went wrong. Please try again.'; element.hidden = false; } }
function formatDate(date) { if (!date) return ''; return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); }
const envelope = () => '<div class="envelope-art" aria-hidden="true"><span class="envelope-star one">✧</span><span class="envelope-star two">✦</span></div>';
function metadata(data) { return `<div class="event-meta">${data.budget ? `<span>${icon('gift')}${escape(data.budget)} gift budget</span>` : ''}${data.date ? `<span>${icon('calendar')}${escape(formatDate(data.date))}</span>` : ''}<span>${icon('people')}${data.total} people</span></div>`; }
function progress(joined, total) { const segments = Math.min(total, 40); return `<div class="progress-label"><span>${joined} of ${total} ready</span><span>${total ? Math.round(joined / total * 100) : 0}%</span></div><div class="progress-bar" role="progressbar" aria-label="People ready for the draw" aria-valuenow="${joined}" aria-valuemin="0" aria-valuemax="${total}">${Array.from({ length: segments }, (_, i) => `<span${i / segments >= joined / total ? ' class="pending"' : ''}></span>`).join('')}</div>`; }

function renderHome() {
  const draft = storage.get('merry-draft', {});
  names = Array.isArray(draft.names) ? draft.names.filter(n => typeof n === 'string').slice(0, 1000) : [];
  view.innerHTML = `
    <section class="hero wrap" aria-labelledby="hero-title">
      <div class="hero-copy"><div class="eyebrow">LET THE MERRY MYSTERY BEGIN</div><h1 id="hero-title">A little mystery.<br>A lot of <em>Christmas.</em></h1><p class="hero-description">Your favorite people. One secret Christmas friend.<br>Santa has a special letter for each of you.<br>Open yours and let the magic begin.</p><div class="hero-badges"><span>${icon('shuffle')} Fair & random</span><span>${icon('lock')} Truly personal</span><span>${icon('gift')} Free little joy</span></div><a href="#santa-preview" class="santa-preview-link">${icon('mail')} Preview Santa’s delivery <span aria-hidden="true">↗</span></a></div>
      <div class="hero-art"><span class="season-tag">THE SEASON OF LITTLE SURPRISES</span><img src="/christmas-tree.png" width="1024" height="1024" alt="A handmade evergreen Christmas tree with gold stars, wrapped gifts, and a secret letter"><span class="art-note">a surprise for everyone<span aria-hidden="true">↶</span></span></div>
    </section>
    <section class="builder-area wrap" id="create-draw" aria-labelledby="create-title"><div class="builder-grid">
      <form id="create-form" class="builder-card"><div class="card-heading"><div><h2 id="create-title">Let’s make some merry.</h2><p>Start your circle. We’ll take care of the mystery.</p></div><span class="icon-bubble">${icon('people')}</span></div>
        <label class="form-label" for="circle-title">Give your circle a name <span class="label-optional">Make it yours</span></label><input class="field" id="circle-title" name="title" maxlength="80" placeholder="e.g. The very merry crew" value="${escape(draft.title || '')}">
        <label class="form-label" for="person-name">Who’s in the circle? <span class="label-optional">Optional · add now or later</span> <span class="names-count" id="names-count">${names.length}/1,000</span></label><div class="field-row"><input class="field" id="person-name" maxlength="61000" placeholder="Type a name, then press enter" autocomplete="off" aria-describedby="names-help names-error"><button class="add-button" type="button" id="add-name" aria-label="Add person">${icon('plus')}</button></div><p class="helper" id="names-help">Add people now or create your circle first and add them later, until you draw. You’ll need 3 to 1,000 people for the draw. Paste a list from a spreadsheet, too.</p><div class="inline-error" id="names-error" role="alert"></div><div class="names" id="names-list" aria-live="polite"></div>
        <div class="two-fields"><div><label class="form-label" for="budget">Gift budget <span class="label-optional">Optional</span></label><input class="field" id="budget" name="budget" maxlength="40" placeholder="e.g. ₹500 or $20" value="${escape(draft.budget || '')}"></div><div><label class="form-label" for="exchange-date">Exchange date <span class="label-optional">Optional</span></label><input class="field" id="exchange-date" name="date" type="date" aria-label="Gift exchange date" value="${escape(draft.date || '')}"></div></div>
        <button type="button" class="details-toggle" id="toggle-note" aria-expanded="${Boolean(draft.message)}" aria-controls="note-field">${icon('plus')} Add a little note for your circle</button><div id="note-field" ${draft.message ? '' : 'hidden'}><label for="circle-note" class="form-label">Your festive note <span class="label-optional">Optional</span></label><textarea id="circle-note" class="field" name="message" maxlength="300" rows="3" placeholder="Homemade gifts, silly sweaters, and lots of love welcome.">${escape(draft.message || '')}</textarea></div>
        <div id="create-error" class="error-message" role="alert" hidden></div><div class="form-bottom"><button class="button button-primary" type="submit" id="create-button">Create my Christmas circle ${icon('arrow')}</button><div class="micro-note">${icon('lock')} No accounts. No emails. Just a little Christmas magic.</div></div>
      </form>
      <aside class="preview-card"><div class="preview-label"><span aria-hidden="true">✧</span> ONE LINK. ALL YOUR FAVORITE PEOPLE.</div><h2>The best gifts<br>come with<br><em>a little mystery.</em></h2><p>One group link to share with everyone.<br>Each person enters their own name.<br>Their Christmas friend stays their secret.</p>${envelope()}<div class="preview-checks"><span>${icon('check')} No one ever picks their own name</span><span>${icon('check')} Every person gives and receives once</span><span>${icon('check')} A surprise for the organizer, too</span></div></aside>
    </div><p class="builder-footnote">For family, friends, teams, and every kind of Christmas crew. <span aria-hidden="true">♡</span></p></section>`;
  renderNames();
  const saveDraft = () => storage.set('merry-draft', { names, title: $('#circle-title').value, budget: $('#budget').value, date: $('#exchange-date').value, message: $('#circle-note').value });
  const addNames = () => {
    const input = $('#person-name');
    const additions = input.value.split(/[,;\n\r\t]+/).map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
    if (!additions.length) { input.focus(); return true; }
    const normalize = s => s.normalize('NFKC').toLocaleLowerCase('en-US');
    const known = new Set(names.map(normalize));
    if (additions.some(n => n.length > 60)) { $('#names-error').textContent = 'Keep each name under 60 characters.'; input.focus(); return false; }
    const unique = additions.filter(n => { if (known.has(normalize(n))) return false; known.add(normalize(n)); return true; });
    if (names.length + unique.length > 1000) { $('#names-error').textContent = 'One circle can have up to 1,000 people.'; return false; }
    names.push(...unique); input.value = ''; $('#names-error').textContent = unique.length < additions.length ? 'Already-added names were skipped. Use a surname for people with the same first name.' : ''; renderNames(); saveDraft(); input.focus(); return true;
  };
  $('#add-name').addEventListener('click', addNames);
  $('#person-name').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addNames(); } });
  $('#person-name').addEventListener('paste', e => { const pasted = e.clipboardData?.getData('text'); if (pasted && /[,;\n\r\t]/.test(pasted)) { e.preventDefault(); e.target.value = pasted; addNames(); } });
  $('#names-list').addEventListener('click', e => { const button = e.target.closest('[data-remove]'); if (button) { names.splice(Number(button.dataset.remove), 1); renderNames(); saveDraft(); } });
  $('#create-form').addEventListener('input', saveDraft);
  $('#toggle-note').addEventListener('click', () => { const field = $('#note-field'); field.hidden = !field.hidden; $('#toggle-note').setAttribute('aria-expanded', String(!field.hidden)); if (!field.hidden) $('#circle-note').focus(); });
  $('#create-form').addEventListener('submit', async e => {
    e.preventDefault(); if (!addNames()) return;
    const button = $('#create-button'); busy(button, 'Gathering a little magic…'); $('#create-error').hidden = true;
    try {
      const data = await api('create', { names, title: $('#circle-title').value, budget: $('#budget').value, date: $('#exchange-date').value, message: $('#circle-note').value });
      const hash = `#manage/${data.id}/${data.adminKey}`;
      saveCircle($('#circle-title').value || 'Our Christmas circle', 'Organizer', hash);
      storage.set('merry-draft', {});
      location.hash = hash;
    } catch (error) { errorAt('#create-error', error); unbusy(button); }
  });
}
function renderNames() {
  $('#names-count').textContent = `${names.length}/1,000`;
  $('#names-list').innerHTML = names.length ? names.map((name, i) => `<span class="name-chip"><span class="mini-avatar" aria-hidden="true">${escape(Array.from(name)[0])}</span>${escape(name)}<button class="chip-remove" type="button" data-remove="${i}" aria-label="Remove ${escape(name)}">×</button></span>`).join('') : `<span class="empty-names">${icon('people')} Your merry little crew will appear here.</span>`;
}

function renderAdmin(data) {
  const context = { ...route };
  const allReady = data.total >= 3 && data.joined === data.total;
  const sharedHash = groupHash(data.id, data.sharedKey);
  const sharedLink = absoluteLink(sharedHash);
  const previousSearch = $('#crew-search')?.value || '';
  const pendingNames = $('#more-names')?.value || '';
  const editingNames = document.activeElement?.id === 'more-names';
  view.innerHTML = `<section class="dashboard wrap"><a href="/" class="back-link">← Back to the Christmas corner</a><div class="dashboard-intro"><div><div class="eyebrow">YOUR MERRY LITTLE CIRCLE</div><h1>${escape(data.title)}</h1><p>${data.drawn ? 'The names are drawn, and the secrets are sealed. Everyone can use the same group link to unwrap their friend.' : 'One link for the whole circle. Share it in your group, let everyone join, then start the draw.'}</p>${metadata(data)}</div><span class="status-pill ${data.drawn ? 'done' : 'waiting'}">${data.drawn ? '✧ Names drawn' : '◌ Gathering your circle'}</span></div>
      <div class="shared-link-card"><div><div class="eyebrow">ONE LINK FOR EVERYONE</div><h2>Your whole circle. One invitation.</h2><p>Send this link to your WhatsApp group, team chat, or anyone taking part. Each person enters their own name.</p></div><div class="field-row"><input class="field shared-link-input" aria-label="Shared group invitation link" readonly value="${escape(sharedLink)}"><button class="button button-primary" id="copy-group">${icon('copy')} Copy group link</button></div></div>
      <div class="manage-notice">${icon('lock')}<span><strong>Keep this organizer page to yourself.</strong> Share the group link above. Everyone uses that same link to join and return for their result. Circles expire after 90 days.</span></div>
      <div class="builder-grid"><div class="builder-card"><div class="card-heading"><div><h2>The merry crew</h2><p>${data.joined} of ${data.total} people are ready. No individual links to send.</p></div><span class="icon-bubble">${icon('people')}</span></div>${data.drawn ? '<p class="helper">The draw is complete. The participant list is closed.</p>' : `<form id="add-people-form"><label class="form-label" for="more-names">Add people to your circle</label><textarea class="field" id="more-names" maxlength="61000" rows="3" placeholder="Type a name or paste a list" aria-describedby="add-people-help" required>${escape(pendingNames)}</textarea><p class="helper" id="add-people-help">Keep adding people until you draw. Separate names with commas, tabs, or new lines. Up to 1,000 people total.</p><div class="error-message" id="add-people-error" role="alert" hidden></div><button class="button button-outline" type="submit" id="add-people-button">${icon('plus')} Add people</button></form>`}<label class="sr-only" for="crew-search">Search participants</label><input id="crew-search" class="field" type="search" placeholder="Find a person by name…" value="${escape(previousSearch)}"><div class="member-list" id="crew-list"></div><button id="show-more-crew" class="text-link" type="button" hidden>Show more people</button><div class="dashboard-tools"><button class="button button-outline" id="copy-admin">${icon('copy')} Save organizer link</button><button class="button button-outline" id="refresh-admin">${icon('refresh')} Refresh status</button></div><p class="helper">Everyone sets their own passphrase. Before drawing, check that people have joined under their own names.</p></div>
      <aside class="preview-card"><div class="preview-label"><span aria-hidden="true">✧</span> ${data.drawn ? 'THE SECRETS ARE SEALED' : 'A LITTLE SUSPENSE, A LOT OF JOY'}</div><h2>${data.drawn ? 'Everyone has<br><em>a little secret.</em>' : allReady ? 'The circle is ready.<br><em>Let’s make magic.</em>' : 'Good things<br>come to<br><em>those who wait.</em>'}</h2><p>${data.drawn ? 'Everyone returns through the same group link, selects their name, and unlocks their Christmas friend with their own passphrase.' : 'Share one group link. Everyone finds their name and sets a passphrase. Then one fair draw gives every person a Christmas friend.'}</p>${progress(data.joined, data.total)}<div id="draw-error" class="error-message" role="alert" hidden></div>${data.drawn ? '' : `<button class="button button-white" id="start-draw" ${allReady ? '' : 'disabled'}>Draw Christmas friends ${icon('shuffle')}</button><p class="helper">${allReady ? 'One draw. No redraws. Your own result stays a surprise, too.' : data.total < 3 ? 'Add at least 3 people to start your draw.' : `Waiting for ${data.total - data.joined} ${data.total - data.joined === 1 ? 'person' : 'people'} to join.`}</p>`}<a href="${sharedHash}" class="button ${data.drawn ? 'button-white' : 'button-outline'}" id="my-invite">${data.drawn ? 'Find my Christmas friend' : 'Join the circle myself'} ${icon('arrow')}</a><div class="preview-checks"><span>${icon('lock')} Your dashboard never shows matches</span><span>${icon('shuffle')} No self-picks. No duplicate recipients.</span></div></aside></div>${data.message ? `<p class="circle-message">“${escape(data.message)}”</p>` : ''}<p class="reload-note">This page checks for updates automatically. Your organizer link is also saved in this browser.</p></section>`;
  let visible = 60;
  const renderCrew = () => {
    const query = $('#crew-search').value.trim().toLocaleLowerCase();
    const filtered = data.members.filter(m => m.name.toLocaleLowerCase().includes(query));
    $('#crew-list').innerHTML = filtered.slice(0, visible).map(m => `<div class="member-row"><span class="member-avatar" aria-hidden="true">${escape(Array.from(m.name)[0])}</span><div class="member-info"><strong>${escape(m.name)}</strong><small>${m.opened ? 'Result unlocked' : m.joined ? data.drawn ? 'Ready to unwrap' : 'Secured & ready' : 'Waiting to join'}</small></div><span class="status-pill ${m.joined ? 'done' : 'waiting'}">${m.joined ? '✓ Ready' : 'Not joined'}</span>${data.drawn ? '' : `<button type="button" class="text-link" data-remove-member="${m.id}" aria-label="Remove ${escape(m.name)}">Remove</button>`}</div>`).join('') || `<p class="helper">${data.total ? 'No matching names. Try another spelling.' : 'Your circle is created. Add your first people above.'}</p>`;
    $('#show-more-crew').hidden = filtered.length <= visible;
    $('#show-more-crew').textContent = `Show more people (${Math.min(visible, filtered.length)} of ${filtered.length})`;
  };
  renderCrew();
  $('#crew-list').addEventListener('click', event => {
    const removeButton = event.target.closest('[data-remove-member]');
    if (!removeButton) return;
    const member = data.members.find(m => m.id === removeButton.dataset.removeMember);
    dialog(`<h2>Remove ${escape(member.name)}?</h2><p>They will be left out of the draw.${member.joined ? ' They have already joined. Adding them again means they will need to join again.' : ''}</p><button type="button" id="confirm-remove" class="button button-primary">Remove person</button><div class="error-message" id="remove-error" role="alert" hidden></div>`);
    $('#confirm-remove').addEventListener('click', async () => {
      const button = $('#confirm-remove'); busy(button, 'Removing…');
      try {
        await api('removeMember', { ...context, memberId: member.id });
        const updated = await api('admin', context);
        $('#info-dialog').close();
        if (location.hash === context.hash) { eventData = updated; renderAdmin(updated); toast(`${member.name} was removed from the circle.`); }
      } catch (error) { errorAt('#remove-error', error); unbusy(button); }
    });
  });
  if (editingNames) $('#more-names')?.focus();
  $('#add-people-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const additions = $('#more-names').value.split(/[,;\n\r\t]+/).map(name => name.trim().replace(/\s+/g, ' ')).filter(Boolean);
    const button = $('#add-people-button');
    busy(button, 'Adding people…'); $('#add-people-error').hidden = true;
    try {
      const result = await api('addMembers', { ...context, names: additions });
      if (location.hash !== context.hash) return;
      $('#more-names').value = '';
      const updated = await api('admin', context);
      if (location.hash === context.hash) { eventData = updated; renderAdmin(updated); toast(`Added ${result.added} ${result.added === 1 ? 'person' : 'people'}. Share the same group link with them.`); }
    } catch (error) { errorAt('#add-people-error', error); unbusy(button); }
  });
  $('#crew-search').addEventListener('input', () => { visible = 60; renderCrew(); });
  $('#show-more-crew').addEventListener('click', () => { visible += 100; renderCrew(); });
  $('#copy-group').addEventListener('click', () => copy(sharedLink, 'Group link copied. Send this same link to everyone!'));
  $('.shared-link-input').addEventListener('click', e => e.target.select());
  $('#copy-admin').addEventListener('click', () => copy(absoluteLink(location.hash), 'Organizer link copied. Keep this one to yourself.'));
  $('#refresh-admin').addEventListener('click', async () => { try { busy($('#refresh-admin'), 'Refreshing…'); const updated = await api('admin', context); if (location.hash === context.hash) { eventData = updated; renderAdmin(updated); toast('Your circle is up to date.'); } } catch (error) { toast(error.message); unbusy($('#refresh-admin')); } });
  $('#start-draw')?.addEventListener('click', () => {
    dialog(`<h2>Ready for a little mystery?</h2><p>All ${data.total} people have joined. This will make one permanent, random draw. Everyone gives once, receives once, and never picks themselves.</p><p>Matches cannot be reset. Everyone uses the same group link and their own passphrase to see their result.</p><button id="confirm-draw" class="button button-primary">Yes, draw the Christmas friends ${icon('shuffle')}</button><div class="error-message" id="confirm-draw-error" role="alert" hidden></div>`);
    $('#confirm-draw').addEventListener('click', async () => { const button = $('#confirm-draw'); busy(button, 'Sealing the secrets…'); try { await api('draw', context); $('#info-dialog').close(); if (location.hash === context.hash) { const updated = await api('admin', context); eventData = updated; renderAdmin(updated); celebrate(); toast('The names are drawn. Let the surprises begin!'); } } catch (error) { errorAt('#confirm-draw-error', error); unbusy(button); } });
  });
}

function renderChooseName(data) {
  const context = { ...route };
  const previousName = $('#join-name')?.value || '';
  const editingName = document.activeElement?.id === 'join-name';
  view.innerHTML = `<section class="join-shell"><div class="invite-top"><div class="eyebrow">ONE CIRCLE. A THOUSAND LITTLE SURPRISES.</div><h1>${escape(data.title)}</h1><p>You’re invited to a little Christmas magic.</p>${metadata(data)}</div><div class="builder-card"><div class="invite-decoration">${icon('people')}</div><div class="join-heading"><h2>First, what’s your name?</h2><p>Everyone uses this same link.<br>Enter your name to find your place in the circle.</p></div><form id="choose-name-form"><label class="form-label" for="join-name">Your name</label><input id="join-name" class="field" type="search" autocomplete="name" maxlength="60" required placeholder="Start typing your name…" aria-describedby="join-name-help" aria-controls="name-matches"><p class="helper" id="join-name-help">Use the name your organizer added. Only choose your own name.</p><div id="name-matches" class="name-matches" aria-live="polite"></div><div class="error-message" id="choose-name-error" role="alert" hidden></div><div class="form-bottom"><button id="choose-name-button" class="button button-primary" type="submit">Continue with my name ${icon('arrow')}</button></div></form><div class="notice">${data.drawn ? 'Already joined? Choose your name, then enter your own passphrase to reveal your friend.' : 'Next, choose a passphrase only you know. Your result stays private even though the group link is shared.'}</div></div>${data.message ? `<p class="circle-message">“${escape(data.message)}”</p>` : ''}<p class="participant-footer">One link to join. The same link to return. A secret that’s only yours.</p></section>`;
  const normalized = value => value.trim().normalize('NFKC').toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
  const choose = async member => {
    const button = $('#choose-name-button'); busy(button, 'Finding your little surprise…'); $('#choose-name-error').hidden = true;
    try {
      const memberContext = { ...context, memberId: member.id };
      const selected = await api('member', memberContext);
      if (location.hash === context.hash) { route = memberContext; eventData = selected; identity = null; currentResult = null; renderMember(selected); }
    } catch (error) { errorAt('#choose-name-error', error); unbusy(button); }
  };
  $('#join-name').addEventListener('input', () => {
    $('#choose-name-error').hidden = true;
    const query = normalized($('#join-name').value);
    const matches = query ? data.members.filter(m => normalized(m.name).includes(query)) : [];
    $('#name-matches').innerHTML = query ? matches.slice(0, 8).map(m => `<button class="name-match" type="button" data-choose-member="${m.id}"><span>${escape(m.name)}</span><small>${m.joined ? 'Unlock my entry' : 'This is me'} →</small></button>`).join('') + (matches.length > 8 ? '<p class="helper">Keep typing to narrow down your name.</p>' : !matches.length ? '<p class="helper">No matching name yet. Check the spelling or ask your organizer.</p>' : '') : '';
  });
  $('#name-matches').addEventListener('click', event => { const button = event.target.closest('[data-choose-member]'); if (button && !$('#choose-name-button').disabled) choose(data.members.find(m => m.id === button.dataset.chooseMember)); });
  $('#choose-name-form').addEventListener('submit', event => { event.preventDefault(); const member = data.members.find(m => normalized(m.name) === normalized($('#join-name').value)); if (!member) return errorAt('#choose-name-error', new Error('Enter your full name as added by the organizer, or choose your name above.')); choose(member); });
  $('#join-name').value = previousName;
  $('#join-name').dispatchEvent(new Event('input'));
  if (editingName) $('#join-name').focus();
}

function inviteFrame(data, body) {
  view.innerHTML = `<section class="join-shell">${route.type === 'join' ? '<button class="back-link change-name" type="button" id="change-member">← Back to name selection</button>' : ''}<div class="invite-top"><div class="eyebrow">YOUR PLACE IN A LITTLE CHRISTMAS MAGIC</div><h1>${escape(data.title)}</h1><p>${escape(data.member.name)}, there’s a little Christmas mystery waiting for you.</p>${metadata(data)}</div><div class="builder-card">${body}</div>${data.message ? `<p class="circle-message">“${escape(data.message)}”</p>` : ''}<p class="participant-footer">${icon('lock')} One shared link. Your own passphrase. Your little secret.</p></section>`;
  $('#change-member')?.addEventListener('click', navigate);
}
function renderMember(data) {
  if (!data.member.joined) return renderClaim(data);
  if (!data.drawn) return renderWaiting(data);
  if (currentResult) return renderResult(data, currentResult);
  if (identity) return renderGift(data);
  renderUnlock(data);
}
function passwordField(id, label, autocomplete = 'new-password') { return `<label class="form-label" for="${id}">${label}</label><div class="password-wrap"><input class="field" id="${id}" type="password" autocomplete="${autocomplete}" minlength="5" maxlength="200" required placeholder="Your secret passphrase"><button type="button" class="password-toggle" data-password="${id}" aria-label="Show passphrase" aria-pressed="false">${icon('eye')}</button></div>`; }
function attachPasswordToggles() { for (const button of view.querySelectorAll('[data-password]')) button.addEventListener('click', () => { const input = document.getElementById(button.dataset.password); const show = input.type === 'password'; input.type = show ? 'text' : 'password'; button.setAttribute('aria-label', show ? 'Hide passphrase' : 'Show passphrase'); button.setAttribute('aria-pressed', String(show)); }); }
function renderClaim(data) {
  const context = { ...route };
  inviteFrame(data, `<div class="invite-decoration">${icon('mail')}</div><div class="join-heading"><h2>Hello, ${escape(data.member.name)}.</h2><p>Make your place in the circle yours.<br>Your passphrase keeps the surprise for your eyes only.</p></div><form id="claim-form"><label class="form-label" for="confirm-name">Your name in the circle</label><input class="field" id="confirm-name" maxlength="60" required autocomplete="name" ${context.type === 'join' ? `value="${escape(data.member.name)}" readonly` : ''} placeholder="Type ${escape(data.member.name)}" aria-describedby="name-note"><p class="helper" id="name-note">Only secure this entry if you are ${escape(data.member.name)}.</p>${passwordField('new-passphrase', 'Choose your secret passphrase')}<p class="helper">Use at least 5 characters. Keep it private, even from the organizer.</p>${passwordField('repeat-passphrase', 'One more time, just to be sure')}<label class="checkbox-label"><input type="checkbox" id="saved-passphrase" required><span>I’ve saved my passphrase somewhere safe. I understand it cannot be recovered or reset.</span></label><div class="error-message" id="claim-error" role="alert" hidden></div><button class="button button-primary" id="claim-button" type="submit">Join the Christmas circle ${icon('lock')}</button></form><div class="notice">Keep your passphrase safe. When it’s time to reveal your friend, open the same group link and enter your name again. There’s no separate personal link to save.</div>`);
  attachPasswordToggles();
  $('#claim-form').addEventListener('submit', async e => {
    e.preventDefault(); $('#claim-error').hidden = true;
    const pass = $('#new-passphrase').value;
    const confirmedName = $('#confirm-name').value;
    if (pass !== $('#repeat-passphrase').value) { errorAt('#claim-error', new Error('Those passphrases don’t match. Please check them.')); return; }
    if (pass.trim().length < 5) { errorAt('#claim-error', new Error('Choose a passphrase with at least 5 characters, excluding leading or trailing spaces.')); return; }
    const normalize = s => s.trim().normalize('NFKC').toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
    if (normalize($('#confirm-name').value) !== normalize(data.member.name)) { errorAt('#claim-error', new Error('Please enter your name as shown on this invitation.')); return; }
    if (!crypto.subtle) { errorAt('#claim-error', new Error('Private invitations need HTTPS. Please open the secure version of this site.')); return; }
    const button = $('#claim-button'); busy(button, 'Wrapping your private key…');
    try {
      const secured = await createIdentity(pass);
      const unlocked = await unlockIdentity(pass, secured.envelope);
      await api('claim', { ...context, name: confirmedName, ...secured });
      saveCircle(data.title, data.member.name, context.hash);
      if (location.hash === context.hash) { identity = unlocked; eventData = await api('member', context); renderMember(eventData); toast('Your invitation is secured. Keep your passphrase safe!'); }
    } catch (error) { errorAt('#claim-error', error); unbusy(button); }
  });
}
function renderWaiting(data) {
  inviteFrame(data, `<div class="wait-state"><div class="eyebrow">ALL WRAPPED UP</div>${envelope()}<h2>You’re in on the magic.</h2><p>You’ve joined, ${escape(data.member.name)}. Once everyone is ready, your organizer will draw the Christmas friends.</p>${progress(data.joined, data.total)}<p>Come back through the same group link, enter your name, and use your passphrase to unwrap your friend.</p><button class="button button-outline" id="refresh-member">Check for Christmas magic ${icon('refresh')}</button><div class="error-message" id="member-error" role="alert" hidden></div><div class="dashboard-tools"><button class="button button-outline" id="save-personal">${icon('copy')} Copy group link</button></div></div>`);
  $('#refresh-member').addEventListener('click', refreshMember);
  $('#save-personal').addEventListener('click', () => copy(absoluteLink(location.hash), 'Group link copied. Everyone can use this same link.'));
}
async function refreshMember() {
  const context = { ...route }; const button = $('#refresh-member'); if (button) busy(button, 'Checking…');
  try { const updated = await api('member', context); if (location.hash === context.hash) { eventData = updated; renderMember(updated); if (!updated.drawn) toast(`${updated.joined} of ${updated.total} people are ready.`); } } catch (error) { errorAt('#member-error', error); if (button) unbusy(button); }
}
function renderUnlock(data) {
  const context = { ...route };
  inviteFrame(data, `<div class="invite-decoration">${icon('mail')}</div><div class="join-heading"><h2>Santa has your letter.</h2><p>The names have been drawn, ${escape(data.member.name)}.<br>Enter your passphrase. Santa will take it from here.</p></div><form id="unlock-form">${passwordField('unlock-passphrase', 'Your secret passphrase', 'current-password')}<p class="helper">The passphrase you chose when you joined this circle.</p><div class="error-message" id="unlock-error" role="alert" hidden></div><div class="form-bottom"><button type="submit" class="button button-primary" id="unlock-button">Let Santa deliver my letter ${icon('mail')}</button></div></form><div class="notice">Your passphrase stays in this browser. The organizer cannot see or recover it.</div>`);
  attachPasswordToggles();
  $('#unlock-form').addEventListener('submit', async e => { e.preventDefault(); $('#unlock-error').hidden = true; const button = $('#unlock-button'); busy(button, 'Unlocking a little magic…'); try { const unlocked = await unlockIdentity($('#unlock-passphrase').value, data.envelope); if (location.hash === context.hash) { identity = unlocked; saveCircle(data.title, data.member.name, context.hash); renderGift(data); } } catch (error) { errorAt('#unlock-error', error); unbusy(button); } });
}
function renderGift(data, options = {}) {
  cancelDelivery();
  const context = { ...route };
  const ticket = generation;
  const preview = Boolean(options.preview);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let active = true;
  let opening = false;
  let arrivalFinished = false;
  let atmosphere;
  let stopCelebration = () => {};
  let unsubscribeSound = () => {};
  const sound = createChristmasSound();
  const timers = [];
  const later = (callback, delay) => { const timer = setTimeout(() => { if (active) callback(); }, delay); timers.push(timer); };
  cancelDelivery = () => { active = false; for (const timer of timers) clearTimeout(timer); stopCelebration(); unsubscribeSound(); atmosphere?.dispose(); sound.dispose(); };
  view.innerHTML = `<section class="santa-experience wrap" aria-labelledby="delivery-title">
    <a class="back-link" href="${preview ? '/' : context.hash}" id="delivery-back">← ${preview ? 'Back to the Christmas corner' : 'Back to my circle'}</a>
    <div class="delivery-intro"><div class="eyebrow">${preview ? 'A LITTLE PEEK AT THE MAGIC' : 'A SPECIAL DELIVERY FROM THE NORTH POLE'}</div><h1 id="delivery-title">Santa has a letter <em>for you.</em></h1><p>${preview ? 'A preview of the moment your circle will experience. Your real friend’s name stays secret until your draw.' : `${escape(data.member.name)}, someone’s Christmas is about to get a little more magical.`}</p></div>
    <div class="north-pole-scene sleigh-journey" id="delivery-scene">
      <div class="aurora-sky" aria-hidden="true"><i></i><i></i><i></i></div><div class="cinematic-vignette" aria-hidden="true"></div>
      <div class="scene-grain" aria-hidden="true"></div><div class="winter-moon" aria-hidden="true"></div>
      <div class="shooting-star" aria-hidden="true"></div>
      <div class="sky-stars" aria-hidden="true">${Array.from({ length: 9 }, () => '<span>✧</span>').join('')}</div>
      <div class="winter-forest" aria-hidden="true">${Array.from({ length: 9 }, () => '<span class="winter-pine"></span>').join('')}</div>
      <div class="little-winter-village" aria-hidden="true">${Array.from({ length: 3 }, () => '<span class="winter-cottage"><i class="cottage-roof"></i><i class="cottage-chimney"></i><i class="cottage-window"></i><i class="cottage-door"></i></span>').join('')}</div>
      <div class="snow-hill snow-hill-back" aria-hidden="true"></div><div class="snow-hill snow-hill-front" aria-hidden="true"></div>
      <div class="falling-snow" aria-hidden="true">${Array.from({ length: 24 }, () => '<i></i>').join('')}</div>
      <div class="north-pole-postmark" aria-hidden="true"><span>THE NORTH POLE</span><strong>✧</strong><span>SECRET POST OFFICE</span></div>
      <div class="moon-departure-glow" aria-hidden="true"></div>
      <div class="sleigh-landing-shadow" aria-hidden="true"></div>
      <div class="sleigh-flight" id="sleigh-flight"><div class="sleigh-comet-tail" aria-hidden="true"><span>✧</span><span>✦</span><span>✧</span><span>✦</span><span>✧</span></div><div class="sleigh-vehicle">${animatedSleigh()}</div></div>
      <div class="landing-snow-puff" aria-hidden="true">${Array.from({ length: 7 }, () => '<i></i>').join('')}</div>
      <div class="santa-courier" id="santa-courier"><div class="santa-ground-shadow" aria-hidden="true"></div>${animatedSanta()}</div>
      <div class="santa-speech" id="santa-speech" aria-hidden="true">Ho ho ho! A little magic for you.</div>
      <div class="delivery-trail" aria-hidden="true"><span>✧</span><span>✦</span><span>✧</span></div>
      <div class="letter-magic-halo" aria-hidden="true"></div><div class="letter-light-rays" aria-hidden="true"></div>
      <canvas class="christmas-magic-canvas" aria-hidden="true"></canvas>
      <div class="delivery-envelope" id="delivery-envelope">
        <div class="envelope-back" aria-hidden="true"></div>
        <article class="letter-paper" id="christmas-letter" aria-label="Your Christmas letter" tabindex="-1"><div class="letter-paper-inner"><div class="letter-stationery" aria-hidden="true"><span>✧</span> A MERRY LITTLE SECRET <span>✧</span></div><div class="letter-content" id="letter-content" hidden><p class="letter-salutation">Dear ${escape(data.member.name)},</p><p class="letter-announcement">Your Christmas friend is</p><h2 class="letter-recipient" id="letter-recipient"></h2><p class="letter-message" id="letter-message">A thoughtful gift. A little kindness.<br>A Christmas they’ll remember.</p>${data.budget || data.date ? `<div class="letter-gift-details">${data.budget ? `<span>${icon('gift')} ${escape(data.budget)}</span>` : ''}${data.date ? `<span>${icon('calendar')} ${escape(formatDate(data.date))}</span>` : ''}</div>` : ''}<div class="letter-signature"><span>Keep the magic a secret.</span><em>With love, Santa <span aria-hidden="true">♡</span></em></div></div></div></article>
        <div class="envelope-pocket" aria-hidden="true"></div><div class="envelope-fold-left" aria-hidden="true"></div><div class="envelope-fold-right" aria-hidden="true"></div><div class="envelope-flap" aria-hidden="true"></div>
        <div class="envelope-address" aria-hidden="true"><span>For ${escape(data.member.name)}</span><small>A CHRISTMAS SECRET, JUST FOR YOU</small></div><button class="letter-wax-seal" id="seal-open" type="button" aria-label="Break the wax seal and open Santa’s letter" disabled><span aria-hidden="true">✧</span></button>
      </div>
      <span class="seal-whisper" aria-hidden="true">Go on, break the seal <em>↶</em></span>
      <button class="scene-sound-button" id="scene-sound" type="button" data-sound-toggle aria-pressed="${sound.playing}" aria-label="Play or mute Jingle Bells"><span aria-hidden="true">♪</span> ${sound.playing ? 'Music on' : 'Tap to play music'}</button>
      <div class="scene-caption" id="scene-caption" role="status">Look up… Santa is coming from the moon.</div>
    </div>
    <div class="delivery-chapters" aria-label="Christmas delivery progress"><span class="active" id="chapter-arrival"><b>01</b> A moonlit arrival</span><i aria-hidden="true"></i><span id="chapter-letter"><b>02</b> Santa’s delivery</span><i aria-hidden="true"></i><span id="chapter-secret"><b>03</b> Your little secret</span></div>
    <div class="delivery-controls"><div id="reveal-error" class="error-message" role="alert" hidden></div><button class="button button-primary delivery-open-button" id="reveal-button" type="button" disabled>Santa is flying in… ${icon('mail')}</button><button class="skip-arrival text-link" id="skip-arrival" type="button">Skip to my letter ↗</button><div id="letter-after-actions" hidden><button class="button button-outline" id="hide-result" type="button">${preview ? 'Watch Santa arrive again' : 'Tuck my secret away'} ${icon(preview ? 'refresh' : 'lock')}</button>${preview ? '<a href="#create-draw" class="button button-primary">Create my Christmas circle ↗</a>' : ''}</div><p class="delivery-privacy-note">${icon('lock')} ${preview ? 'This is a design preview. No draw is created and no real result is shown.' : 'Just for your eyes. Make sure nobody is peeking.'}</p></div>
  </section>`;
  const scene = $('#delivery-scene');
  atmosphere = createChristmasAtmosphere(scene, { reducedMotion });
  const button = $('#reveal-button');
  const seal = $('#seal-open');
  unsubscribeSound = sound.subscribe((enabled, playing, error) => {
    if (active && scene.isConnected) updateSoundControl($('#scene-sound'), enabled, playing, error);
  });
  $('#scene-sound').addEventListener('click', async () => {
    try {
      await sound.toggle();
    } catch (error) { if (active) toast(error.message); }
  });
  const belongsHere = () => active && scene.isConnected && generation === ticket && location.hash === context.hash;
  const finishOpening = recipient => {
    if (!belongsHere()) return;
    if (!preview) currentResult = recipient;
    $('#letter-recipient').textContent = recipient.name;
    if (preview) $('#letter-message').innerHTML = 'Your real friend’s name appears here<br>after your circle draws its names.';
    $('#letter-content').hidden = false;
    scene.classList.add('is-opening');
    atmosphere.burst('letter');
    sound.cue('reveal');
    $('#scene-caption').textContent = 'Some secrets are made to be treasured.';
    $('#chapter-secret').classList.add('active');
    button.hidden = true;
    later(() => {
      scene.classList.add('is-revealed');
      atmosphere.burst('reveal');
      $('#letter-after-actions').hidden = false;
      $('#christmas-letter').focus({ preventScroll: true });
      stopCelebration = celebrate({ continuous: true });
    }, reducedMotion ? 0 : 1550);
  };
  const openLetter = async () => {
    if (opening || button.disabled || !belongsHere()) return;
    opening = true; busy(button, 'Opening Santa’s letter…'); seal.disabled = true;
    try {
      let recipient;
      if (preview) recipient = { name: 'Your friend’s name' };
      else if (options.recipient) recipient = options.recipient;
      else {
        const result = await api('reveal', { ...context, auth: identity.auth });
        recipient = await decryptResult(result.ciphertext, identity.privateKey);
      }
      finishOpening(recipient);
    } catch (error) {
      if (!belongsHere()) return;
      opening = false; errorAt('#reveal-error', error); unbusy(button); seal.disabled = false;
      $('#scene-caption').textContent = 'Your letter is safe. Try opening it again.';
    }
  };
  button.addEventListener('click', openLetter);
  seal.addEventListener('click', openLetter);
  $('#hide-result').addEventListener('click', () => {
    cancelDelivery();
    if (preview) return renderGift(data, { preview: true });
    identity = null; currentResult = null; renderUnlock(data); toast('Your little secret is safely tucked away.');
  });
  if (!preview) $('#delivery-back').addEventListener('click', event => { event.preventDefault(); navigate(); });
  const finishArrival = (skip = false) => {
    if (!belongsHere() || arrivalFinished) return;
    arrivalFinished = true;
    if (skip) { scene.classList.add('is-skipped'); for (const timer of timers) clearTimeout(timer); }
    scene.classList.add('has-landed', 'is-greeting', 'is-giving', 'is-delivered');
    $('#scene-caption').textContent = `A special letter for ${data.member.name}. Go on, break the seal.`;
    $('#chapter-letter').classList.add('active');
    $('#skip-arrival').hidden = true;
    button.disabled = false; seal.disabled = false;
    button.innerHTML = `Open Santa’s letter ${icon('mail')}`;
    if (options.recipient) openLetter();
  };
  $('#skip-arrival').addEventListener('click', () => finishArrival(true));
  const arrive = () => {
    if (!belongsHere()) return;
    if (reducedMotion) { finishArrival(true); return; }
    scene.classList.add('is-arriving');
    later(() => {
      if (arrivalFinished) return;
      $('#scene-caption').textContent = 'Through the stars, with one very special delivery…';
    }, 1700);
    later(() => {
      if (arrivalFinished) return;
      scene.classList.add('has-landed');
      atmosphere.burst('landing');
      sound.cue('landing');
      $('#scene-caption').textContent = 'A soft landing. A friendly wave. A little Christmas magic.';
      button.innerHTML = `Santa has your letter… ${icon('mail')}`;
    }, 4400);
    later(() => { if (!arrivalFinished) scene.classList.add('is-greeting'); }, 5350);
    later(() => {
      if (arrivalFinished) return;
      scene.classList.add('is-giving');
      $('#santa-speech').textContent = 'For you. And only you. Ho ho ho!';
      sound.cue('letter');
      $('#scene-caption').textContent = `Santa has brought a letter just for ${data.member.name}.`;
    }, 6100);
    later(() => finishArrival(), 7550);
  };
  arrive();
}
function renderResult(data, recipient) { renderGift(data, { recipient }); }
function celebrate({ continuous = false } = {}) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const container = document.createElement('div'); container.className = `christmas-celebration${continuous ? ' continuous' : ''}`; container.setAttribute('aria-hidden', 'true');
  const colors = ['#e9bf6a', '#d68b84', '#8abbb0', '#c2a0d0', '#9cb87b', '#e9ddd0', '#a1bfd4'];
  const shapes = ['✦', '✧', '❄', '✦', '❅', '✧'];
  for (let i = 0; i < 76; i++) {
    const star = document.createElement('span');
    star.className = i % 3 === 0 ? 'celebration-snowflake' : 'celebration-star';
    star.textContent = shapes[i % shapes.length];
    star.style.left = `${Math.random() * 100}%`;
    star.style.fontSize = `${8 + Math.random() * 9}px`;
    star.style.color = colors[i % colors.length];
    star.style.animationDelay = `${Math.random() * .9}s`;
    star.style.animationDuration = `${3.6 + Math.random() * 2}s`;
    star.style.setProperty('--drift', `${-70 + Math.random() * 140}px`);
    star.style.setProperty('--twirl', `${-140 + Math.random() * 280}deg`);
    container.append(star);
  }
  document.body.append(container);
  const removal = continuous ? null : setTimeout(() => container.remove(), 7000);
  return () => { if (removal !== null) clearTimeout(removal); container.remove(); };
}

async function navigate() {
  cancelDelivery();
  const ticket = ++generation;
  clearInterval(pollTimer); identity = null; currentResult = null; eventData = null;
  const parts = location.hash.slice(1).split('/');
  if (parts[0] === 'santa-preview') {
    route = { type: 'preview', hash: location.hash };
    document.title = 'Santa’s Special Delivery — Merry Little Secret';
    renderGift({ title: 'Santa’s special delivery', member: { name: 'you' }, budget: '', date: '' }, { preview: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  if (!['manage', 'invite', 'join'].includes(parts[0])) { route = null; document.title = 'Merry Little Secret — Your Christmas friend draw'; renderHome(); if (parts[0]) requestAnimationFrame(() => document.getElementById(parts[0])?.scrollIntoView()); return; }
  route = { type: parts[0], id: parts[1], memberId: parts[0] === 'invite' ? parts[2] : undefined, key: parts[0] === 'invite' ? parts[3] : parts[2], hash: location.hash };
  const context = { ...route };
  view.innerHTML = '<div class="loading" role="status"><span class="loading-star" aria-hidden="true">✧</span>A little Christmas magic is on its way…</div>';
  window.scrollTo({ top: 0, behavior: 'instant' });
  try {
    const data = await api(context.type === 'manage' ? 'admin' : context.type === 'join' ? 'circle' : 'member', context);
    if (ticket !== generation) return;
    eventData = data;
    document.title = `${data.title} — Merry Little Secret`;
    if (context.type === 'manage') { renderAdmin(data); saveCircle(data.title, 'Organizer', context.hash); }
    else if (context.type === 'join') renderChooseName(data);
    else renderMember(data);
    pollTimer = setInterval(async () => {
      if (document.hidden || $('#info-dialog').open || $('#add-people-button')?.disabled || ticket !== generation) return;
      const active = { ...route };
      try {
        const choosingName = active.type === 'join' && !active.memberId;
        const fresh = await api(active.type === 'manage' ? 'admin' : choosingName ? 'circle' : 'member', active);
        if (ticket !== generation || $('#add-people-button')?.disabled || $('#choose-name-button')?.disabled) return;
        if (route.memberId !== active.memberId) return;
        if (choosingName) {
          const changed = JSON.stringify(fresh.members) !== JSON.stringify(eventData.members) || fresh.drawn !== eventData.drawn;
          eventData = fresh;
          if (changed) renderChooseName(fresh);
          return;
        }
        const changed = context.type === 'manage' ? JSON.stringify(fresh.members) !== JSON.stringify(eventData.members) || fresh.drawn !== eventData.drawn : fresh.joined !== eventData.joined || fresh.drawn !== eventData.drawn || fresh.member.joined !== eventData.member.joined;
        const formActive = Boolean($('#claim-form') || $('#unlock-form'));
        eventData = fresh;
        if (changed && (context.type === 'manage' || !formActive)) context.type === 'manage' ? renderAdmin(fresh) : renderMember(fresh);
      } catch { /* A temporary poll failure should not interrupt a passphrase or reveal. */ }
    }, 15000);
  } catch (error) {
    if (ticket !== generation) return;
    view.innerHTML = `<section class="error-state"><div class="result-star" aria-hidden="true">✧</div><h1>A little Christmas detour.</h1><p>${escape(error.message)}</p><button id="retry-route" class="button button-primary">Try again ${icon('refresh')}</button><p><a href="/" class="text-link">Start a fresh circle ↗</a></p></section>`;
    $('#retry-route').addEventListener('click', navigate);
  }
}
$('#nav-create').addEventListener('click', () => { if (route) location.hash = 'create-draw'; else $('#create-draw').scrollIntoView({ behavior: 'smooth' }); });
$('#privacy-details').addEventListener('click', () => dialog(`<h2>A secret worth keeping.</h2><p>Your browser creates your private key and protects it with your passphrase before anything is uploaded. Your passphrase and unencrypted private key are never sent to the server.</p><p>The server makes one cryptographically random draw, rejects all self-matches, encrypts each result with that person’s public key, and stores only the encrypted matches. The organizer dashboard has no result list or redraw button.</p><p><strong>A few honest details:</strong> the server briefly processes the matches in memory to encrypt them. Someone who controls the live server or changes this website’s code could intercept them. This app protects against an organizer using the normal dashboard and someone reading stored draw data; it cannot protect against a malicious hosting operator.</p><p>The group link is shared, but results are protected by each person’s own passphrase. A name is a confirmation, not proof of identity: anyone with the group link could claim an unclaimed name first. Share only with your participating group and confirm everyone has joined as themselves before drawing. Group members can see the names in the circle. For a very small circle, other people may infer matches.</p><p>Use a strong passphrase and keep it safe. There is no recovery or reset. Circles expire after 90 days. There are no analytics, third-party fonts, or tracking scripts.</p>`));
$('#open-saved').addEventListener('click', () => {
  const circles = storage.get('merry-circles', []);
  dialog(`<h2>Your merry little circles.</h2><p>Links saved in this browser. Keep organizer pages private; share group links with your circle.</p>${circles.length ? circles.map(c => `<div class="saved-circle"><a href="${escape(c.link)}" data-saved-link>${escape(c.title)}</a><span>${escape(c.type)}</span></div>`).join('') : '<p>No circles saved yet. Create your first little Christmas mystery above.</p>'}`);
  for (const link of document.querySelectorAll('[data-saved-link]')) link.addEventListener('click', () => $('#info-dialog').close());
});
window.addEventListener('hashchange', navigate);
window.addEventListener('pagehide', () => { identity = null; currentResult = null; });
navigate();
