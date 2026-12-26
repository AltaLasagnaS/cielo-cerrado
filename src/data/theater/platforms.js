// @ts-check
// Plataformas del teatro. kmh = velocidad de crucero; h = autonomía en el aire (aviones) o días de mar
// (buques); radarKm = alcance contra un blanco de 5 m² sin contar el horizonte; rcs en m².
// conf: 'pub' = valor de la ficha pública citada; 'res' = resumen de esa ficha, sin verificar al pie;
// 'est' = estimación del juego. Casi ningún alcance de radar está publicado: son 'est' salvo aviso.
const W = 'https://en.wikipedia.org/wiki/';

/** @typedef {{name:string, kind:'air'|'sea'|'sub'|'site', role:string, kmh:number, max:number, h:number,
 *  radarKm:number, rcs:number, alt:number, esm?:boolean, sonarKm?:number, noise?:number, jam?:number, comms?:number, naval?:boolean, cap?:number, snorkel?:boolean, conf:Record<string,'pub'|'res'|'est'>, url?:string}} Platform */

/** @type {Record<string, Platform>} */
export const PLATFORMS = {
  // --- Taiwán ---
  f16v:  { name: 'F-16V', kind: 'air', role: 'caza', kmh: 900, max: 2100, h: 2, radarKm: 150, rcs: 3, alt: 9000, conf: { kmh: 'est', max: 'est', h: 'est', radarKm: 'est' }, url: W + 'General_Dynamics_F-16_Fighting_Falcon' },
  fck1:  { name: 'F-CK-1 Ching-kuo', kind: 'air', role: 'caza', kmh: 850, max: 2220, h: 1.3, radarKm: 57, rcs: 4, alt: 9000, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'pub' }, url: W + 'AIDC_F-CK-1_Ching-kuo' },
  e2k:   { name: 'E-2K Hawkeye', kind: 'air', role: 'alerta temprana', kmh: 474, max: 650, h: 6, radarKm: 450, rcs: 25, alt: 8500, esm: true, conf: { kmh: 'res', max: 'res', h: 'res', radarKm: 'est' }, url: W + 'Northrop_Grumman_E-2_Hawkeye' },
  p3c:   { name: 'P-3C Orion', kind: 'air', role: 'patrulla marítima', kmh: 607, max: 761, h: 12, radarKm: 300, rcs: 40, alt: 6000, esm: true, sonarKm: 16, conf: { kmh: 'res', max: 'pub', h: 'res', radarKm: 'est' }, url: W + 'Lockheed_P-3_Orion' },
  kidd:  { name: 'Destructor clase Kee Lung', kind: 'sea', role: 'destructor', kmh: 37, max: 61, h: 12, radarKm: 370, rcs: 5000, alt: 30, esm: true, sonarKm: 9, conf: { kmh: 'pub', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Kidd-class_destroyer' },
  kang:  { name: 'Fragata clase Kang Ding', kind: 'sea', role: 'fragata', kmh: 28, max: 46, h: 12, radarKm: 180, rcs: 1500, alt: 25, esm: true, sonarKm: 8, conf: { kmh: 'pub', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Kang_Ding-class_frigate' },
  tuo:   { name: 'Corbeta clase Tuo Chiang', kind: 'sea', role: 'corbeta', kmh: 37, max: 74, h: 4, radarKm: 80, rcs: 200, alt: 12, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Tuo_Chiang-class_corvette' },
  radarTW: { name: 'Radar de vigilancia en montaña', kind: 'site', role: 'radar terrestre', kmh: 0, max: 0, h: 0, radarKm: 450, rcs: 100, alt: 2500, esm: true, conf: { radarKm: 'est' } },
  // --- China ---
  j16:   { name: 'J-16', kind: 'air', role: 'caza', kmh: 900, max: 2120, h: 3, radarKm: 160, rcs: 5, alt: 10000, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Shenyang_J-16' },
  j10:   { name: 'J-10C', kind: 'air', role: 'caza', kmh: 900, max: 2200, h: 2, radarKm: 140, rcs: 2, alt: 10000, conf: { kmh: 'est', max: 'res', h: 'est', radarKm: 'est' }, url: W + 'Chengdu_J-10' },
  j20:   { name: 'J-20', kind: 'air', role: 'caza furtivo', kmh: 950, max: 2100, h: 3.5, radarKm: 200, rcs: 0.05, alt: 11000, conf: { kmh: 'est', max: 'res', h: 'est', radarKm: 'est', rcs: 'est' }, url: W + 'Chengdu_J-20' },
  kj500: { name: 'KJ-500', kind: 'air', role: 'alerta temprana', kmh: 480, max: 550, h: 12, radarKm: 470, rcs: 40, alt: 9000, esm: true, conf: { kmh: 'est', max: 'pub', h: 'pub', radarKm: 'pub' }, url: W + 'Shaanxi_KJ-500' },
  h6:    { name: 'Bombardero H-6', kind: 'air', role: 'bombardero', kmh: 768, max: 1050, h: 7, radarKm: 150, rcs: 60, alt: 10000, conf: { kmh: 'res', max: 'res', h: 'est', radarKm: 'est' }, url: W + 'Xian_H-6' },
  y8:    { name: 'KQ-200 (Y-8 antisubmarino)', kind: 'air', role: 'patrulla marítima', kmh: 550, max: 660, h: 10, radarKm: 300, rcs: 50, alt: 5000, esm: true, sonarKm: 12, conf: { kmh: 'pub', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Shaanxi_Y-8' },
  t055:  { name: 'Destructor Tipo 055', kind: 'sea', role: 'destructor', kmh: 33, max: 56, h: 20, radarKm: 400, rcs: 3000, alt: 35, esm: true, sonarKm: 12, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Type_055_destroyer' },
  t052d: { name: 'Destructor Tipo 052D', kind: 'sea', role: 'destructor', kmh: 33, max: 56, h: 15, radarKm: 350, rcs: 4000, alt: 30, esm: true, sonarKm: 11, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Type_052D_destroyer' },
  t054a: { name: 'Fragata Tipo 054A', kind: 'sea', role: 'fragata', kmh: 33, max: 50, h: 12, radarKm: 250, rcs: 2000, alt: 25, esm: true, sonarKm: 10, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Type_054A_frigate' },
  ccg:   { name: 'Guardacostas chino', kind: 'sea', role: 'guardacostas', kmh: 28, max: 46, h: 30, radarKm: 60, rcs: 1500, alt: 20, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Zhaotou-class_cutter' },
  cga: { name: 'Guardacostas de Taiwán', kind: 'sea', role: 'guardacostas', kmh: 33, max: 44, h: 20, radarKm: 60, rcs: 1200, alt: 18, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Chiayi-class_patrol_vessel' },
  milicia: { name: 'Pesquero de la milicia marítima', kind: 'sea', role: 'pesquero', kmh: 18, max: 25, h: 15, radarKm: 30, rcs: 100, alt: 10, conf: { kmh: 'est', max: 'est', h: 'est' }, url: 'https://amti.csis.org/pulling-back-the-curtain-on-chinas-maritime-militia/' },
  radarCN: { name: 'Radar costero', kind: 'site', role: 'radar terrestre', kmh: 0, max: 0, h: 0, radarKm: 400, rcs: 100, alt: 900, esm: true, conf: { radarKm: 'est' } },
  samTW: { name: 'Batería antiaérea (Patriot y Tien Kung)', kind: 'site', role: 'antiaérea', kmh: 0, max: 0, h: 0, radarKm: 170, rcs: 100, alt: 100, conf: { radarKm: 'est' } },
  thaad: { name: 'Batería THAAD', kind: 'site', role: 'antiaérea', kmh: 0, max: 0, h: 0, radarKm: 600, rcs: 100, alt: 100, conf: { radarKm: 'est' }, url: W + 'Terminal_High_Altitude_Area_Defense' },
  samCN: { name: 'Batería antiaérea HQ-9', kind: 'site', role: 'antiaérea', kmh: 0, max: 0, h: 0, radarKm: 200, rcs: 100, alt: 200, conf: { radarKm: 'est' } },
  costaTW: { name: 'Batería costera antibuque', kind: 'site', role: 'antibuque', kmh: 0, max: 0, h: 0, radarKm: 60, rcs: 50, alt: 200, conf: { radarKm: 'est' } },
  // --- Submarinos (sonarKm = contra un blanco de ruido 1; noise = ruido propio navegando despacio) ---
  hailung: { name: 'Submarino clase Hai Lung', kind: 'sub', role: 'submarino diésel', kmh: 15, max: 37, h: 40, radarKm: 0, rcs: 1, alt: 0, sonarKm: 30, noise: 0.5, snorkel: true, conf: { kmh: 'est', max: 'pub', h: 'est', sonarKm: 'est', noise: 'est' }, url: W + 'Hai_Lung-class_submarine' },
  yuan: { name: 'Submarino Tipo 039A (Yuan)', kind: 'sub', role: 'submarino diésel', kmh: 15, max: 37, h: 40, radarKm: 0, rcs: 1, alt: 0, sonarKm: 30, noise: 0.45, snorkel: true, conf: { kmh: 'est', max: 'res', h: 'est', sonarKm: 'est', noise: 'est' }, url: W + 'Type_039A/B/C_submarine' },
  shang: { name: 'Submarino nuclear Tipo 093 (Shang)', kind: 'sub', role: 'submarino nuclear', kmh: 25, max: 55, h: 80, radarKm: 0, rcs: 1, alt: 0, sonarKm: 35, noise: 1, conf: { kmh: 'est', max: 'pub', h: 'est', sonarKm: 'est', noise: 'est' }, url: W + 'Type_093_submarine' },
  mcm: { name: 'Dragaminas', kind: 'sea', role: 'dragaminas', kmh: 22, max: 28, h: 8, radarKm: 40, rcs: 500, alt: 12, sonarKm: 2, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Yung_Feng-class_minehunter' },
  // --- Flota anfibia (cap = batallones que lleva) y aliados ---
  anfibio: { name: 'Buque de asalto anfibio (Tipo 071/075)', kind: 'sea', role: 'anfibio', kmh: 30, max: 46, h: 30, radarKm: 150, rcs: 6000, alt: 30, cap: 2, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est', cap: 'est' }, url: W + 'Type_071_amphibious_transport_dock' },
  lst: { name: 'Buque de desembarco (Tipo 072)', kind: 'sea', role: 'desembarco', kmh: 26, max: 31, h: 20, radarKm: 60, rcs: 2000, alt: 20, cap: 1, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est', cap: 'est' }, url: W + 'Type_072A_landing_ship' },
  ferry: { name: 'Transbordador requisado', kind: 'sea', role: 'transbordador', kmh: 28, max: 35, h: 20, radarKm: 25, rcs: 9000, alt: 25, cap: 2, conf: { kmh: 'est', max: 'est', h: 'est', radarKm: 'est', cap: 'est' } },
  virginia: { name: 'Submarino de ataque de EE. UU.', kind: 'sub', role: 'submarino nuclear', kmh: 25, max: 60, h: 90, radarKm: 0, rcs: 1, alt: 0, sonarKm: 50, noise: 0.3, conf: { kmh: 'est', max: 'est', h: 'est', sonarKm: 'est', noise: 'est' }, url: W + 'Virginia-class_submarine' },
  f35: { name: 'F-35A', kind: 'air', role: 'caza furtivo', kmh: 900, max: 1930, h: 2.5, radarKm: 200, rcs: 0.05, alt: 10500, esm: true, conf: { kmh: 'est', max: 'est', h: 'est', radarKm: 'est', rcs: 'est' }, url: W + 'Lockheed_Martin_F-35_Lightning_II' },
  p8: { name: 'P-8A Poseidon', kind: 'air', role: 'patrulla marítima', kmh: 815, max: 907, h: 9, radarKm: 350, rcs: 40, alt: 8000, esm: true, sonarKm: 18, conf: { kmh: 'est', max: 'est', h: 'est', radarKm: 'est' }, url: W + 'Boeing_P-8_Poseidon' },
  costaJP: { name: 'Batería antibuque Tipo 12 (Japón)', kind: 'site', role: 'antibuque', kmh: 0, max: 0, h: 0, radarKm: 60, rcs: 50, alt: 200, conf: { radarKm: 'est' }, url: W + 'Type_12_surface-to-ship_missile' },
  nmesis: { name: 'NMESIS (infantería de marina de EE. UU.)', kind: 'site', role: 'antibuque', kmh: 0, max: 0, h: 0, radarKm: 60, rcs: 50, alt: 200, conf: { radarKm: 'est' }, url: W + 'Navy/Marine_Expeditionary_Ship_Interdiction_System' },
  // --- Portaaviones y guerra electrónica (jam = hasta dónde molesta a un radar, km; naval = opera de cubierta) ---
  j16d: { name: 'J-16D (guerra electrónica)', kind: 'air', role: 'guerra electrónica', kmh: 900, max: 2120, h: 3, radarKm: 0, rcs: 5, alt: 10000, esm: true, jam: 250, conf: { kmh: 'est', max: 'pub', h: 'est', jam: 'est' }, url: W + 'Shenyang_J-16' },
  j15: { name: 'J-15', kind: 'air', role: 'caza', kmh: 900, max: 2300, h: 2.6, radarKm: 140, rcs: 6, alt: 10000, naval: true, conf: { kmh: 'est', max: 'res', h: 'est', radarKm: 'est' }, url: W + 'Shenyang_J-15' },
  j15d: { name: 'J-15D (guerra electrónica)', kind: 'air', role: 'guerra electrónica', kmh: 900, max: 2300, h: 2.6, radarKm: 0, rcs: 6, alt: 10000, naval: true, esm: true, jam: 250, conf: { kmh: 'est', max: 'res', h: 'est', jam: 'est' }, url: W + 'Shenyang_J-15' },
  j35: { name: 'J-35', kind: 'air', role: 'caza furtivo', kmh: 900, max: 2200, h: 2.4, radarKm: 180, rcs: 0.08, alt: 10500, naval: true, conf: { kmh: 'est', max: 'est', h: 'est', radarKm: 'est', rcs: 'est' }, url: W + 'Shenyang_J-35' },
  kj600: { name: 'KJ-600', kind: 'air', role: 'alerta temprana', kmh: 480, max: 693, h: 2.6, radarKm: 400, rcs: 25, alt: 8500, naval: true, esm: true, conf: { kmh: 'est', max: 'pub', h: 'pub', radarKm: 'est' }, url: W + 'Xian_KJ-600' },
  fa18: { name: 'F/A-18E/F', kind: 'air', role: 'caza', kmh: 893, max: 1908, h: 2.6, radarKm: 150, rcs: 2, alt: 10000, naval: true, conf: { kmh: 'pub', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Boeing_F/A-18E/F_Super_Hornet' },
  ea18g: { name: 'EA-18G Growler', kind: 'air', role: 'guerra electrónica', kmh: 893, max: 1900, h: 2.6, radarKm: 150, rcs: 3, alt: 10000, naval: true, esm: true, jam: 300, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est', jam: 'est' }, url: W + 'Boeing_EA-18G_Growler' },
  e2d: { name: 'E-2D Hawkeye', kind: 'air', role: 'alerta temprana', kmh: 474, max: 650, h: 6, radarKm: 470, rcs: 25, alt: 8500, naval: true, esm: true, conf: { kmh: 'res', max: 'res', h: 'res', radarKm: 'est' }, url: W + 'Northrop_Grumman_E-2_Hawkeye' },
  // interferencia de comunicaciones (comms, km): ninguna fuente publica el alcance; 250 es del juego e igual para los tres
  ea37: { name: 'EA-37B Compass Call', kind: 'air', role: 'guerra electrónica', kmh: 850, max: 1012, h: 9, radarKm: 0, rcs: 25, alt: 12500, esm: true, comms: 250, conf: { kmh: 'est', max: 'pub', h: 'est', comms: 'est' }, url: 'https://www.airandspaceforces.com/weapons/ea-37b/' },
  y9lg: { name: 'Y-9LG', kind: 'air', role: 'guerra electrónica', kmh: 550, max: 650, h: 9, radarKm: 0, rcs: 50, alt: 8000, esm: true, comms: 250, conf: { kmh: 'est', max: 'est', h: 'est', comms: 'est' }, url: 'https://www.janes.com/osint-insights/defence-news/defence/chinese-y-9lg-electronic-warfare-aircraft-breaks-cover' },
  // cuatro previstos; vuela en pruebas desde marzo de 2026 y entra en servicio en 2027: acá llega justo
  ec2: { name: 'EC-2 (Japón)', kind: 'air', role: 'guerra electrónica', kmh: 850, max: 917, h: 8, radarKm: 0, rcs: 60, alt: 11000, esm: true, comms: 250, conf: { kmh: 'est', max: 'est', h: 'est', comms: 'est' }, url: 'https://theaviationist.com/2026/03/18/japan-ec-2-flight/' },
  shandong: { name: 'Portaaviones Shandong', kind: 'sea', role: 'portaaviones', kmh: 37, max: 57, h: 30, radarKm: 300, rcs: 20000, alt: 40, esm: true, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Chinese_aircraft_carrier_Shandong' },
  fujian: { name: 'Portaaviones Fujian', kind: 'sea', role: 'portaaviones', kmh: 37, max: 56, h: 30, radarKm: 350, rcs: 22000, alt: 40, esm: true, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Chinese_aircraft_carrier_Fujian' },
  cvn: { name: 'Portaaviones de EE. UU.', kind: 'sea', role: 'portaaviones', kmh: 37, max: 56, h: 90, radarKm: 350, rcs: 25000, alt: 40, esm: true, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Nimitz-class_aircraft_carrier' },
  burke: { name: 'Destructor clase Arleigh Burke', kind: 'sea', role: 'destructor', kmh: 37, max: 56, h: 15, radarKm: 400, rcs: 3500, alt: 32, esm: true, sonarKm: 12, conf: { kmh: 'pub', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Arleigh_Burke-class_destroyer' },
  // --- Civiles (tráfico neutral: hay que distinguirlos) ---
  avion: { name: 'Avión de pasajeros', kind: 'air', role: 'civil', kmh: 850, max: 900, h: 8, radarKm: 0, rcs: 50, alt: 11000, conf: { kmh: 'est' } },
  // Japón: entra con EE. UU. si presta bases
  maya: { name: 'Destructor Aegis clase Maya', kind: 'sea', role: 'destructor', kmh: 37, max: 56, h: 15, radarKm: 400, rcs: 3500, alt: 32, esm: true, sonarKm: 12, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est' }, url: W + 'Maya-class_destroyer' },
  mogami: { name: 'Fragata clase Mogami', kind: 'sea', role: 'fragata', kmh: 33, max: 56, h: 12, radarKm: 200, rcs: 400, alt: 25, esm: true, sonarKm: 11, conf: { kmh: 'est', max: 'pub', h: 'est', radarKm: 'est', rcs: 'est' }, url: W + 'Mogami-class_frigate' },
  taigei: { name: 'Submarino clase Taigei', kind: 'sub', role: 'submarino diésel', kmh: 15, max: 37, h: 60, radarKm: 0, rcs: 1, alt: 0, sonarKm: 38, noise: 0.35, snorkel: true, conf: { kmh: 'est', max: 'pub', h: 'est', sonarKm: 'est', noise: 'est' }, url: W + 'Taigei-class_submarine' },
  carguero: { name: 'Buque mercante', kind: 'sea', role: 'civil', kmh: 26, max: 40, h: 40, radarKm: 25, rcs: 8000, alt: 25, conf: { kmh: 'est' } },
};
