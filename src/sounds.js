/** Short alerts belong to incoming updates, not to the animation clock. */
export class Sounds {
  /** @type {AudioContext | undefined} */ #audio;
  /** @type {Promise<void> | undefined} */ #ready;
  /** @type {Map<string, Promise<AudioBuffer | null>>} */ #clips = new Map();
  /** Alerts still loading, by place. A new state or a fresh town cancels them. @type {Map<string, string>} */
  pending = new Map();
  #stop = new AbortController();

  /** @param {Record<string, string>} urls */
  constructor(urls) {
    this.urls = new Map(Object.entries(urls));
    // Resume inside the gesture itself, even if it happened outside the town. A browser can
    // suspend audio again (for instance after a phone call), so later gestures can retry.
    const unlock = () => {
      if (this.#audio?.state === 'running') return;
      try {
        const audio = this.#audio ??= new AudioContext();
        this.#ready = audio.resume().catch(() => {});
        for (const url of this.urls.values()) {
          if (!url || this.#clips.has(url)) continue;
          const clip = fetch(url, { signal: this.#stop.signal })
            .then((response) => response.arrayBuffer())
            .then((data) => audio.decodeAudioData(data))
            .catch(() => null);
          this.#clips.set(url, clip);
        }
      } catch {
        // Audio may be disabled. The town still works without it.
      }
    };
    for (const type of ['pointerup', 'click', 'keydown']) {
      document.addEventListener(type, (event) => {
        if (event.isTrusted) unlock();
      }, { capture: true, signal: this.#stop.signal });
    }
    if (navigator.userActivation?.hasBeenActive) unlock();
  }

  /** @param {{ id: string, url: string }} sound */
  async play({ id, url }) {
    const audio = this.#audio;
    if (!audio) return;
    this.pending.set(id, url);
    // On some browsers the first update after a click arrives before resume() finishes.
    await this.#ready;
    const clip = await this.#clips.get(url);
    if (this.pending.get(id) !== url) return;
    this.pending.delete(id);
    if (!clip || audio.state !== 'running') return;
    const source = audio.createBufferSource();
    source.buffer = clip;
    source.connect(audio.destination);
    source.start();
  }

  destroy() {
    this.#stop.abort();
    this.pending.clear();
    this.#clips.clear();
    this.#audio?.close().catch(() => {});
    this.#audio = undefined;
  }
}
