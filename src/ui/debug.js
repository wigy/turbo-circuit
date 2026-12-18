/** True only when the URL search string asks for the debug link (?debug). */
export function isDebugMode(search = '') {
  return /(^|[?&])debug([=&]|$)/.test(String(search));
}

/** Shows the footer debug link when the URL has ?debug. */
export function applyDebugLink(doc, search) {
  const el = doc.getElementById('debug-footer');
  if (el) el.hidden = !isDebugMode(search);
}
