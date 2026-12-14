// A real local audio file with truthful playback state and a shared mute control.
let soundtrack;
export function createChristmasSound() {
  if (!soundtrack) soundtrack = makeSoundtrack();
  return {
    get enabled() { return soundtrack.enabled; },
    get playing() { return soundtrack.playing; },
    start: soundtrack.start,
    toggle: soundtrack.toggle,
    subscribe: soundtrack.subscribe,
    // Animation cues keep the song running; there are no voices or sound effects.
    cue: soundtrack.play,
    dispose() {}
  };
}

function makeSoundtrack() {
  let enabled = true;
  try { enabled = localStorage.getItem('merry-sound-enabled') !== 'false'; } catch { /* Storage is optional. */ }
  const audio = document.createElement('audio');
  audio.src = '/audio/jingle-bells.wav';
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = .3;
  audio.setAttribute('playsinline', '');
  audio.setAttribute('aria-hidden', 'true');
  audio.hidden = true;
  document.body.append(audio);
  const listeners = new Set();
  let started = false;
  let lastError = '';
  let playing = false;
  const notify = () => { for (const listener of listeners) listener(enabled, playing, lastError); };
  const save = () => { try { localStorage.setItem('merry-sound-enabled', String(enabled)); } catch { /* A session choice still works. */ } };

  const play = () => {
    if (!enabled || document.hidden) return;
    lastError = '';
    // Keep play() directly inside the gesture call stack for mobile browsers.
    const result = audio.play();
    if (result?.catch) result.catch(error => {
      playing = false;
      lastError = error.name === 'NotAllowedError' ? '' : 'The music could not load. Refresh and try Play music again.';
      notify();
    });
  };
  audio.addEventListener('playing', () => { playing = true; lastError = ''; notify(); });
  audio.addEventListener('pause', () => { playing = false; notify(); });
  audio.addEventListener('waiting', () => { playing = false; notify(); });
  audio.addEventListener('error', () => { playing = false; lastError = 'The music could not load. Refresh and try Play music again.'; notify(); });

  const interaction = event => {
    if (event.target?.closest?.('[data-sound-toggle]') || playing) return;
    play();
  };
  return {
    get enabled() { return enabled; },
    get playing() { return playing; },
    start() {
      if (started) return;
      started = true;
      window.addEventListener('pointerup', interaction, { passive: true, capture: true });
      window.addEventListener('click', interaction, { passive: true, capture: true });
      window.addEventListener('touchend', interaction, { passive: true, capture: true });
      window.addEventListener('keydown', interaction, { capture: true });
      document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); else play(); });
      window.addEventListener('pagehide', () => audio.pause());
      window.addEventListener('pageshow', play);
      play();
    },
    toggle() {
      if (playing) { enabled = false; playing = false; audio.pause(); }
      else {
        enabled = true;
        // Retry loading after a failed request, without reloading a healthy song.
        if (audio.error) audio.load();
        play();
      }
      save(); notify();
      return enabled;
    },
    play,
    subscribe(listener) { listeners.add(listener); listener(enabled, playing, lastError); return () => listeners.delete(listener); }
  };
}
