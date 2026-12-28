/** Tiny synthesized sound effects, so no audio files are shipped. */

const KEY = "rps:muted";
let context: AudioContext | undefined;

export const isMuted = () => localStorage.getItem(KEY) === "1";
export const setMuted = (muted: boolean) => localStorage.setItem(KEY, muted ? "1" : "0");

const SOUNDS = {
  select: [520, 780],
  tick: [300],
  send: [392, 523],
  win: [523, 659, 784, 1047],
  lose: [392, 330, 262],
  draw: [440, 440],
} as const;

export function play(name: keyof typeof SOUNDS) {
  if (isMuted()) return;
  try {
    context ??= new AudioContext();
    void context.resume();
    SOUNDS[name].forEach((frequency, i) => {
      const at = context!.currentTime + i * (name === "select" ? 0.05 : 0.11);
      const oscillator = context!.createOscillator();
      const gain = context!.createGain();
      oscillator.type = name === "lose" ? "sawtooth" : "triangle";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.08, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
      oscillator.connect(gain).connect(context!.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.17);
    });
  } catch {
    // Sound is decoration; a browser that blocks it must not break the game.
  }
}
