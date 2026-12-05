export const STATUS_LABEL = {
  nowe: 'Nowe',
  w_trakcie: 'W trakcie',
  w_trasie: 'W trasie',
  reklamacja: 'Reklamacje',
  dostarczone: 'Dostarczone',
  anulowane: 'Anulowane',
};

// Kolory statusów — te same, co kwadraciki znaczników (.badge-*) w index.css.
export const STATUS_COLOR = {
  nowe: '#2f6fde',        // niebieski
  w_trakcie: '#e58a00',   // pomarańcz
  w_trasie: '#0b8a7b',    // morski (w ruchu)
  reklamacja: '#a44ac2',  // fiolet
  dostarczone: '#1e9e55', // zieleń
  anulowane: '#8a8d84',   // szary
};

export const STATUS_LIST = Object.keys(STATUS_LABEL);

// Statusy zamknięte: zamówienie jest załatwione (nie liczy się do pilności).
export const CLOSED_STATUSES = ['dostarczone', 'anulowane'];
export const isClosed = (status) => CLOSED_STATUSES.includes(status);
