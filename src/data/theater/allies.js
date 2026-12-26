// @ts-check
// Aliados en la carta: aparecen si EE. UU. entró en la guerra y Japón y Filipinas prestan bases.
// El despliegue de misiles antibuque en Batanes se ensayó en Balikatan 2026; las cantidades son del juego.
export const ALLIED_BASES = [
  { id: 'kadena', side: 'tw', ally: true, name: 'Kadena (Okinawa)', lon: 127.77, lat: 26.36, air: { f35: 12, p8: 4 }, fuel: 160, turn: 45 },
];
export const ALLIED_SITES = [
  { type: 'samTW', name: 'Patriot de Kadena', lon: 127.8, lat: 26.33 },
  { type: 'radarTW', name: 'Radar de Yonaguni', lon: 122.99, lat: 24.45, alt: 230 },
  { type: 'costaJP', name: 'Tipo 12 de Ishigaki', lon: 124.16, lat: 24.4 },
  { type: 'nmesis', name: 'NMESIS de Batanes', lon: 121.97, lat: 20.45 },
];
