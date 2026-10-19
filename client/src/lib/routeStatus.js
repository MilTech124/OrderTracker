export const ROUTE_STATUS_LABEL = {
  zaplanowana: 'Zaplanowana',
  w_realizacji: 'W realizacji',
  zakonczona: 'Zakończona',
  anulowana: 'Anulowana',
};

export const ROUTE_STATUS_LIST = ['zaplanowana', 'w_realizacji', 'zakonczona', 'anulowana'];

export const ROUTE_STATUS_COLOR = {
  zaplanowana: '#2f6fde',   // niebieski
  w_realizacji: '#e58a00',  // pomarańcz
  zakonczona: '#1e9e55',    // zieleń
  anulowana: '#8a8d84',     // szary
};

// Dozwolone przejścia statusów (zgodnie z backendem)
export const ROUTE_STATUS_TRANSITIONS = {
  zaplanowana: ['w_realizacji', 'anulowana'],
  w_realizacji: ['zakonczona', 'anulowana'],
  zakonczona: [],
  anulowana: [],
};
