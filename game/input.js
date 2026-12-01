import { W, H } from './config.js';

export class Input {
  constructor(canvas, onAction) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointer = { x: W / 2, y: H / 2 };
    this.onAction = onAction;
    window.addEventListener('keydown', event => {
      const key = event.key.toLowerCase();
      if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','2','c','f','r'].includes(key)) event.preventDefault();
      this.keys.add(key);
      if (!event.repeat && ['c','f','2','r'].includes(key)) this.onAction({ type: 'key', key });
    });
    window.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', event => { this.pointer = this.position(event); });
    canvas.addEventListener('pointerdown', event => {
      event.preventDefault();
      this.pointer = this.position(event);
      this.onAction({ type: event.button === 2 ? 'build' : 'gather', x: this.pointer.x, y: this.pointer.y });
    });
    canvas.addEventListener('contextmenu', event => event.preventDefault());
  }

  position(event) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height };
  }

  movement() {
    const x = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
    const y = Number(this.keys.has('s') || this.keys.has('arrowdown')) - Number(this.keys.has('w') || this.keys.has('arrowup'));
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
  }
}
