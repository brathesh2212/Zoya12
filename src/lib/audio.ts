let activeAudio: HTMLAudioElement | null = null;

export function stopSpeaking() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
}

export function playBase64Wav(
  base64Data: string,
  mimeType = 'audio/wav',
  volumePercent = 85,
): Promise<void> {
  stopSpeaking();
  return new Promise((resolve, reject) => {
    const audio = new Audio(`data:${mimeType};base64,${base64Data}`);
    audio.volume = Math.min(1, Math.max(0, volumePercent / 100));
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      resolve();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      reject(new Error('Audio playback failed in this browser.'));
    };
    audio.play().catch((err) => {
      if (activeAudio === audio) activeAudio = null;
      reject(err instanceof Error ? err : new Error('Playback blocked by browser.'));
    });
  });
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function commandStatusLabel(status: string): string {
  switch (status) {
    case 'queued':
      return 'Queued';
    case 'awaiting_confirmation':
      return 'Awaiting approval';
    case 'delivered':
      return 'Sent to device';
    case 'executed':
      return 'Executed';
    case 'failed':
      return 'Failed';
    case 'rejected':
      return 'Cancelled';
    default:
      return status;
  }
}
