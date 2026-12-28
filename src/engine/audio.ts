let audioCtx: AudioContext | null = null;

export function playSystemChime(
  kind: 'notify' | 'timer' | 'click' = 'notify',
  volumePercent = 70,
  muted = false,
): void {
  if (muted || volumePercent <= 0 || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const gainNode = audioCtx.createGain();
    const vol = Math.min(0.25, (volumePercent / 100) * 0.16);
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.exponentialRampToValueAtTime(vol, now + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'timer' ? 0.55 : 0.24));
    gainNode.connect(audioCtx.destination);

    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    if (kind === 'timer') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.16);
    } else if (kind === 'click') {
      osc.frequency.setValueAtTime(520, now);
    } else {
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(783.99, now + 0.09);
    }
    osc.connect(gainNode);
    osc.start(now);
    osc.stop(now + (kind === 'timer' ? 0.6 : 0.28));
  } catch {
    // Ignore autoplay or Web Audio restrictions
  }
}
