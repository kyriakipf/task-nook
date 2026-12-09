const KEY = 'tasknook:sbCollapsed'
const narrow = () => window.matchMedia('(max-width: 900px)').matches

try {
  if (localStorage.getItem(KEY) === '1') document.body.classList.add('sb-collapsed')
} catch {
  /* storage unavailable: start expanded */
}

/** On wide screens the sidebar can be hidden for good; on narrow ones the caller uses its slide-over menu. */
export function toggleSidebarSmart(openNarrow: () => void) {
  if (narrow()) return openNarrow()
  const on = !document.body.classList.contains('sb-collapsed')
  document.body.classList.toggle('sb-collapsed', on)
  try {
    localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    /* ignore */
  }
}
