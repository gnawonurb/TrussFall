// Mouse and keyboard input, converted to the 1280x720 logical field.
// Edge flags (pressed/released) are consumed once per frame by the world.
import { FIELD } from './config.js';

export function createInput(canvas) {
  const input = {
    mouse: { x: 0, y: 0, down: false, pressed: false, released: false, right: false },
    keys: new Set(),
    pressedKeys: new Set(),
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * FIELD.width) / rect.width,
      y: ((event.clientY - rect.top) * FIELD.height) / rect.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (event.button === 2) {
      input.mouse.right = true;
    } else {
      input.mouse.down = true;
      input.mouse.pressed = true;
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('pointerup', (event) => {
    const p = toLogical(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (event.button === 2) {
      input.mouse.right = false;
    } else {
      input.mouse.down = false;
      input.mouse.released = true;
    }
  });
  canvas.addEventListener('pointerleave', () => {
    input.mouse.down = false;
    input.mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.key === ' ') event.preventDefault();
    if (!event.repeat) input.pressedKeys.add(event.key.toLowerCase());
    input.keys.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });

  input.endFrame = () => {
    input.mouse.pressed = false;
    input.mouse.released = false;
    input.pressedKeys.clear();
  };

  return input;
}
