import { randomBytes, randomInt, createHash, timingSafeEqual, publicEncrypt, createPublicKey, constants, createCipheriv, createDecipheriv } from 'node:crypto';
import { loadEvent, saveEvent } from './store.js';

export const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const token = () => randomBytes(32).toString('base64url');
export const hash = value => createHash('sha256').update(String(value)).digest('hex');
const authorized = (value, digest) => typeof value === 'string' && value.length < 200 && typeof digest === 'string' && timingSafeEqual(Buffer.from(hash(value)), Buffer.from(digest));
const clean = (value, max, fallback = '') => {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string' || value.trim().length > max) fail(`Please keep this field within ${max} characters.`);
  return value.trim().normalize('NFC');
};
const normalizeName = value => value.normalize('NFKC').toLocaleLowerCase('en-US').replace(/\s+/g, ' ').trim();

function sealInvites(value, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(hash(secret), 'hex'), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return { iv: iv.toString('base64'), data: encrypted.toString('base64'), tag: cipher.getAuthTag().toString('base64') };
}
function openInvites(value, secret) {
  const decipher = createDecipheriv('aes-256-gcm', Buffer.from(hash(secret), 'hex'), Buffer.from(value.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(value.tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(value.data, 'base64')), decipher.final()]).toString());
}

// Fisher-Yates + rejection sampling: every permutation with no self-match is equally likely.
export function derangement(size, rand = randomInt) {
  if (!Number.isInteger(size) || size < 2 || size > 1000) fail('A draw needs between 2 and 1,000 people.');
  for (;;) {
    const picks = Array.from({ length: size }, (_, i) => i);
    for (let i = size - 1; i > 0; i--) {
      const j = rand(i + 1);
      [picks[i], picks[j]] = [picks[j], picks[i]];
    }
    if (picks.every((value, i) => value !== i)) return picks;
  }
}

function validateNames(value, existing = []) {
  if (!Array.isArray(value) || value.length + existing.length > 1000) fail('One circle can have up to 1,000 people.');
  const names = value.map(name => clean(name, 60));
  if (names.some(name => !name)) fail('Each person needs a name.');
  const allNames = [...existing, ...names];
  if (new Set(allNames.map(normalizeName)).size !== allNames.length) fail('Two names look the same. Add a surname or nickname so everyone is unique.');
  return names;
}
const newMember = name => ({ id: randomBytes(12).toString('hex'), name, claim: null, ciphertext: null, opened: false });

export async function createEvent(input) {
  const names = validateNames(input.names === undefined ? [] : input.names);
  const title = clean(input.title, 80, 'Our Christmas circle') || 'Our Christmas circle';
  const date = clean(input.date, 10);
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T12:00:00Z`)) || new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date)) fail('Choose a valid exchange date.');
  const adminKey = token();
  const sharedKey = token();
  const event = {
    id: randomBytes(16).toString('hex'), version: 1, title,
    budget: clean(input.budget, 40), date, message: clean(input.message, 300),
    createdAt: Date.now(), expiresAt: Date.now() + 90 * 86400000,
    adminHash: hash(adminKey), sharedHash: hash(sharedKey), encryptedSharedKey: sealInvites(sharedKey, adminKey), drawn: false,
    members: names.map(newMember)
  };
  if (!(await saveEvent(event))) fail('Please try creating your circle again.', 409);
  return { id: event.id, adminKey };
}

async function getEvent(id, memberId) {
  const event = await loadEvent(id, memberId);
  if (!event) fail('This invitation has expired or could not be found. Ask your organizer for the link.', 404);
  return event;
}
function memberFor(event, input) {
  const member = event.members.find(m => m.id === input.memberId);
  if (!member || !(authorized(input.key, event.sharedHash) || authorized(input.key, member.inviteHash))) fail('This invitation is not valid.', 403);
  return member;
}
function adminFor(event, input) { if (!authorized(input.key, event.adminHash)) fail('This organizer link is not valid.', 403); }
const summary = event => ({ id: event.id, title: event.title, budget: event.budget, date: event.date, message: event.message, drawn: event.drawn, expiresAt: event.expiresAt, total: event.members.length, joined: event.members.filter(m => m.claim).length });
async function commit(event) {
  const version = event.version++;
  if (!(await saveEvent(event, version))) fail('Someone just updated this circle. Refresh and try again.', 409);
}

export async function handleAction(input) {
  if (input.action === 'create') return createEvent(input);
  const event = await getEvent(input.id, input.action === 'draw' ? '*' : input.memberId);
  if (input.action === 'admin') {
    adminFor(event, input);
    // Upgrade existing circles so previously created organizer links work, too.
    if (!event.sharedHash) {
      const sharedKey = token();
      event.sharedHash = hash(sharedKey);
      event.encryptedSharedKey = sealInvites(sharedKey, input.key);
      await commit(event);
    }
    return { ...summary(event), members: event.members.map(({ id, name, claim, opened }) => ({ id, name, joined: Boolean(claim), opened })), sharedKey: openInvites(event.encryptedSharedKey, input.key) };
  }
  if (input.action === 'circle') {
    if (!authorized(input.key, event.sharedHash)) fail('This group invitation is not valid.', 403);
    return { ...summary(event), members: event.members.map(({ id, name, claim }) => ({ id, name, joined: Boolean(claim) })) };
  }
  if (input.action === 'addMembers') {
    adminFor(event, input);
    if (event.drawn) fail('The names have already been drawn. People can no longer be added.', 409);
    const names = validateNames(input.names, event.members.map(m => m.name));
    if (!names.length) fail('Add at least one name.');
    event.members.push(...names.map(newMember));
    await commit(event);
    return { added: names.length };
  }
  if (input.action === 'removeMember') {
    adminFor(event, input);
    if (event.drawn) fail('The names have already been drawn. People can no longer be removed.', 409);
    const index = event.members.findIndex(member => member.id === input.memberId);
    if (index < 0) fail('This person is no longer in the circle.', 404);
    event.members.splice(index, 1);
    await commit(event);
    return { removed: true };
  }
  if (input.action === 'draw') {
    adminFor(event, input);
    if (event.drawn) fail('The names have already been drawn. Each person can open their existing result.', 409);
    if (event.members.length < 3) fail('Add at least 3 people before drawing Christmas friends.');
    if (event.members.some(m => !m.claim)) fail('Everyone must secure their invitation before you can draw.');
    const picks = derangement(event.members.length);
    for (let i = 0; i < picks.length; i++) {
      const member = event.members[i];
      const recipient = event.members[picks[i]];
      const resultKey = randomBytes(32);
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', resultKey, iv);
      const encrypted = Buffer.concat([cipher.update(JSON.stringify({ name: recipient.name })), cipher.final(), cipher.getAuthTag()]);
      member.ciphertext = {
        key: publicEncrypt({ key: createPublicKey({ key: member.claim.publicKey, format: 'jwk' }), padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, resultKey).toString('base64'),
        iv: iv.toString('base64'), data: encrypted.toString('base64')
      };
    }
    event.drawn = true;
    await commit(event);
    return { drawn: true };
  }
  const member = memberFor(event, input);
  if (input.action === 'member') return { ...summary(event), member: { id: member.id, name: member.name, joined: Boolean(member.claim) }, envelope: member.claim?.envelope || null };
  if (input.action === 'claim') {
    if (event.drawn || member.claim) fail('This invitation has already been secured. Unlock it using your passphrase.', 409);
    if (normalizeName(clean(input.name, 60)) !== normalizeName(member.name)) fail('Enter your name exactly as it appears on this invitation.');
    const pub = input.publicKey;
    if (!pub || pub.kty !== 'RSA' || pub.e !== 'AQAB' || typeof pub.n !== 'string' || pub.n.length !== 342 || pub.d) fail('Could not verify your privacy key. Please retry.');
    try { if (createPublicKey({ key: pub, format: 'jwk' }).asymmetricKeyDetails.modulusLength !== 2048) fail('Invalid privacy key.'); } catch { fail('Invalid privacy key.'); }
    const envelope = input.envelope;
    if (!envelope || ![envelope.data, envelope.salt, envelope.iv].every(v => typeof v === 'string' && /^[A-Za-z0-9+/]+=*$/.test(v)) || envelope.data.length < 1000 || envelope.data.length > 6000 || Buffer.from(envelope.salt, 'base64').length !== 16 || Buffer.from(envelope.iv, 'base64').length !== 12) fail('Could not save your encrypted key. Please retry.');
    if (typeof input.auth !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(input.auth)) fail('Invalid privacy credential.');
    member.claim = { publicKey: { kty: pub.kty, n: pub.n, e: pub.e }, envelope: { data: envelope.data, salt: envelope.salt, iv: envelope.iv }, authHash: hash(input.auth) };
    await commit(event);
    return { joined: true };
  }
  if (input.action === 'reveal') {
    if (!member.claim || !authorized(input.auth, member.claim.authHash)) fail('That passphrase could not unlock this invitation.', 403);
    if (!event.drawn) fail('Your circle has not drawn names yet. Come back after your organizer starts the draw.', 409);
    if (!member.opened) { member.opened = true; await commit(event); }
    return { ciphertext: member.ciphertext };
  }
  fail('Unknown action.');
}
