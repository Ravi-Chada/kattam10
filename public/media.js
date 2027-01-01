let muted = false, audioContext;

function toggleMute() {
  muted = !muted;
  return muted;
}

function playMedia(event, details = {}) {
  if (muted || !MEDIA_MAP[event]) return;
  const media = MEDIA_MAP[event](details);
  if (media.src) {
    new Audio(media.src).play().catch(error => console.error('Media playback failed:', error));
    return;
  }
  try {
    audioContext = audioContext || new AudioContext();
    const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
    oscillator.frequency.value = media.frequency;
    gain.gain.value = .08;
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + .09);
  } catch (error) {
    console.error('Audio playback failed:', error);
  }
}
