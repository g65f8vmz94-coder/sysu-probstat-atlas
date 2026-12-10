const pending = new Map();
const motion = matchMedia('(prefers-reduced-motion: reduce)');

export function isExpanded(row) {
  return row ? (pending.get(row)?.expanded ?? row.open) : false;
}

function inView(element) {
  const bounds = element.getBoundingClientRect();
  return bounds.top < innerHeight && bounds.bottom > 0;
}

export function setExpanded(row, expanded, animate = true) {
  if (isExpanded(row) === expanded) return;
  const panel = row.querySelector(':scope > .fold-panel');
  const summary = row.querySelector('summary');
  const previous = pending.get(row);
  const move = animate && !motion.matches && !document.hidden && typeof panel.animate === 'function';
  const height = move && row.open ? panel.getBoundingClientRect().height : 0;
  const opacity = move && row.open ? getComputedStyle(panel).opacity : 0;
  if (previous) {
    previous.animation.cancel();
    pending.delete(row);
  }
  if (!expanded && panel.contains(document.activeElement)) summary.focus({preventScroll:true});
  panel.inert = !expanded;
  row.toggleAttribute('data-closing', !expanded);
  summary.setAttribute('aria-expanded', String(expanded));
  if (expanded) row.open = true;

  function settle() {
    row.open = expanded;
    panel.inert = false;
    row.removeAttribute('data-closing');
    summary.removeAttribute('aria-expanded');
    pending.delete(row);
  }
  const full = move ? panel.scrollHeight : 0;
  const target = expanded ? full : 0;
  const distance = Math.abs(target - height);
  if (!move || distance < 1) {
    settle();
  } else {
    const animation = panel.animate([
      {height: height + 'px', opacity},
      {height: target + 'px', opacity: expanded ? 1 : 0}
    ], {
      duration: 130 + Math.min(distance / Math.max(full, 1), 1) * (expanded ? 200 : 150),
      easing: 'cubic-bezier(.22,.72,.24,1)',
      fill: 'both'
    });
    function finish() {
      if (pending.get(row)?.animation !== animation) return;
      settle();
      animation.cancel();
    }
    pending.set(row, {expanded, animation, finish});
    animation.onfinish = finish;
  }
  row.dispatchEvent(new CustomEvent('foldchange', {bubbles:true, detail:{expanded}}));
}

export function setAllExpanded(rows, expanded) {
  // Capture which headings are visible before changing the layout of the group.
  const visible = new Set(rows.filter(row => inView(row.querySelector('summary'))));
  rows.forEach(row => setExpanded(row, expanded, visible.has(row)));
}

function hashRow(hash) {
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)))?.closest('.fold-row');
  } catch { return null; }
}

function follow(row, {initial = false, focus = false} = {}) {
  const summary = row.querySelector('summary');
  setExpanded(row, true, !initial && inView(summary));
  if (focus) summary.focus({preventScroll:true});
  const align = () => {
    if (isExpanded(row) && hashRow(location.hash) === row) {
      row.scrollIntoView({block:'start', behavior:initial || motion.matches ? 'instant' : 'smooth'});
    }
  };
  const opening = pending.get(row);
  if (opening) opening.animation.finished.then(align, () => {});
  else align();
}

export function setupDisclosures() {
  function finishTransitions() {
    for (const transition of pending.values()) transition.finish();
  }
  motion.addEventListener('change', () => { if (motion.matches) finishTransitions(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishTransitions(); });
  window.addEventListener('beforeprint', finishTransitions);
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const trigger = event.target.closest('.fold-summary');
    if (trigger) {
      const row = trigger.parentElement;
      event.preventDefault();
      setExpanded(row, !isExpanded(row));
      return;
    }
    const link = event.target.closest('a[href]');
    if (!link?.hash || link.target || link.pathname !== location.pathname || link.search !== location.search || link.origin !== location.origin) return;
    const row = hashRow(link.hash);
    if (!row) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    follow(row, {focus:true});
  });
  const onLocation = initial => {
    const row = hashRow(location.hash);
    if (row) follow(row, {initial});
  };
  window.addEventListener('hashchange', () => onLocation(false));
  onLocation(true);
}
