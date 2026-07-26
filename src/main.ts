import './style.css';
import WebFont from 'webfontloader';
import { OmniformGame } from './game/Game';

const container = document.getElementById('game');
if (!container) {
  throw new Error('#game container missing');
}

let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  try {
    new OmniformGame(container!);
  } catch (err) {
    console.error(err);
    container!.innerHTML =
      '<div style="color:#7CFF6B;font-family:system-ui;padding:24px;text-align:center">Failed to start. Refresh the page.</div>';
  }
}

// Always boot even if webfont stalls
const bootTimer = window.setTimeout(boot, 1200);
WebFont.load({
  custom: {
    families: ['Orbitron', 'Audiowide'],
    urls: ['/fonts/fonts.css'],
  },
  active: () => {
    window.clearTimeout(bootTimer);
    boot();
  },
  inactive: () => {
    window.clearTimeout(bootTimer);
    boot();
  },
});
