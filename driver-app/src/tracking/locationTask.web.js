// Podgląd w przeglądarce: lokalizacji w tle nie ma, śledzenie jest wyłączone (tylko do oglądania układu).
// Wyjątek do zrzutów ekranu (materiały marketingowe): flaga localStorage 'demo.tracking' = '1' udaje działającą usługę,
// dzięki czemu pasek stanu pokazuje prawdziwy stan „Śledzenie aktywne” z zasianej sesji. Ten plik jest ładowany
// wyłącznie na web — aplikacja natywna używa locationTask.js i nie ma tej flagi.
export async function startLocationUpdates() {}
export async function stopLocationUpdates() {}
export const isLocationTaskRunning = async () => {
  try {
    return globalThis.localStorage?.getItem('demo.tracking') === '1';
  } catch {
    return false;
  }
};
