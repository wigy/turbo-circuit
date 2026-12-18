import { theme } from './theme.js';

const noop = () => {};

function el(doc, tag, cls, text) {
  const e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
}

function fmtTime(t) {
  return typeof t === 'number' ? `${t.toFixed(2)}s` : 'DNF';
}

/** Creates the single #overlay div under rootEl. Handlers: onUpgrade, onContinue, onRestart. */
export function createOverlays(rootEl, handlers = {}) {
  const doc = rootEl.ownerDocument || globalThis.document;
  const root = el(doc, 'div');
  root.id = 'overlay';
  root.hidden = true;
  rootEl.appendChild(root);

  const clear = () => { while (root.firstChild) root.removeChild(root.firstChild); };
  const open = (label) => {
    clear();
    const dlg = el(doc, 'div', 'overlay-dialog panel');
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-label', label);
    root.appendChild(dlg);
    root.hidden = false;
    return dlg;
  };
  const button = (text, onClick, disabled) => {
    const b = el(doc, 'button', 'overlay-button', text);
    b.type = 'button';
    if (disabled) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
    else b.addEventListener('click', onClick);
    return b;
  };

  return {
    showUpgrade(model) {
      const dlg = open(model.title);
      dlg.appendChild(el(doc, 'h2', 'overlay-title heading', model.title));
      const panels = el(doc, 'div', 'overlay-panels');
      model.players.forEach((p) => {
        const panel = el(doc, 'div', 'overlay-panel');
        const color = theme.playerColors[p.index % theme.playerColors.length];
        panel.style.borderColor = color;
        const head = el(doc, 'div', 'overlay-player', `Player ${p.index + 1}`);
        head.style.color = color;
        panel.appendChild(head);
        panel.appendChild(el(doc, 'div', 'overlay-wrenches', `Wrenches: ${p.wrenches}`));
        const items = [...p.options, p.skip];
        items.forEach((o, i) => {
          const label = o.key === 'skip' ? o.label : `${o.label} (${o.cost} wrenches)`;
          const b = button(label, () => (handlers.onUpgrade || noop)(p.index, o.key), !o.enabled);
          if (i === p.selection) { b.classList.add('selected'); b.setAttribute('aria-current', 'true'); }
          panel.appendChild(b);
        });
        panels.appendChild(panel);
      });
      dlg.appendChild(panels);
    },
    showResult(model) {
      const dlg = open(model.header);
      dlg.appendChild(el(doc, 'h2', 'overlay-title heading', model.header));
      const list = el(doc, 'ol', 'overlay-rows');
      for (const r of model.rows) {
        const li = el(doc, 'li', 'overlay-row' + (r.isHuman ? ' human' : ''));
        li.appendChild(el(doc, 'span', 'overlay-name', r.name));
        li.appendChild(el(doc, 'span', 'overlay-time', fmtTime(r.finished ? r.time : null)));
        if (r.isHuman) {
          li.appendChild(el(doc, 'span', 'overlay-status badge ' + (r.advances ? 'advances badge-advance' : 'eliminated badge-eliminated'), r.status));
        }
        list.appendChild(li);
      }
      dlg.appendChild(list);
      dlg.appendChild(button('Continue', () => (handlers.onContinue || noop)()));
    },
    showGameOver(model) {
      const dlg = open(model.title);
      dlg.appendChild(el(doc, 'h2', 'overlay-title heading', model.title));
      dlg.appendChild(el(doc, 'p', 'overlay-text', model.raceText));
      if (model.completedText) dlg.appendChild(el(doc, 'p', 'overlay-text', model.completedText));
      dlg.appendChild(button(model.restartLabel || 'Restart', () => (handlers.onRestart || noop)()));
    },
    hide() {
      root.hidden = true;
      clear();
    },
  };
}
