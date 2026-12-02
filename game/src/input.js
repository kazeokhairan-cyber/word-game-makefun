// Pointer and keyboard input: drag across tiles to trace a word,
// Enter spells it, Esc clears the trace, P pauses.
export function createInput(boardEl, callbacks) {
  let tracing = false;

  function tileFromEvent(event) {
    const target = event.target.closest('.tile');
    if (!target) return null;
    return {
      row: Number.parseInt(target.dataset.row, 10),
      col: Number.parseInt(target.dataset.col, 10),
    };
  }

  boardEl.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const pos = tileFromEvent(event);
    if (!pos) return;
    tracing = true;
    boardEl.setPointerCapture(event.pointerId);
    callbacks.onPick(pos);
  });

  boardEl.addEventListener('pointerover', (event) => {
    if (!tracing) return;
    const pos = tileFromEvent(event);
    if (pos) callbacks.onPick(pos);
  });

  boardEl.addEventListener('pointerup', () => {
    if (!tracing) return;
    tracing = false;
    callbacks.onRelease();
  });

  boardEl.addEventListener('pointercancel', () => {
    tracing = false;
    callbacks.onCancel();
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') callbacks.onSubmit();
    else if (event.key === 'Escape') callbacks.onClear();
    else if (event.key === 'p' || event.key === 'P') callbacks.onPause();
  });
}
