import { createAudio } from './audio.js';
import { effects } from './effects.js';

export const audio = createAudio({ effects });

function updateIndicator(el) {
  if (el) el.style.display = audio.isMuted() ? 'block' : 'none';
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener('keydown', unlockOnce);
    window.removeEventListener('pointerdown', unlockOnce);
  };
  window.addEventListener('keydown', unlockOnce);
  window.addEventListener('pointerdown', unlockOnce);

  const label = document.createElement('div');
  label.id = 'audio-muted';
  label.textContent = 'MUTED';
  label.style.cssText = 'position:fixed;top:4px;right:8px;font:12px monospace;color:#fff;pointer-events:none;display:none';
  document.body.appendChild(label);
  updateIndicator(label);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) {
      audio.toggleMuted();
      updateIndicator(label);
    }
  });
}

export default audio;
