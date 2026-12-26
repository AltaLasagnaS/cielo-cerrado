// @ts-check
// Armas del teatro. km = alcance; kmh = velocidad de crucero; kg = cabeza de guerra.
// cls: aam (aire-aire), sam (superficie-aire), ashm (antibuque), strike (contra tierra), torp (torpedo).
// conf 'pub' = ficha pública citada; 'est' = estimación. TODAS las probabilidades de derribo (pk) son
// estimaciones del juego: nadie publica las reales.
const W = 'https://en.wikipedia.org/wiki/';
// cls 'arm' = antirradiación (sigue la emisión de un radar). pk = contra aviones; pkm = contra misiles de
// crucero: 0,70 es el valor de CSIS (2023, pp. 31 y 79; NPS da 0,60–0,80); los de corto alcance van un poco abajo.
export const WEAPONS = {
  aim120: { name: 'AIM-120C', cls: 'aam', km: 90, kmh: 4900, kg: 20, pk: 0.4, conf: 'pub', url: W + 'AIM-120_AMRAAM' },
  aim9: { name: 'AIM-9X', cls: 'aam', km: 30, kmh: 3000, kg: 9, pk: 0.65, conf: 'pub', url: W + 'AIM-9_Sidewinder' },
  tc2: { name: 'Tien Chien II', cls: 'aam', km: 100, kmh: 4900, kg: 22, pk: 0.33, conf: 'pub', url: W + 'Sky_Sword_II' },
  pl15: { name: 'PL-15', cls: 'aam', km: 150, kmh: 5500, kg: 25, pk: 0.4, conf: 'pub', url: W + 'PL-15' },
  pl10: { name: 'PL-10', cls: 'aam', km: 20, kmh: 3000, kg: 10, pk: 0.65, conf: 'est', url: W + 'PL-10' },
  sm2: { name: 'SM-2MR', cls: 'sam', km: 150, kmh: 3700, kg: 62, pk: 0.55, pkm: 0.7, conf: 'est', url: W + 'RIM-66_Standard' },
  sm6: { name: 'SM-6', cls: 'sam', km: 240, kmh: 4300, kg: 64, pk: 0.55, pkm: 0.7, abm: { km: 60, pk: 0.5 }, conf: 'est', url: W + 'RIM-174_Standard_ERAM' },
  tc2n: { name: 'TC-2N', cls: 'sam', km: 30, kmh: 3500, kg: 22, pk: 0.45, pkm: 0.6, conf: 'est', url: W + 'Sky_Sword_II' },
  hhq9: { name: 'HHQ-9', cls: 'sam', km: 120, kmh: 4900, kg: 180, pk: 0.55, pkm: 0.7, conf: 'pub', url: W + 'HQ-9' },
  hq16: { name: 'HQ-16', cls: 'sam', km: 40, kmh: 3500, kg: 60, pk: 0.5, pkm: 0.6, conf: 'pub', url: W + 'HQ-16' },
  pac3: { name: 'Patriot PAC-3', cls: 'sam', km: 80, kmh: 6170, kg: 8, pk: 0.6, pkm: 0.7, abm: { km: 40, pk: 0.65 }, conf: 'pub', url: W + 'MIM-104_Patriot' },
  thaad: { name: 'THAAD', cls: 'sam', km: 200, kmh: 10000, kg: 1, pk: 0, abm: { km: 200, pk: 0.6 }, conf: 'est', url: W + 'Terminal_High_Altitude_Area_Defense' },
  // alcance discutido: 200 km según la ficha, 45 a 70 km según otras fuentes (INVESTIGACION §9)
  tk3: { name: 'Tien Kung III', cls: 'sam', km: 200, kmh: 8500, kg: 90, pk: 0.55, pkm: 0.7, abm: { km: 40, pk: 0.45 }, conf: 'est', url: W + 'Sky_Bow' },
  harpoon: { name: 'Harpoon', cls: 'ashm', km: 124, kmh: 864, kg: 221, conf: 'pub', url: W + 'Harpoon_(missile)' },
  hf2: { name: 'Hsiung Feng II', cls: 'ashm', km: 160, kmh: 1040, kg: 180, conf: 'pub', url: W + 'Hsiung_Feng_II' },
  hf3: { name: 'Hsiung Feng III', cls: 'ashm', km: 150, kmh: 3500, kg: 225, fast: true, conf: 'pub', url: W + 'Hsiung_Feng_III' },
  yj83: { name: 'YJ-83', cls: 'ashm', km: 180, kmh: 1100, kg: 190, conf: 'pub', url: W + 'YJ-83' },
  yj18: { name: 'YJ-18', cls: 'ashm', km: 400, kmh: 1000, kg: 200, fast: true, conf: 'pub', url: W + 'YJ-18' },   // supersónico al final
  yj12: { name: 'YJ-12', cls: 'ashm', km: 460, kmh: 3200, kg: 300, fast: true, conf: 'pub', url: W + 'YJ-12' },
  mk48: { name: 'Torpedo Mk 48', cls: 'torp', km: 27, kmh: 100, kg: 293, pk: 0.6, vs: ['sea', 'sub'], conf: 'pub', url: W + 'Mark_48_torpedo' },
  type89: { name: 'Torpedo Tipo 89', cls: 'torp', km: 39, kmh: 100, kg: 267, pk: 0.5, vs: ['sea', 'sub'], conf: 'est', url: W + 'Type_89_torpedo' },
  yu6: { name: 'Torpedo Yu-6', cls: 'torp', km: 45, kmh: 100, kg: 300, pk: 0.4, vs: ['sea', 'sub'], conf: 'pub', url: W + 'Yu-6_torpedo' },
  mk46: { name: 'Torpedo liviano Mk 46', cls: 'torp', km: 11, kmh: 74, kg: 44, pk: 0.4, vs: ['sub'], conf: 'pub', url: W + 'Mark_46_torpedo' },
  nsm: { name: 'NSM', cls: 'ashm', km: 185, kmh: 1000, kg: 125, conf: 'pub', url: W + 'Naval_Strike_Missile' },
  type12: { name: 'Tipo 12', cls: 'ashm', km: 200, kmh: 1100, kg: 200, conf: 'est', url: W + 'Type_12_surface-to-ship_missile' },
  // se citan ~400 km, sin confirmar; el juego usa 300 (diseño)
  type17: { name: 'Tipo 17', cls: 'ashm', km: 300, kmh: 1100, kg: 200, conf: 'est', url: W + 'Type_12_surface-to-ship_missile' },
  // 600 km es lo que usa CSIS (pp. 88–89); la ficha estima 926 y el fabricante solo dice «más de 370»
  lrasm: { name: 'LRASM', cls: 'ashm', km: 600, kmh: 900, kg: 450, seek: 45, conf: 'pub', url: W + 'AGM-158C_LRASM' },
  df26: { name: 'DF-26', cls: 'strike', km: 4000, kmh: 12000, kg: 1200, ballistic: true, conf: 'est', url: W + 'DF-26' },
  // nunca se probó en público contra un blanco que se mueva: la mitad falla aunque nadie lo intercepte (diseño)
  df21d: { name: 'DF-21D', cls: 'ashm', km: 1500, kmh: 12000, kg: 600, ballistic: true, fast: true, miss: 0.5, conf: 'est', url: W + 'DF-21' },
  yj91: { name: 'YJ-91', cls: 'arm', km: 120, kmh: 4300, kg: 90, fast: true, pk: 0.35, hard: 0.5, conf: 'pub', url: W + 'YJ-91' },
  df15: { name: 'DF-15', cls: 'strike', km: 700, kmh: 6500, kg: 600, ballistic: true, conf: 'est', url: W + 'DF-15' },
  df16: { name: 'DF-16', cls: 'strike', km: 900, kmh: 8000, kg: 1000, ballistic: true, conf: 'est', url: W + 'Dongfeng_(missile)' },
  // cohete barato: 500 km y 480 kg (Stimson 2026). Menos preciso que un DF-15B, por eso corta la mitad (diseño)
  pch191: { name: 'PCH-191', cls: 'strike', km: 500, kmh: 5000, kg: 480, ballistic: true, cut: 0.12, conf: 'est', url: 'https://www.stimson.org/2026/runway-trap-how-chinese-missiles-and-rockets-could-neutralize-taiwans-air-force/' },
  cj10: { name: 'CJ-10', cls: 'strike', km: 1500, kmh: 850, kg: 500, conf: 'pub', url: W + 'CJ-10_(missile)' },
};

/** Carga por plataforma (cargas jugables: estimaciones a partir de las fichas). ciws: armas de último recurso. */
export const LOADS = {
  f16v: { aire: { aim120: 4, aim9: 2 }, antibuque: { harpoon: 2, aim9: 2 } },
  fck1: { aire: { tc2: 2, aim9: 2 } },
  f35: { aire: { aim120: 4 } }, p8: { aire: { mk46: 5 }, antibuque: { harpoon: 4 } },
  p3c: { aire: { mk46: 4 } }, y8: { aire: { mk46: 4 } },
  j16: { aire: { pl15: 4, pl10: 2 }, antibuque: { yj83: 4, pl10: 2 } },
  j10: { aire: { pl15: 4, pl10: 2 } },
  j16d: { sead: { yj91: 4, pl15: 2 } }, j15d: { aire: { pl10: 2 } }, ea18g: { aire: { aim120: 2 } },
  j15: { aire: { pl15: 4, pl10: 2 }, antibuque: { yj83: 4, pl10: 2 } }, j35: { aire: { pl15: 4, pl10: 2 } },
  fa18: { aire: { aim120: 4, aim9: 2 }, antibuque: { lrasm: 4, aim9: 2 } },
  maya: { sm6: 8, sm2: 56, type17: 8, mk46: 6 }, mogami: { type17: 8, mk46: 6 }, taigei: { type89: 18 },
  burke: { sm6: 24, sm2: 48, mk46: 6 },
  j20: { aire: { pl15: 4, pl10: 2 } },
  h6: { antibuque: { yj12: 4 } },
  kidd: { sm2: 68, harpoon: 8, mk46: 6 }, kang: { tc2n: 32, hf2: 8, mk46: 6 }, tuo: { tc2n: 16, hf3: 4, hf2: 8 },
  t055: { hhq9: 64, yj18: 16, mk46: 6 }, t052d: { hhq9: 40, yj18: 8, mk46: 6 }, t054a: { hq16: 32, yj83: 8, mk46: 6 },
  hailung: { mk48: 14 }, yuan: { yu6: 12 }, shang: { yu6: 16 }, virginia: { mk48: 24 },
  samTW: { pac3: 32, tk3: 48 }, samCN: { hhq9: 64 }, thaad: { thaad: 24 }, costaTW: { hf3: 12, harpoon: 24 }, costaJP: { type12: 12 }, nmesis: { nsm: 8 },
};
export const CIWS = { maya: 2, mogami: 2, cvn: 3, shandong: 3, fujian: 3, burke: 2, kidd: 2, kang: 1, tuo: 1, t055: 2, t052d: 2, t054a: 2, anfibio: 2, lst: 1 };
/** Cuántos impactos "de 200 kg" aguanta cada objetivo de superficie. */
export const HULL = { maya: 4, mogami: 3, taigei: 1.5, cvn: 10, shandong: 8, fujian: 9, burke: 4, kidd: 4, kang: 3, tuo: 1.5, t055: 5, t052d: 4, t054a: 3, ccg: 2, milicia: 0.6, carguero: 3.4, samTW: 2, thaad: 2, samCN: 2, costaTW: 2, costaJP: 2, nmesis: 1.5, radarTW: 2, radarCN: 2, hailung: 1.5, yuan: 1.5, shang: 2, mcm: 1, anfibio: 5, lst: 1.8, ferry: 4, virginia: 2 };
/** Contra tierra: parte de los misiles que igual falla. */
export const SOFT_KILL = 0.3;
/** Defensa de buques según CSIS (*The First Battle of the Next War*, pp. 30–32): 15 % no funciona, 10 % yerra
 *  (coincide con el 91 % histórico contra mercantes), las defensas de punto y la guerra electrónica paran el
 *  70 % de lo que llega, y en 1 de cada 20 salvas la defensa no reacciona. Un cruce contra supersónicos, dos
 *  contra subsónicos, con dos interceptores por misil. */
export const SHIP_DEFENSE = { works: 0.85, aim: 0.9, terminal: 0.7, asleep: 0.05, perMissile: 2 };
/** Pistas. hours: reparación por corte. Taiwán declara 4 h para todo el proceso y Stimson 2026 supone 24; se usa 8, el
 *  valor de RAND y Stimson para EE. UU. strips: cortes sin reparar que dejan en tierra a los cazas (diseño, §9).
 *  cut: 6 misiles dan 80 % de cortar una pista según Defensa de Taiwán, o sea ~24 % cada uno. */
export const RUNWAY = { cut: 0.24, hours: 8, strips: 2, maxHours: 72 };
/** Aviones que necesitan la pista entera (Stimson 2024: 2.134 × 45 m; a un caza le alcanzan 1.524 × 15 m). */
export const LONG_RUNWAY = ['p3c', 'p8', 'y8', 'h6', 'kj500'];
/** Parte de los aviones que está bajo refugio (diseño). Chiashan es una base excavada en la montaña; Guam no tiene
 *  refugios (Anderson y Press 2025), Kadena tiene algunos. */
export const SHELTER = { hualien: 0.85, chiayi: 0.35, cck: 0.35, hsinchu: 0.35, kadena: 0.35 };
/** Aviones al alcance de cada misil que llega: ojiva única contra la pista, submuniciones contra la plataforma. */
export const PARKED = { pista: 1, aviones: 2, kill: 0.65, cut: 0.25 };
/** Grupos aéreos embarcados. Cantidades de diseño, por debajo de lo publicado (36 J-15; 40+; 44+ de combate).
 *  turn y fuel: Japón cuenta despegues y aterrizajes; en paz da 15 a 25 salidas por día y un pico de ~40 (USNI). */
export const AIR_WINGS = {
  shandong: { air: { j15: 24 }, arms: {}, fuel: 50, turn: 150 },
  fujian: { air: { j15: 16, j35: 8, j15d: 2, kj600: 2 }, arms: {}, fuel: 100, turn: 90 },
  cvn: { air: { fa18: 40, ea18g: 4, e2d: 4 }, arms: { lrasm: 96 }, fuel: 180, turn: 60 },
};
/** Misiles contra tierra de China disponibles en el escenario (una fracción jugable del arsenal). */
export const CN_STOCK = { df15: 90, df16: 60, cj10: 60, pch191: 64, df26: 24, df21d: 24 };
