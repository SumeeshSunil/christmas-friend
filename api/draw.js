import { handleAction, fail, hash } from '../lib/events.js';
import { rateLimit } from '../lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); fail('Use POST for this endpoint.', 405); }
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) fail('Send JSON data.', 415);
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) fail('Please use this website to open your draw.', 403);
    let body = req.body;
    if (body === undefined) {
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 256000) fail('This request is too large.', 413); chunks.push(chunk); }
      body = Buffer.concat(chunks).toString('utf8');
    }
    if (typeof body === 'string') { if (body.length > 256000) fail('This request is too large.', 413); try { body = JSON.parse(body); } catch { fail('Invalid JSON.'); } }
    if (!body || typeof body !== 'object' || Array.isArray(body) || JSON.stringify(body).length > 256000) fail('Invalid request.');
    const ip = hash(String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0]);
    const bucket = body.action === 'create' ? 'create' : ['claim', 'reveal', 'draw', 'addMembers', 'removeMember'].includes(body.action) ? 'write' : 'read';
    const participantBucket = bucket === 'write' ? hash(`${body.id}:${['claim', 'reveal'].includes(body.action) ? body.memberId || 'organizer' : 'organizer'}`) : '';
    if (!(await rateLimit(`${ip}:${bucket}:${participantBucket}`, bucket === 'create' ? 8 : bucket === 'write' ? 30 : 6000))) { res.setHeader('Retry-After', '60'); fail('A little too much Christmas excitement! Please wait a minute and try again.', 429); }
    let result;
    // Different participants can join together; retry harmless version conflicts.
    for (let attempt = 0; ; attempt++) {
      try { result = await handleAction(body); break; }
      catch (error) {
        if (error.status !== 409 || !error.message.startsWith('Someone just updated') || attempt >= 7) throw error;
        await new Promise(resolve => setTimeout(resolve, 25 + Math.random() * 150 * (attempt + 1)));
      }
    }
    res.statusCode = 200;
    res.end(JSON.stringify(result));
  } catch (error) {
    res.statusCode = error.status || 500;
    res.end(JSON.stringify({ error: error.status ? error.message : 'Something went wrong. Please try again in a moment.' }));
  }
}
