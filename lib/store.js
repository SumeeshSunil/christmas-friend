import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';

const dir = process.env.DATA_DIR || join(process.cwd(), '.data');
let queue = Promise.resolve();
const localLimits = new Map();

async function redis(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw Object.assign(new Error('Connect an Upstash Redis database in Vercel to create and open draws. See README.md for setup.'), { status: 503 });
  const response = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(command), signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Object.assign(new Error('The draw storage is temporarily unavailable. Please try again.'), { status: 503 });
  const result = await response.json();
  if (result.error) throw new Error('Storage command failed.');
  return result.result;
}
const remote = () => Boolean(process.env.VERCEL || process.env.UPSTASH_REDIS_REST_URL);

export async function loadEvent(id, memberId) {
  if (!/^[a-f0-9]{32}$/.test(id || '')) return null;
  if (remote()) {
    const value = await redis(['GET', `merry:event:${id}`]);
    if (!value) return null;
    const event = JSON.parse(value);
    // Public metadata stays small; only fetch the selected person's encrypted key.
    if (event.storageFormat !== 2) return event;
    if (memberId === '*') {
      const raw = await redis(['HGETALL', `merry:event:${id}:private`]);
      const entries = Array.isArray(raw) ? Array.from({ length: raw.length / 2 }, (_, i) => [raw[i * 2], raw[i * 2 + 1]]) : Object.entries(raw || {});
      const privateMembers = new Map(entries.map(([key, value]) => [key, JSON.parse(value)]));
      for (const member of event.members) Object.assign(member, privateMembers.get(member.id) || {});
    } else if (typeof memberId === 'string') {
      const member = event.members.find(m => m.id === memberId);
      if (member) {
        const raw = await redis(['HGET', `merry:event:${id}:private`, memberId]);
        if (raw) Object.assign(member, JSON.parse(raw));
      }
    }
    return event;
  }
  try {
    const event = JSON.parse(await readFile(join(dir, `${id}.json`), 'utf8'));
    return event.expiresAt > Date.now() ? event : null;
  } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

// Compare-and-swap prevents simultaneous claims and duplicate draws across functions.
export async function saveEvent(event, expectedVersion = null) {
  const serialized = JSON.stringify(event);
  const ttl = Math.max(1, Math.ceil((event.expiresAt - Date.now()) / 1000));
  if (remote()) {
    const privateUpdates = event.members.filter(m => m.claim && typeof m.claim === 'object').map(m => [m.id, JSON.stringify({ claim: m.claim, ciphertext: m.ciphertext })]);
    const metadata = JSON.stringify({ ...event, storageFormat: 2, members: event.members.map(m => ({ ...m, claim: Boolean(m.claim), ciphertext: null })) });
    const script = "local old=redis.call('GET',KEYS[1]); if ARGV[1]=='new' then if old then return 0 end else if not old or cjson.decode(old).version~=tonumber(ARGV[1]) then return 0 end end; local updates=cjson.decode(ARGV[4]); for _,entry in ipairs(updates) do redis.call('HSET',KEYS[2],entry[1],entry[2]) end; redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]); redis.call('EXPIRE',KEYS[2],ARGV[3]); return 1";
    return (await redis(['EVAL', script, 2, `merry:event:${event.id}`, `merry:event:${event.id}:private`, expectedVersion === null ? 'new' : expectedVersion, metadata, ttl, JSON.stringify(privateUpdates)])) === 1;
  }
  const operation = queue.then(async () => {
    const old = await loadEvent(event.id);
    if (expectedVersion === null ? old !== null : old?.version !== expectedVersion) return false;
    await mkdir(dir, { recursive: true });
    const path = join(dir, `${event.id}.json`);
    await writeFile(`${path}.tmp`, serialized, { mode: 0o600 });
    await rename(`${path}.tmp`, path);
    return true;
  });
  queue = operation.catch(() => {});
  return operation;
}

export async function rateLimit(key, limit, seconds = 60) {
  if (remote()) {
    const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n";
    return (await redis(['EVAL', script, 1, `merry:limit:${key}`, seconds])) <= limit;
  }
  const now = Date.now();
  if (localLimits.size > 10000) for (const [k, v] of localLimits) if (v.until < now) localLimits.delete(k);
  const value = localLimits.get(key);
  if (!value || value.until < now) { localLimits.set(key, { count: 1, until: now + seconds * 1000 }); return true; }
  return ++value.count <= limit;
}
