export const $ = (s, el = document) => el.querySelector(s)
export const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue
    if (k === 'on') e.addEventListener('click', v)
    else if (k in e && k !== 'list') e[k] = v
    else e.setAttribute(k, v)
  }
  e.append(...kids.flat().filter(k => k != null && k !== false)); return e
}
