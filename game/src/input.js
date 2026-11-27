// Gobble Rush — keyboard, mouse and touch, all feeding the same edge
// events. The game reads jump/dash/slide as "pressed this frame" so a key
// held down never double-fires a jump.
export function createInput(canvas, callbacks) {
  const keys = new Set();
  const pressed = { jump: false, dash: false, slide: false, pause: false, restart: false, any: false, mute: false };
  let slideHeld = false;

  function isJumpKey(code) {
    return code === 'Space' || code === 'ArrowUp' || code === 'KeyW';
  }
  function isSlideKey(code) {
    return code === 'ArrowDown' || code === 'KeyS';
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
    keys.add(event.code);
    pressed.any = true;
    if (isJumpKey(event.code)) pressed.jump = true;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') pressed.dash = true;
    if (isSlideKey(event.code)) {
      pressed.slide = true;
      slideHeld = true;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') pressed.pause = true;
    if (event.code === 'KeyR') pressed.restart = true;
    if (event.code === 'KeyM') pressed.mute = true;
    if (event.code === 'Enter') {
      pressed.jump = true;
      if (callbacks.onConfirm) callbacks.onConfirm();
    }
  }
  function onKeyUp(event) {
    keys.delete(event.code);
    if (isSlideKey(event.code)) slideHeld = false;
  }
  function onPointerDown(event) {
    pressed.any = true;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (callbacks.onTap) callbacks.onTap(x / rect.width, y / rect.height);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    // Consume the edge events collected since the last frame.
    consume() {
      const snapshot = { ...pressed, slideHeld };
      pressed.jump = false;
      pressed.dash = false;
      pressed.slide = false;
      pressed.pause = false;
      pressed.restart = false;
      pressed.any = false;
      pressed.mute = false;
      return snapshot;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
