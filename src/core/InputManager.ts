interface InputHandlers {
  hold(held: boolean): void;
  drag(dx: number, dy: number): void;
  tap(x: number, y: number): void;
}

export class InputManager {
  #gesture?: { id: number; x: number; y: number; lastX: number; lastY: number; moved: boolean };

  constructor(element: HTMLElement, handlers: InputHandlers, signal: AbortSignal) {
    const stop = () => {
      if (!this.#gesture) return;
      this.#gesture = undefined;
      handlers.hold(false);
    };
    const begin = (id: number, x: number, y: number) => {
      if (this.#gesture) return;
      this.#gesture = { id, x, y, lastX: x, lastY: y, moved: false };
      handlers.hold(true);
    };
    const move = (id: number, x: number, y: number) => {
      const gesture = this.#gesture;
      if (!gesture || gesture.id !== id) return;
      if (Math.hypot(x - gesture.x, y - gesture.y) > 8) gesture.moved = true;
      if (gesture.moved) handlers.drag(x - gesture.lastX, y - gesture.lastY);
      gesture.lastX = x;
      gesture.lastY = y;
    };
    const end = (id: number, x: number, y: number) => {
      const gesture = this.#gesture;
      if (!gesture || gesture.id !== id) return;
      if (!gesture.moved && Math.hypot(x - gesture.x, y - gesture.y) <= 8) handlers.tap(x, y);
      stop();
    };
    if ('PointerEvent' in window) {
      element.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        begin(event.pointerId, event.clientX, event.clientY);
        try { element.setPointerCapture(event.pointerId); } catch { /* Capture is optional on older WebViews. */ }
      }, { signal });
      element.addEventListener('pointermove', (event) => move(event.pointerId, event.clientX, event.clientY), { signal });
      element.addEventListener('pointerup', (event) => end(event.pointerId, event.clientX, event.clientY), { signal });
      element.addEventListener('pointercancel', stop, { signal });
      element.addEventListener('lostpointercapture', stop, { signal });
    } else {
      element.addEventListener('touchstart', (event) => {
        const touch = event.changedTouches[0];
        if (touch) begin(touch.identifier, touch.clientX, touch.clientY);
      }, { signal, passive: true });
      element.addEventListener('touchmove', (event) => {
        const touch = Array.from(event.changedTouches).find((item) => item.identifier === this.#gesture?.id);
        if (touch) move(touch.identifier, touch.clientX, touch.clientY);
      }, { signal, passive: true });
      element.addEventListener('touchend', (event) => {
        const touch = Array.from(event.changedTouches).find((item) => item.identifier === this.#gesture?.id);
        if (touch) end(touch.identifier, touch.clientX, touch.clientY);
      }, { signal });
      element.addEventListener('touchcancel', stop, { signal });
      element.addEventListener('mousedown', (event) => { if (event.button === 0) begin(-1, event.clientX, event.clientY); }, { signal });
      element.addEventListener('mousemove', (event) => move(-1, event.clientX, event.clientY), { signal });
      element.addEventListener('mouseup', (event) => end(-1, event.clientX, event.clientY), { signal });
      element.addEventListener('mouseleave', stop, { signal });
    }
    signal.addEventListener('abort', stop, { once: true });
  }
}
