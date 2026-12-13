/**
 * Voice feedback with the browser's built-in Text-to-Speech (free, offline on most phones).
 * iOS Safari only allows speech after a user tap, so call unlock() inside the Start button handler.
 */
let voice: SpeechSynthesisVoice | null = null;

function pickVoice() {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  voice = voices.find((v) => v.lang === 'en-US' && v.localService) ?? voices.find((v) => v.lang.startsWith('en')) ?? null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Speaks now, replacing anything still being said (one message at a time). */
export function speak(text: string) {
  if (!speechSupported()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? 'en-US';
  u.rate = 1.05;
  synth.speak(u);
}

/** Must run inside a tap handler on iOS. */
export function unlockSpeech(firstWords = 'Get ready') {
  speak(firstWords);
}

export function stopSpeech() {
  if (speechSupported()) window.speechSynthesis.cancel();
}
