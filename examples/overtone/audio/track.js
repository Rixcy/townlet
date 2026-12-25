import splitLight from './split-light.ogg';

const sample = new Blob([splitLight]);

// Decode the built-in loop and local files at the same rate, even on a 48 kHz device.
// Each arrayBuffer() gives the decoder its own copy to consume.
export async function decode(file = sample) {
  const context = new OfflineAudioContext(2, 1, 44100);
  return context.decodeAudioData(await file.arrayBuffer());
}
