# Campaña «Estrecho 2027»: plan

Base: [INVESTIGACION.md](INVESTIGACION.md).

## La idea

Un CMO más liviano: das **misiones y reglas**, las unidades se manejan solas, y vos intervenís cuando importa. Tiempo continuo con aceleración y pausa automática ante novedades. Todo dato con fuente o marcado como estimación.

## ¿Hace falta lo naval?

**Sí.** Sin buques, submarinos, minas y misiles antibuque no hay bloqueo ni desembarco. Es la parte más grande del trabajo.

## Qué se reusa y qué es nuevo

El juego actual trabaja en zonas de unas decenas o cientos de kilómetros. El teatro tiene miles.

- **Se reusa:** física de radar y de interceptores, clima, semilla y repetición, debrief, guardado, la forma de citar datos.
- **Nuevo:** mapa del Pacífico sobre Tierra redonda, motor de teatro (bases, aviones con combustible, buques, submarinos, salvas, daño a pistas), logística, política y la interfaz.
- Va en el **mismo proyecto**, como modo aparte. El simulador actual queda igual.

## La campaña

Año 2027, ficticio. Arranca jugando por **Taiwán y sus aliados**. Los personajes son cargos, sin nombres ni frases inventadas de personas reales.

| Acto | Misiones | Qué se aprende |
|---|---|---|
| 0. Zona gris (primavera) | 1. Incursiones en la zona de identificación · 2. Cuarentena de los guardacostas | Vigilar sin disparar primero |
| 1. Bloqueo | 3. Convoy a Keelung · 4. Cacería de submarinos · 5. Minas en Kaohsiung | Energía: 10 días de gas |
| 2. Islas externas | 6. Pratas · 7. Kinmen y Matsu | Qué defender y qué no |
| 3. Golpe de misiles | 8. La primera noche (reusa el motor actual) · 9. Sacar los aviones de las pistas | Dispersión y munición |
| 4. Desembarco | 10. La travesía · 11. Las playas del norte · 12. El puerto | Hundir el transporte antes de que descargue |
| 5. Guerra ampliada | 13. Bashi y Miyako · 14. Guam | Primera y segunda cadena |

**Ramas:** según cómo termine cada misión cambian la escalada, cuándo entra EE. UU., si Japón y Filipinas prestan bases, la moral, la energía y la munición que queda. Varios finales: disuasión, alto el fuego negociado, bloqueo que quiebra, cabecera de playa consolidada, escalada nuclear (termina la partida; no se juega).

Después: jugar del lado chino.

## La interfaz (estilo Fleet Command, paleta nueva)

Pantalla fija en paneles, como los simuladores de fines de los 90:

- **Vista 3D grande:** buques, aviones y misiles; seguir una unidad o cámara libre.
- **Mapa táctico** con simbología propia y **mapa de teatro** con las tres cadenas.
- **Ficha de unidad** con silueta y botonera de órdenes.
- **Parte del oficial de guardia**, con voz escrita, y misiones en curso.
- Paleta: grafito y ámbar, propias en celeste, hostiles en coral. Gráficos y sonidos originales, nada copiado.

## Que se maneje solo sin perder realismo

- **Misiones:** patrulla aérea, caza antisubmarina, escolta, ataque, baterías costeras.
- **Doctrina:** armas libres o restringidas, cuándo emitir, cuánta munición guardar.
- **Pausa automática** en contacto nuevo, lanzamiento, daño o decisión política.
- La computadora rival usa **solo lo que sus sensores ven**.

## Etapas

**Estado:** E1 a E8 tienen una primera versión jugable: 14 misiones, decisiones, siete finales y tres misiones del lado chino. **Contra CSIS:** jugando la misión 11 en automático con EE. UU. y Japón adentro (5 corridas), se hunden de 21 a 24 de los 24 transportes y la invasión fracasa en 4 de 5; CSIS da ~90 % de la flota anfibia perdida y fracaso. Los parámetros se ajustaron para llegar a ese orden, así que es una coincidencia buscada, no una validación; además la misión dura 2 días y el juego de CSIS, semanas. Esa medición es de la primera versión.

**Segunda tanda (mejoras):** la computadora china tiene un plan (oleadas que llegan juntas, paquetes contra buques con escolta, cobertura de la flota, blancos elegidos con lo que cree saber); la munición sale de un depósito que se arrastra entre misiones; Kadena, Ishigaki y Batanes están en la carta cuando corresponde; la misión en curso se guarda sola; hay un oficial de guardia que aconseja y un análisis final con causas. **Contra CSIS, de nuevo:** misión 11 en automático con EE. UU. y Japón, 5 corridas: la invasión fracasa en las 5 y se pierden los 24 transportes. Es algo más favorable a Taiwán que el ~90 % de CSIS, y sigue siendo un ajuste de diseño, no una validación.

**Tercera tanda (fuentes, portaaviones y guerra electrónica):** la defensa de buques, las pistas y el LRASM se recalibraron con fuentes; hay portaaviones de los tres lados que importan (Shandong, Fujian, uno de EE. UU.), interferencia, misiles antirradiación, dos pistas de ruta, tres misiones chinas más (cegar la isla, bloqueo, duelo de portaaviones) y un duelo del lado estadounidense en práctica libre. El cruce de estudios y la lista de páginas por leer están en [INVESTIGACION.md §9](INVESTIGACION.md). **Contra CSIS, tercera medición:** misión 11 en automático con EE. UU. y Japón, 5 corridas: la invasión fracasa en las 5 y se hunden de 21 a 23 de los 24 transportes (93 %, contra ~90 % en CSIS). Sigue siendo un ajuste buscado, no una validación.

**Cuarta tanda (fuentes leídas en navegador y Japón):** pistas con dos umbrales, misiles contra la pista o contra los aviones, refugios por base, cohetes PCH-191 y escuadra japonesa. Lo adoptado y lo descartado está en `INVESTIGACION.md` §9.

**Falta:** pérdidas aliadas en tierra comparables a las de CSIS (mejoró, pero las misiones duran horas y Kadena recibe pocos misiles), material de reparación que se agota, reserva china de misiles, ciberataques y reabastecimiento en vuelo.

Cada etapa termina en algo que se puede abrir y probar.

| Etapa | Qué vas a poder hacer | Incluye |
|---|---|---|
| **E1. El mapa y la consola** | Recorrer el teatro con la interfaz nueva y mover grupos de buques y aviones | Costas reales, distancias sobre Tierra redonda, paneles, vista 3D del mar |
| **E2. Ver y que te vean** | Patrullar, detectar y decidir qué creer | Radar, escucha, bases y combustible; inteligencia propia de cada bando (militar y pública, con demora y errores), intercambio con aliados y duda sobre EE. UU. |
| **E3. Disparar** | Combates aéreos y salvas antibuque; misiles contra bases | Munición, defensa por capas, daño a pistas y refugios |
| **E4. Primer acto jugable** | Misiones 1 a 3 con parte final | Automatización, doctrina, energía y convoyes |
| **E5. Bajo el agua** | Misiones 4 y 5 | Submarinos, sonar simplificado, minas |
| **E6. Desembarco** | Misiones 10 a 12 | Travesía, descarga, frente terrestre por casillas |
| **E7. Campaña completa** | Las 14, con ramas y finales | Política, aliados, segunda cadena |
| **E8. Del otro lado** | Jugar como China | |

**Control de realismo:** desde la E6, el caso base tiene que caer cerca de los resultados de CSIS (flota anfibia muy dañada, grandes pérdidas aliadas en tierra). Si no, se revisa el modelo y no los números para que «dé bien».

**Riesgos:** la E3 y la E6 son las más grandes; el 3D con muchas unidades puede pesar en el celular; el juego se pensará primero para computadora.

## Decisiones tuyas

1. ¿Arrancamos del lado de Taiwán y aliados? (recomendado)
2. ¿La primera entrega es la E1, mapa y consola? (recomendado)
3. ¿El boceto va por buen camino o querés cambiar paleta o disposición?
