import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateKeyPairSync } from 'node:crypto';

const testDir = await mkdtemp(join(tmpdir(), 'merry-test-'));
process.env.DATA_DIR = testDir;
delete process.env.VERCEL;
delete process.env.UPSTASH_REDIS_REST_URL;
const { handleAction, derangement } = await import('../lib/events.js');
const { createIdentity, unlockIdentity, decryptResult } = await import('../public/crypto.js');
const { rateLimit } = await import('../lib/store.js');
after(() => rm(testDir, { recursive: true, force: true }));

test('draws have no self matches and everyone receives once, including large groups', () => {
  for (const size of [3, 4, 5, 8, 20, 100]) for (let trial = 0; trial < 100; trial++) {
    const result = derangement(size);
    assert.equal(new Set(result).size, size);
    assert.ok(result.every((v, i) => v !== i && v >= 0 && v < size));
  }
});

test('all valid permutations remain reachable (including multiple independent cycles)', () => {
  const reached = new Set();
  // All 4! equally likely Fisher-Yates choice paths, with a fallback after rejection.
  for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 2; c++) {
    const choices = [a, b, c];
    let count = 0;
    const result = derangement(4, max => count < 3 ? choices[count++] : (count++, 0));
    reached.add(result.join(','));
  }
  assert.equal(reached.size, 9); // !4 = 9; a single-cycle-only algorithm has only 6.
  assert.ok(reached.has('1,0,3,2'));
});

test('validates duplicate names, size, and date', async () => {
  for (const names of [['A', ' a ', 'B'], ['A', 'Ａ', 'B'], ['', 'B', 'C']]) await assert.rejects(() => handleAction({ action: 'create', names }));
  await assert.rejects(() => handleAction({ action: 'create', names: ['A', 'B', 'C'], date: '2026-02-31' }));
});

test('circles can start empty and accept organizer additions until drawing', async () => {
  const created = await handleAction({ action: 'create' });
  const admin = { id: created.id, key: created.adminKey };
  const initial = await handleAction({ action: 'admin', ...admin });
  assert.equal(initial.total, 0);
  await assert.rejects(() => handleAction({ action: 'draw', ...admin }), /at least 3/);
  await assert.rejects(() => handleAction({ action: 'addMembers', ...admin, key: initial.sharedKey, names: ['Alice'] }), /organizer link/);
  await handleAction({ action: 'addMembers', ...admin, names: ['Alice', 'Bob'] });
  await assert.rejects(() => handleAction({ action: 'draw', ...admin }), /at least 3/);
  for (const names of [[], [' alice '], ['Ｃhris', 'Chris'], [''], ['x'.repeat(61)], Array.from({ length: 999 }, (_, i) => `Person ${i}`)]) {
    await assert.rejects(() => handleAction({ action: 'addMembers', ...admin, names }));
  }
  await handleAction({ action: 'addMembers', ...admin, names: ['Chris'] });
  const updated = await handleAction({ action: 'admin', ...admin });
  assert.equal(updated.sharedKey, initial.sharedKey);
  assert.deepEqual(updated.members.map(m => m.name), ['Alice', 'Bob', 'Chris']);
  const circle = await handleAction({ action: 'circle', id: created.id, key: initial.sharedKey });
  assert.equal(circle.total, 3);
  assert.equal(circle.joined, 0);
  await assert.rejects(() => handleAction({ action: 'draw', ...admin }), /Everyone must secure/);
});

test('organizers can remove waiting or joined people before drawing and re-add them', async () => {
  const created = await handleAction({ action: 'create', names: ['Alice', 'Bob', 'Chris'] });
  const admin = { id: created.id, key: created.adminKey };
  const initial = await handleAction({ action: 'admin', ...admin });
  const [alice, bob, chris] = initial.members;
  const member = { id: created.id, key: initial.sharedKey, memberId: alice.id };
  await handleAction({ action: 'claim', ...member, name: alice.name, ...await createIdentity('private-test-passphrase') });
  await assert.rejects(() => handleAction({ action: 'removeMember', ...member }), /organizer link/);
  await assert.rejects(() => handleAction({ action: 'removeMember', ...admin, memberId: 'missing' }), /no longer/);
  await handleAction({ action: 'removeMember', ...admin, memberId: bob.id });
  let status = await handleAction({ action: 'admin', ...admin });
  assert.equal(status.total, 2);
  assert.equal(status.joined, 1);
  await assert.rejects(() => handleAction({ action: 'draw', ...admin }), /at least 3/);
  await handleAction({ action: 'removeMember', ...admin, memberId: alice.id });
  await assert.rejects(() => handleAction({ action: 'member', ...member }), /not valid/);
  await handleAction({ action: 'addMembers', ...admin, names: ['Alice'] });
  status = await handleAction({ action: 'circle', id: created.id, key: initial.sharedKey });
  const replacement = status.members.find(m => m.name === 'Alice');
  assert.notEqual(replacement.id, alice.id);
  assert.equal(replacement.joined, false);
  assert.equal(status.joined, 0);
  await handleAction({ action: 'removeMember', ...admin, memberId: chris.id });
  await handleAction({ action: 'removeMember', ...admin, memberId: replacement.id });
  status = await handleAction({ action: 'admin', ...admin });
  assert.equal(status.total, 0);
  assert.equal(status.sharedKey, initial.sharedKey);
});

test('complete private draw: enrollment, organizer joining, encrypted storage, repeatable unlock', async () => {
  const names = ['Alice', 'Bob', '陈'.repeat(60), 'Daniel'];
  const created = await handleAction({ action: 'create', names: names.slice(0, 3), title: 'Our cozy Christmas', budget: '₹500', date: '2026-12-25' });
  const admin = { id: created.id, key: created.adminKey };
  await handleAction({ action: 'addMembers', ...admin, names: names.slice(3) });
  let status = await handleAction({ action: 'admin', ...admin });
  assert.equal(status.members.length, 4);
  assert.equal(status.joined, 0);
  await assert.rejects(() => handleAction({ action: 'draw', ...admin }), /Everyone must secure/);
  await assert.rejects(() => handleAction({ action: 'admin', ...admin, key: 'wrong' }));
  const people = [];
  for (let i = 0; i < status.members.length; i++) {
    const invite = status.members[i];
    const member = { id: created.id, memberId: invite.id, key: status.sharedKey };
    const pass = `a-very-unique-secret-${i}-with-four-words`;
    const credentials = await createIdentity(pass);
    await assert.rejects(() => handleAction({ action: 'claim', ...member, name: 'Not me', ...credentials }), /Enter your name/);
    await handleAction({ action: 'claim', ...member, name: invite.name, ...credentials });
    await assert.rejects(() => handleAction({ action: 'claim', ...member, name: invite.name, ...credentials }), /already been secured/);
    const meta = await handleAction({ action: 'member', ...member });
    assert.equal(meta.member.joined, true);
    assert.equal(meta.envelope.data, credentials.envelope.data);
    assert.equal(meta.auth, undefined);
    assert.equal(meta.ciphertext, undefined);
    await assert.rejects(() => unlockIdentity('wrong-passphrase', meta.envelope), /didn’t unlock/);
    people.push({ member, pass, envelope: meta.envelope, auth: credentials.auth, name: invite.name });
    if (i === 0) {
      await handleAction({ action: 'addMembers', ...admin, names: ['Extra guest'] });
      const afterAddition = await handleAction({ action: 'member', ...member });
      assert.deepEqual(afterAddition.envelope, meta.envelope);
      assert.equal(afterAddition.member.joined, true);
      status = await handleAction({ action: 'admin', ...admin });
      names.push('Extra guest');
    }
  }
  status = await handleAction({ action: 'admin', ...admin });
  assert.equal(status.joined, 5);
  const races = await Promise.allSettled([handleAction({ action: 'draw', ...admin }), handleAction({ action: 'draw', ...admin })]);
  assert.equal(races.filter(r => r.status === 'fulfilled').length, 1);
  await assert.rejects(() => handleAction({ action: 'draw', ...admin }), /already been drawn/);
  await assert.rejects(() => handleAction({ action: 'addMembers', ...admin, names: ['Too late'] }), /already been drawn/);
  await assert.rejects(() => handleAction({ action: 'removeMember', ...admin, memberId: status.members[0].id }), /already been drawn/);
  const received = [];
  for (const person of people) {
    const unlocked = await unlockIdentity(person.pass, person.envelope);
    await assert.rejects(() => handleAction({ action: 'reveal', ...person.member, auth: 'wrong' }));
    const encrypted = await handleAction({ action: 'reveal', ...person.member, auth: unlocked.auth });
    const recipient = await decryptResult(encrypted.ciphertext, unlocked.privateKey);
    assert.notEqual(recipient.name, person.name);
    received.push(recipient.name);
    const again = await handleAction({ action: 'reveal', ...person.member, auth: unlocked.auth });
    assert.deepEqual(again, encrypted);
    const someoneElse = await unlockIdentity(people[(people.indexOf(person) + 1) % people.length].pass, people[(people.indexOf(person) + 1) % people.length].envelope);
    await assert.rejects(() => decryptResult(encrypted.ciphertext, someoneElse.privateKey));
  }
  assert.deepEqual(received.toSorted(), names.toSorted());
  const stored = JSON.parse(await readFile(join(testDir, `${created.id}.json`), 'utf8'));
  assert.ok(stored.members.every(m => typeof m.ciphertext.data === 'string'));
  for (const p of people) assert.ok(!JSON.stringify(stored).includes(p.pass));
  const adminAfter = await handleAction({ action: 'admin', ...admin });
  assert.ok(adminAfter.members.every(m => !('ciphertext' in m) && !('claim' in m)));
  assert.equal(adminAfter.members.filter(m => m.opened).length, 5);
});

test('simultaneous claims cannot overwrite another participant’s key', async () => {
  const created = await handleAction({ action: 'create', names: ['A', 'B', 'C'] });
  const data = await handleAction({ action: 'admin', id: created.id, key: created.adminKey });
  const m = data.members[0];
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const credentials = { publicKey: pair.publicKey.export({ format: 'jwk' }), envelope: { data: Buffer.alloc(1500).toString('base64'), salt: Buffer.alloc(16).toString('base64'), iv: Buffer.alloc(12).toString('base64') }, auth: 'A'.repeat(43) };
  const attempt = { action: 'claim', id: created.id, memberId: m.id, key: data.sharedKey, name: m.name, ...credentials };
  const results = await Promise.allSettled([handleAction(attempt), handleAction(attempt)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
});

test('rate limiting rejects excess operations', async () => {
  assert.equal(await rateLimit('test-limit', 2), true);
  assert.equal(await rateLimit('test-limit', 2), true);
  assert.equal(await rateLimit('test-limit', 2), false);
});
