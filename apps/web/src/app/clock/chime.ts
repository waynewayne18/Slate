/** Three rising notes, played twice, in hertz. */
const NOTES = [659, 784, 1047, 659, 784, 1047], NOTE_S = 0.14, REST_S = 0.35, LOUDNESS = 0.08;

/** The square waves of an old game console. A browser that has had no press of a key or button yet stays silent. */
export function chime(): void {
  const sound = new AudioContext(), volume = sound.createGain(), wave = sound.createOscillator();
  wave.type = "square";
  wave.connect(volume).connect(sound.destination);
  volume.gain.value = 0;
  const start = sound.currentTime + 0.05;
  NOTES.forEach((note, i) => {
    const at = start + i * NOTE_S + (i >= NOTES.length / 2 ? REST_S : 0);
    wave.frequency.setValueAtTime(note, at);
    volume.gain.setValueAtTime(LOUDNESS, at);
    volume.gain.setValueAtTime(0, at + NOTE_S * 0.8);
  });
  wave.start(start);
  wave.stop(start + NOTES.length * NOTE_S + REST_S);
  wave.onended = () => void sound.close();
}
