/** Moves the bar beside a list. Phones hide their own scroll bar; this one always shows that there is more. */
export function moveBar(list: HTMLElement | null, bar: HTMLElement | null) {
  if (!list || !bar) return;
  bar.style.top = `${(list.scrollTop / list.scrollHeight) * 100}%`;
  bar.style.height = `${(list.clientHeight / list.scrollHeight) * 100}%`;
}
