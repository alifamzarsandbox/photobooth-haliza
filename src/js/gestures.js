/**
 * Touch & Pointer Gesture Controller (Drag-to-Pan + Pinch-to-Zoom)
 * Cleanly attaches to both the live viewfinder stage and the preview composition area.
 */

export function attachPanZoomGestures(element, { getState, onChange }) {
  if (!element) return () => {};

  const pointers = new Map();
  let startZoom = 1;
  let startDist = 0;
  let lastSingle = null;

  function distanceBetween(p1, p2) {
    return Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY);
  }

  function onPointerDown(e) {
    if (e.button !== 0 || (e.target instanceof Element && e.target.closest(
      'button, input, select, textarea, a[href], label, summary, [contenteditable]'
    ))) return;
    element.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    if (pointers.size === 1) {
      lastSingle = { x: e.clientX, y: e.clientY };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      startDist = Math.max(10, distanceBetween(a, b));
      startZoom = getState().zoom || 1;
      lastSingle = null;
    }
  }

  function onPointerMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    const state = getState();
    if (pointers.size === 2 && startDist > 0) {
      const [a, b] = [...pointers.values()];
      const dist = distanceBetween(a, b);
      const nextZoom = Math.max(1, Math.min(2.8, startZoom * (dist / startDist)));
      onChange({ zoom: nextZoom });
    } else if (pointers.size === 1 && lastSingle) {
      const dx = e.clientX - lastSingle.x;
      const dy = e.clientY - lastSingle.y;
      lastSingle = { x: e.clientX, y: e.clientY };

      const rect = element.getBoundingClientRect();
      const sensX = Math.max(120, rect.width * 0.42);
      const sensY = Math.max(120, rect.height * 0.42);
      const nextPanX = Math.max(-1, Math.min(1, (state.panX || 0) + dx / sensX));
      const nextPanY = Math.max(-1, Math.min(1, (state.panY || 0) + dy / sensY));
      onChange({ panX: nextPanX, panY: nextPanY });
    }
  }

  function onPointerUp(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size === 1) {
      const [rem] = [...pointers.values()];
      lastSingle = { x: rem.clientX, y: rem.clientY };
    } else {
      lastSingle = null;
      startDist = 0;
    }
  }

  function onWheel(e) {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    const state = getState();
    const factor = e.deltaY > 0 ? -0.08 : 0.08;
    const nextZoom = Math.max(1, Math.min(2.8, (state.zoom || 1) + factor));
    onChange({ zoom: nextZoom });
  }

  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerup', onPointerUp);
  element.addEventListener('pointercancel', onPointerUp);
  element.addEventListener('lostpointercapture', onPointerUp);
  element.addEventListener('wheel', onWheel, { passive: false });

  return () => {
    element.removeEventListener('pointerdown', onPointerDown);
    element.removeEventListener('pointermove', onPointerMove);
    element.removeEventListener('pointerup', onPointerUp);
    element.removeEventListener('pointercancel', onPointerUp);
    element.removeEventListener('lostpointercapture', onPointerUp);
    element.removeEventListener('wheel', onWheel);
  };
}
