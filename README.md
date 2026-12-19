# Merry Little Secret

A Christmas friend / Secret Santa draw with a festive responsive interface, **one shared group link**, fair random assignments, and encrypted results. Supports **3 to 1,000 participants**. The organizer can participate without a dashboard that exposes the matches.

The reveal features Santa flying from the moon on his sleigh, landing in a snowy forest, waving, and handing over a sealed letter. Santa and the reindeer have independently animated limbs and facial movements. Participants open the wax seal and see their friend on the letter inside. Use **Preview Santa’s delivery** on the home page to see the design with placeholder text, without creating a draw. The arrival can be skipped, and reduced-motion settings are respected. Artwork and animation details are in [DESIGN.md](DESIGN.md).

Northern lights, a shooting star, warm village windows, and a sparkling flight trail add atmosphere. The name slowly fades into focus after the letter opens, with a celebration of tiny colorful stars and snowflakes. The only audio is a gentle instrumental “Jingle Bells” loop, enabled by default and served as a local WAV file. There is no Santa voice. The shared music control remembers the listener’s choice and shows “Music on” only when audio is playing. When autoplay is blocked, tap **Tap to play music** once to start it.

## Run locally

Install **Node.js 22 or newer**, then run:

```sh
npm run dev
```

Open **http://localhost:3000**. There are no package dependencies to install and no build step. Local draws persist in `.data/`, which is excluded from Git. The local server is for development; use Vercel for public hosting.

```sh
npm test
npm run check
```

## Deploy on Vercel

1. Push this folder to a GitHub repository, then import the repository into Vercel.
2. Choose framework preset **Other**. The included `vercel.json` sets the output directory to `public` and disables build/install commands. Select Node.js 22.x or 24.x in project settings.
3. Create an **Upstash Redis** database, either through the Vercel Marketplace or directly at https://console.upstash.com. Use a regional database close to your Vercel function region.
4. Set these environment variables in Vercel, for every environment where you want draws to work:

   ```text
   UPSTASH_REDIS_REST_URL=https://your-database.upstash.io
   UPSTASH_REDIS_REST_TOKEN=your-private-rest-token
   ```

   Use the read/write REST token. Never prefix these variables with `PUBLIC_`, put them in frontend files, or commit credentials. No other service or encryption secret is required.

5. Deploy (or redeploy after adding variables). Open the Vercel HTTPS URL. Your circle generates one shared group invitation, based on your deployed domain.

Vercel serves `public/` and runs `api/draw.js` as a Node.js Function. Hosting guidance: [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js), [project configuration](https://vercel.com/docs/project-configuration/vercel-json). Storage uses the [Upstash Redis REST API](https://upstash.com/docs/redis/features/restapi) directly, without a database SDK.

**Persistent Redis is required on Vercel.** The production app intentionally returns an actionable setup error when credentials are absent; it never silently uses temporary serverless disk or process memory for draws.

## How to use

1. Optionally add names now, one by one or by pasting a list from a spreadsheet (commas, tabs, or line breaks work). You can also create an empty circle and add people later. Set an optional circle name, gift budget (any currency), date, and note.
2. Create the circle and save the **private organizer link**. It is also saved in this browser under “My saved circles.” Use **Add people** on the organizer page to keep adding unique names until the draw, up to 1,000 people. Include the organizer’s name if they are participating.
3. Click **Copy group link** and send that **same link to everyone**, for example in a WhatsApp group or team chat. Do not share your private organizer page. Use “Join the circle myself” to participate through the same group link.
4. Each person opens the group link, types or searches for their name, chooses and confirms their own strong passphrase, and saves it. Passphrases never leave the browser. They cannot be recovered or reset.
5. Confirm that the correct people have claimed the names. Once at least three people have been added and everyone is ready, the organizer clicks **Draw Christmas friends** and confirms the permanent draw. People can be added or removed until the draw. Use **Remove** beside a person on the organizer page and confirm. Removing someone who has joined removes their entry; if added again, they must join again. After the draw, the participant list is closed.
6. Participants return to **the same group link**, enter their name again, unlock with their own passphrase, and unwrap their friend. Reopening always gives the same result. There are no per-person URLs to distribute. The organizer uses the same participant flow.

Existing circles also get a shared group link when their organizer page is reopened. Previously issued personal links continue to work, and enrolled participants keep their existing passphrases and results.

Each draw expires **90 days after creation**. People can be added or removed until the draw. There is no redraw, renaming participants, or passphrase reset. These prevent accidentally invalidating keys or changing a match after someone sees it. If something was entered incorrectly, make a new circle before drawing. For a lost passphrase, the existing encrypted result cannot be recovered; the group would need to agree to a new circle.

## Fairness and privacy

- A server-side Fisher–Yates shuffle uses Node’s cryptographic `randomInt`. Rejection sampling discards any permutation containing a self-match. Every remaining complete assignment is equally likely, including assignments with multiple cycles. Every participant gives once and receives once.
- Draws are assigned together rather than sequentially, so there is no last-person dead end or advantage from opening early.
- Each browser generates an RSA-OAEP 2048-bit key pair. A 600,000-iteration PBKDF2-SHA-256 derivation with a random salt produces separate wrapping and authentication material. AES-256-GCM protects the private key with the participant’s passphrase before upload. The minimum passphrase length is 5 characters, excluding leading and trailing spaces.
- The server encrypts each recipient name using a random AES-256-GCM key, then wraps that key with the giver’s RSA public key. Only encrypted assignments are persisted. The private key and passphrase are never transmitted. The database holds a hash of the derived authentication secret, not the secret itself.
- Group and organizer tokens have 256 bits of randomness. Tokens are in URL fragments, which are not sent in ordinary HTTP requests or referrer URLs. The frontend sends credentials in JSON POST bodies to the same-origin API. There are no analytics, external fonts, third-party scripts, or service workers.
- The group link grants access to names and enrollment status, and participants can select their own entry. Encrypted results additionally require that participant’s derived authentication credential. Organizer status responses never contain assignments or participant key envelopes. Strong passphrases are essential because a group member or database reader could attempt offline guesses against encrypted private keys.
- A Redis Lua compare-and-swap makes enrollment and the draw atomic across Vercel instances, with automatic retries for concurrent version conflicts. Public event metadata is separate from participant private-key envelopes, so ordinary status requests do not fetch the entire group’s encrypted keys. The organizer list is searchable and paginated. Local storage uses a serialized write queue and atomic rename. Rate limits cover creation, mutation, and polling; member mutation limits are scoped per participant to accommodate groups behind a shared office IP. Redis TTLs remove events 90 days after creation, without extending on updates. The local loader rejects expired draws, although expired local files remain until manually removed.

### Honest limitations

The draw server briefly knows the plaintext mapping in memory while it encrypts it. A malicious operator with control over the deployed code or runtime **can** intercept mappings or serve modified browser code. This implementation protects against an organizer using the ordinary app and against reading stored assignments; it does not make the server cryptographically incapable of learning the mapping. Achieving that stronger guarantee requires a different multi-party protocol and independent verification. Do not describe this app as fully trustless or zero knowledge.

Names are confirmations, **not identity authentication**. Anyone holding the group link, including the organizer, could claim an unclaimed name before the intended person. This is designed for a trusted group: share the link only with participants, let people set their own passphrases, and verify participants before drawing. Do not register passphrases on behalf of other participants. A group member cannot reveal an already-secured entry without that person’s passphrase. Someone who steals a passphrase and has the shared link can reveal that person’s result. Small groups and colluding participants can infer assignments. Hosting/database providers may retain backups beyond application expiry according to their policies.

Saved organizer and group links are held in local storage; keep the organizer link private. Passphrases and decrypted results are not persisted by the app. “Hide my secret,” name selection, navigation, or refreshing clears the in-memory unlocked identity.

## Project structure

```text
public/             Static HTML, CSS, browser application, crypto, illustration
api/draw.js         Vercel API function and request validation
lib/events.js       Validation, draw, access control, result encryption
lib/store.js        Upstash REST / local development store and atomic writes
server.js           Local development server
tests/draw.test.js  Draw fairness, encryption, privacy boundaries, concurrency
```

The illustration is a custom generated asset included in the project. All runtime assets are served from the app’s own domain.
