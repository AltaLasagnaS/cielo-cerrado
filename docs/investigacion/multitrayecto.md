# Multitrayecto: cómo se agregaría

Diciembre de 2026. **Ya están en el juego la detección, el error de puntería y la cobertura sobre el mar, como opción apagada** ([FISICA.md](../FISICA.md) §2 y §7). Falta el reflejo en tierra firme. Los números de la tabla son cálculos propios con el modelo de abajo, no mediciones.

## Qué es

A un blanco que vuela muy bajo el radar lo ve dos veces: directo y reflejado en el suelo o el mar. Los dos ecos llegan casi juntos. Si coinciden, se suman y el blanco se ve mejor; si llegan opuestos, se anulan y desaparece. Al avanzar, el blanco pasa por zonas donde se ve y zonas donde no.

Hay dos efectos distintos:

1. **Detección:** la señal sube y baja con la distancia y la altura.
2. **Puntería en altura:** a uno o dos anchos de haz del horizonte, el radar puede apuntar entre el blanco y su reflejo.

## Qué ya hay en el juego

Horizonte 4/3, relieve, clutter de suelo y mar por estado del mar, y altura mínima de tiro (`sam.altMin`).

- **Riesgo de contar dos veces.** El modelo de clutter usa datos de reflectividad que ya incluyen propagación (σ°F⁴; ver [datos-fisica-clutter.md](datos-fisica-clutter.md)). El factor nuevo iría solo sobre el eco del **blanco**, no sobre el clutter.
- `sam.altMin` ya representa en parte la dificultad de apuntar bajo.

## Modelo propuesto para la detección

Dos rayos, el modelo clásico de libro:

```
F² = 1 + ρ² − 2ρ·cos(4π·h1·h2 / (λ·R))      h1, h2: alturas efectivas sobre la Tierra 4/3
ρ  = exp(−2·(2π·σh·sen ψ / λ)²)             σh: rugosidad; ψ: ángulo de rebote
alcance efectivo = alcance de hoy × F       (el eco cambia con F⁴ y el alcance con su raíz cuarta)
```

F va de 0 (no se ve) a 2 (se ve al doble de distancia). Tierra rugosa: ρ ≈ 0 y F ≈ 1, o sea, como hoy.

Antena a 10 m, sobre el mar en calma:

| Banda | Altura del blanco | 5 km | 10 km | 15 km | 20 km | 25 km |
|---|---|---:|---:|---:|---:|---:|
| X | 10 m | 1,35 | 2,00 | 1,17 | 0,35 | 0,01 |
| X | 50 m | 1,99 | 0,07 | 1,42 | 0,34 | 1,89 |
| C | 10 m | 1,71 | 1,48 | 0,67 | 0,19 | 0,01 |
| C | 50 m | 1,97 | 1,80 | 0,29 | 1,94 | 1,72 |
| VHF | 10 m | 0,12 | 0,05 | 0,02 | 0,01 | 0,00 |
| VHF | 50 m | 0,63 | 0,30 | 0,17 | 0,10 | 0,06 |

Con mar gruesa, en banda X y blanco a 50 m, el hueco de 10 km se llena: F pasa de 0,07 a 0,83.

**Lo que enseña:** en X y C aparecen franjas ciegas angostas. En VHF el efecto es parejo y muy fuerte: un radar métrico casi no ve blancos rasantes sobre el mar.

## Dónde iría

| Paso | Dónde | Qué |
|---|---|---|
| 1 | `physics/multipath.js` (nuevo) | Función pura con F; pruebas contra casos límite (ρ = 0 → F = 1; máximo y mínimo teóricos) |
| 2 | `physics/radar.js#detR` | Multiplicar el alcance por F, solo si el punto de rebote cae sobre el mar o terreno liso y tiene línea de vista |
| 3 | `data/weather.js` | Usar el estado del mar que ya existe para σh |
| 4 | `physics/coverage.js` | Mostrarlo en el mapa de cobertura; las franjas angostas pueden necesitar un promedio |
| 5 | Academia y Ayuda | Concepto con un gráfico interactivo |
| 6 | Más adelante | Error de puntería en altura |

## Cuidados

- **Es [sim]:** cambia las golden y exige rehacer la calibración. Los escenarios de Odesa son los más afectados.
- **Franjas demasiado perfectas.** La antena y el blanco reales no son puntos y las olas se mueven. Conviene limitar F (por ejemplo, entre 0,3 y 1,7; a definir) o promediar en altura.
- **El radar cambia de frecuencia.** Los que tienen `radar.agile` corren las franjas de lugar pulso a pulso: se les aplicaría un promedio.
- **Costo de cálculo:** una búsqueda del punto de rebote por radar, blanco y barrido. Se puede usar la fórmula aproximada.

## Qué falta averiguar

- Rugosidad σh por estado del mar, con fuente.
- Reflexión real de suelo por tipo de terreno: hoy el relieve no distingue agua dulce, campo o ciudad.
- Error de altura de cada radar a baja elevación. No se encontró por sistema; quedaría como estimación.

## Recomendación

Hacer primero solo la detección **sobre el mar**, como opción apagada, y medir cuánto cambian Odesa y los casos de calibración antes de dejarla prendida.

## Fuentes

Se consultaron por buscador (resúmenes, no el texto completo). La fórmula de dos rayos y la de rugosidad son de libro y **falta cotejarlas** con estas fuentes antes de programarlas.

- [Curso de radar IEEE New Hampshire, efectos de propagación](https://www.slideshare.net/slideshow/radar-2009-a-5-propagation-effects/58231387): el efecto total se expresa con F⁴; la reflexión es cercana a 1 en mar liso y a 0 en tierra rugosa.
- [DTIC ADA200114](https://apps.dtic.mil/sti/pdfs/ADA200114.pdf): rugosidad del mar y factor de lóbulos.
- [DTIC ADA001064](https://apps.dtic.mil/sti/pdfs/ADA001064.pdf) y [AD0725108](https://apps.dtic.mil/sti/pdfs/AD0725108.pdf): seguimiento a baja elevación.
- Barton, "Low-Angle Tracking", *Proc. IEEE* 62(6), 1974, pp. 687–704: citado por otras fuentes, no leído.
