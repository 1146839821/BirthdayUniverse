interface InputHandlers {
  hold(held: boolean): void;
  drag(dx: number, dy: number): void;
  tap(x: number, y: number): void;
}

export class InputManager {
  #gesture?: { id: number; x: number; y: number; lastX: number; lastY: number; moved: boolean };

  constructor(element: HTMLElement, handlers: InputHandlers, signal: AbortSignal) {
    const listen = (name: keyof HTMLElementEventMap, callback: (event: PointerEvent) => void) => {
      element.addEventListener(name, callback as EventListener, { signal });
    };
    const stop = () => {
      if (!this.#gesture) return;
      this.#gesture = undefined;
      handlers.hold(false);
    };
    listen('pointerdown', (event) => {
      if (this.#gesture || !event.isPrimary || event.button !== 0) return;
      const { pointerId: id, clientX: x, clientY: y } = event;
      this.#gesture = { id, x, y, lastX: x, lastY: y, moved: false };
      try { element.setPointerCapture(id); } catch { /* Capture is optional on older WebViews. */ }
      handlers.hold(true);
    });
    listen('pointermove', (event) => {
      const gesture = this.#gesture;
      if (!gesture || gesture.id !== event.pointerId) return;
      const { clientX: x, clientY: y } = event;
      if (Math.hypot(x - gesture.x, y - gesture.y) > 8) gesture.moved = true;
      if (gesture.moved) handlers.drag(x - gesture.lastX, y - gesture.lastY);
      gesture.lastX = x;
      gesture.lastY = y;
    });
    listen('pointerup', (event) => {
      const gesture = this.#gesture;
      if (!gesture || gesture.id !== event.pointerId) return;
      if (!gesture.moved && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) <= 8) {
        handlers.tap(event.clientX, event.clientY);
      }
      stop();
    });
    listen('pointercancel', stop);
    listen('lostpointercapture', stop);
    signal.addEventListener('abort', stop, { once: true });
  }
}
