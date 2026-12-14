# Santa's special delivery

The participant reveal is an animated winter scene: Santa flies out from beside the moon in a red-and-gold sleigh pulled by a reindeer. The sleigh grows from a distant silhouette, follows a curved flight path, and lands in the snow. Santa climbs down, waves, then reaches out to hand over a sealed envelope. The participant clicks the wax seal or “Open Santa’s letter.” The envelope opens and a parchment letter rises to reveal the decrypted recipient name. The letter includes the exchange date and gift budget when set.

Santa and the reindeer are articulated SVG characters rather than a moving photograph. Santa has separate animated eyes, head, beard, hat tip, legs, smile, and arms. The reindeer gallops with independently moving legs, head, antlers, tail, and bell. The sleigh bobs in flight, settles on landing, casts a growing shadow, and kicks up snow. Starlight trails behind it as it approaches.

Snowfall, twinkling stars, a moonlit forest, a North Pole postmark, wax-seal glow, and a handwritten-style Santa signature complete the scene. The journey lasts about 7.5 seconds and has a “Skip to my letter” control. The animation respects the operating system’s reduced-motion preference and goes directly to the delivered letter when reduced motion is enabled. The participant can tuck the result away and unlock it again using their passphrase.

The sky also includes gently drifting northern lights and a shooting star, with warmly lit cottages on the horizon. A small scene canvas particle effect follows the actual moving sleigh and releases colorful stars and snowflakes as the seal opens. A soft halo and slow light rays frame the letter. Mouse and finger sparkles use the separate page-wide trail described below.

One golden star trail follows mouse, pen, and finger movement across every page, including inside dialogs. Each tiny star drifts downward roughly 30–85 pixels, gently rotates, shrinks, and fades out in about a second. Mobile touch listeners are passive so scrolling and ordinary taps still work. This replaces the older scene-only cursor effect. The trail has a capped particle count, pauses when the page is hidden, and stops requesting animation frames when no stars remain. Reduced-motion preferences are respected.

The recipient name stays visually hidden as the paper rises, then gradually fades from a soft blur to sharp text over about 1.85 seconds. A brief gold glint and a delayed Santa signature complete the reveal. The celebration uses tiny colorful star and snowflake glyphs, rather than rectangular paper confetti. Reduced-motion mode presents the name immediately without falling particles.

After the letter opens, colorful stars and snowflakes continue falling until the participant hides the result, replays the scene, or navigates away. The continuous effect uses looping CSS animation and is removed with the rest of the scene when it closes.

The only audio is an instrumental “Jingle Bells” music-box loop across every page. It is our own rendering of the traditional public-domain chorus, saved as [public/audio/jingle-bells.wav](public/audio/jingle-bells.wav). The file is served from the site’s domain and played using a shared native HTML audio element at a clear but gentle volume. There is no speech synthesis, Santa voice, or separate sound effect. A saved mute choice overrides the default-on preference. The header control and the scene control stay in sync, and mobile has a floating music button.

The browser may require a tap, click, or key press before allowing playback. The soundtrack tries to start immediately and resumes automatically after the first permitted interaction when autoplay is blocked. Playback controls reflect actual audio events: “Music on” appears only after playback starts. Otherwise, the control says “Tap to play music” or “Play music,” and pressing it starts the song instead of accidentally muting a blocked player. Loading failures show “Retry music.” Music pauses when the page is hidden and continues across in-app navigation and scene replay.

The audio can be regenerated without dependencies using `node scripts/generate-jingle-bells.mjs`. The generator writes a mono PCM WAV file with gentle bell-like harmonics. It runs during authoring; production playback does not depend on a JavaScript music scheduler or an external audio service.

The home page links to `#santa-preview`. This interactive preview uses placeholder text rather than a real participant name, makes no draw API requests, and includes a replay button. Actual reveals still require the participant’s key and their existing encrypted assignment; animation does not generate or change a match.

## Animation source

- [public/santa-animation.js](public/santa-animation.js): the articulated Santa, reindeer, and sleigh illustrations. Each character joint is a separate inline SVG group, so its movement stays crisp on desktop and mobile.
- [public/sleigh.css](public/sleigh.css): flight path, depth changes, landing, joint animations, and mobile layouts.
- [public/delivery.css](public/delivery.css): forest, snow, envelope, wax seal, and letter opening.
- [public/christmas-magic.css](public/christmas-magic.css): northern lights, cottages, letter glow, slow name fade, and colorful star/snowflake celebration.
- [public/christmas-atmosphere.js](public/christmas-atmosphere.js): local sparkle particles.
- [public/christmas-music.js](public/christmas-music.js): the shared local “Jingle Bells” player and playback-aware controls.
- [scripts/generate-jingle-bells.mjs](scripts/generate-jingle-bells.mjs): source for the included instrumental WAV.
- [public/golden-star-trail.js](public/golden-star-trail.js): the page-wide mouse, pen, and mobile finger trail with downward drift and fading.
- [public/app.js](public/app.js): arrival choreography, skipping, replay, and the existing private result reveal.

All illustrations and movement run locally in the browser without a video service or animation library. The original raster Santa concept below is retained as a project asset; the moving character uses the articulated SVG illustration.

## Original concept artwork

- Retained concept asset: [public/santa-courier.png](public/santa-courier.png)
- Generation: built-in image generation tool, transparent background enabled.
- Original generation prompt:

> Use case: illustration-story. Asset type: transparent character cutout for an animated Christmas website. Create a gorgeous charming full-body Santa Claus facing slightly toward the viewer's right, a kind elderly man with a big fluffy white beard, rosy cheeks, warm smiling eyes, traditional rich cranberry red coat and trousers with cozy ivory fur trim, long floppy red hat with fluffy white pom-pom, dark brown boots and belt, golden buckle. He carries a soft olive green sack of gifts over his left shoulder. His right arm reaches out toward the viewer's right, gloved hand open, palm upward as if handing someone a letter; the hand must be empty because the website will animate a separate letter. Friendly, cinematic, premium 3D clay and handmade paper mixed media character, tactile felt and wool textures, subtle material details, lovely rounded shapes, gentle warm golden rim light. Full figure including hat and boots comfortably within a square canvas, centered with transparent padding around every edge. Actual transparent background, no scenery, no floor, no big shadow, no lettering, no text, no envelope in the image, no watermark. High-quality polished storybook Christmas animation character, not flat clip art.

The envelope and scenery are animated interface layers, allowing a real participant’s name to remain dynamic and private. The illustration is served locally with the other project assets.
