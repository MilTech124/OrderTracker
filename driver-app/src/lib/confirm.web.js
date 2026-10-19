// Podgląd w przeglądarce: window.confirm.
export function confirmAction({ title, message }) {
  return Promise.resolve(globalThis.confirm ? globalThis.confirm(`${title}\n\n${message}`) : true);
}
