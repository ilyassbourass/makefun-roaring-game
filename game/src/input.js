// Keyboard and mouse. Pointer positions are converted into the game's 1280x720 logical space
// by the mapper the renderer hands over. One-shot presses (clicks, Space, Enter, P, curl keys)
// are collected as counters and taken once per frame by the loop, so nothing is lost between
// frames and nothing is counted twice.

export function createInput(canvas, toLogical) {
  const state = { px: 640, py: 420, down: false, space: false };
  const pending = { downs: 0, ups: 0, spaceDowns: 0, spaceUps: 0, confirm: 0, pause: 0, curl: 0 };

  function move(event) {
    const p = toLogical(event.clientX, event.clientY);
    state.px = p.x;
    state.py = p.y;
  }

  window.addEventListener('pointermove', move);

  canvas.addEventListener('pointerdown', (event) => {
    move(event);
    if (event.button === 2) {
      pending.curl = pending.curl === 1 ? -1 : 1;
      event.preventDefault();
      return;
    }
    if (event.button !== 0) return;
    if (!state.down) {
      state.down = true;
      pending.downs += 1;
    }
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // pointer capture is a nicety, not a requirement
    }
    event.preventDefault();
  });

  window.addEventListener('pointerup', (event) => {
    if (event.button === 0 && state.down) {
      state.down = false;
      pending.ups += 1;
    }
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      if (!event.repeat) {
        state.space = true;
        pending.spaceDowns += 1;
      }
      event.preventDefault();
    } else if (event.code === 'Enter') {
      if (!event.repeat) pending.confirm += 1;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) pending.pause += 1;
      event.preventDefault();
    } else if (event.code === 'KeyA' || event.code === 'ArrowLeft') {
      if (!event.repeat) pending.curl = -1;
      event.preventDefault();
    } else if (event.code === 'KeyD' || event.code === 'ArrowRight') {
      if (!event.repeat) pending.curl = 1;
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      if (state.space) {
        state.space = false;
        pending.spaceUps += 1;
      }
      event.preventDefault();
    }
  });

  window.addEventListener('blur', () => {
    if (state.down) {
      state.down = false;
      pending.ups += 1;
    }
    if (state.space) {
      state.space = false;
      pending.spaceUps += 1;
    }
  });

  return {
    state,
    /** The one-shot presses since the last call; the counters then start again from zero. */
    take() {
      const taken = { ...pending };
      pending.downs = 0;
      pending.ups = 0;
      pending.spaceDowns = 0;
      pending.spaceUps = 0;
      pending.confirm = 0;
      pending.pause = 0;
      pending.curl = 0;
      return taken;
    },
  };
}
