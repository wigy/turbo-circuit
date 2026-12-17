// Key sets per player slot. Values are KeyboardEvent.code (layout-independent).
export const KEY_SETS = Object.freeze([
  Object.freeze({ left: 'KeyA', right: 'KeyD', accelerate: 'KeyW' }),
  Object.freeze({ left: 'ArrowLeft', right: 'ArrowRight', accelerate: 'ArrowUp' }),
  Object.freeze({ left: 'KeyJ', right: 'KeyL', accelerate: 'KeyI' }),
]);
