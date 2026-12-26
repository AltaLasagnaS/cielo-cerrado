# Anderson y Press, *Access Denied?* (2025)

**Autores:** Nicholas Anderson y Daryl Press · *International Security* 50(1), verano de 2025, pp. 118–151
**Enlace:** https://doi.org/10.1162/ISEC.a.7 (abrió completo en Chrome, sin iniciar sesión)
**Confianza:** [A]. Leído el cuerpo del artículo. Faltan la mayoría de las notas y el apéndice en línea. Los autores dicen que el modelo es público: conviene bajarlo.

**Idea central:** las bases de EE. UU. son tan vulnerables que el plan actual arriesga una derrota. Dispersarse no alcanza. Conviene combinar refugios, defensa antimisil e interferencia local.

## Modelo

Treinta días, tres módulos que interactúan cada día:

1. **Salidas:** hasta 25 aeródromos elegidos entre 74, según distancia, velocidad y tiempo en tierra. Máximo dos barridas por día.
2. **Misiles chinos:** contra refugios (ojiva unitaria, impacto directo) y aviones estacionados (submuniciones).
3. **Combate aéreo:** China mantiene patrullas continuas y EE. UU. llega en oleadas concentradas.

| Parámetro | Base |
|---|---|
| Cazas de EE. UU. | 450 |
| Aviones chinos sobre Taiwán | ~600, una salida diaria cada uno |
| Patrullas chinas | ~24 turnos de una hora |
| Confiabilidad del misil | 90 % |
| Intercepción de balísticos | 30 % |
| Intercepción de crucero | 80 % |
| CEP, balísticos / crucero | 20 m / 10 m (escenario con 300 refugios) |
| Misiles chinos en reserva | 33 % |
| Refugios existentes | 144, en Japón y Filipinas; ninguno en territorios de EE. UU. |

## Resultados: aviones de EE. UU. perdidos en 30 días

| Escenario | Pérdidas |
|---|---|
| 6 bases grandes | 424 (94 %) |
| 15 bases | 330 [B, FlightGlobal] |
| 24 bases | 299 (67 %) |
| 24 bases + interferencia | ~250 |
| 24 bases + interferencia + defensa antimisil al 60 % | algo más de 200 (45 %) |
| 24 bases + 300 refugios | 208 |
| **24 bases + 300 refugios + interferencia + defensa** | **52** |

- Con 24 bases y sin mejoras se pierden más de 200 aviones **en la primera semana**.
- En el mejor escenario, 1.000 simulaciones dan entre 33 y 97 (percentiles 10 y 90), con ~100 salidas de ataque diarias.

### Rotar entre bases (doctrina ACE)

- Sin degradar los sensores chinos: más de 380 pérdidas, **peor** que la dispersión simple.
- Con los sensores totalmente degradados: casi 300, parecido a la dispersión simple.
- Motivo: rotar obliga a usar bases chicas y sin refugios, y mudarse lleva más tiempo que un pase de satélite.
- Además empuja a atacar los sensores chinos muy temprano, lo que acelera la escalada.

## Sensibilidad (24 bases + 300 refugios, base 208)

| Variable | Cambio | Pérdidas |
|---|---|---|
| **Precisión china** | 50 % mejor | 332 |
| | 50 % peor | 127 |
| Defensa contra balísticos | 15 % / 45 % | +33 / −33 |
| Reserva china | 20 % / 46 % | +25 / −40 |

De 36 variables, 33 mueven poco o moderadamente el resultado. Estas tres son las que hay que calibrar.

## Costos

Un refugio cuesta USD 5–15 millones. Atacarlo exige varios misiles de USD 10–20 millones cada uno. Ahí la relación de costos favorece al defensor, al revés que con los interceptores.

## Advertencias

- Solo modela aviación basada en tierra, no portaaviones ni submarinos.
- Solo cuenta aviones destruidos. No modela combustible, personal ni pistas: los autores consideran ineficiente atacar pistas.
- **Contradice a Stimson** en ese punto (fichas 01 y 02).

## Para el juego [Diseño]

- Kadena y Guam: separar aviones en refugio y al aire libre, con dos tipos de ojiva.
- La interferencia local debe **aumentar el error del misil**, no bajar la probabilidad de intercepción.
- Para la prueba de balance, correr 24 bases sin mejoras y ver si quedan cerca de 300 perdidos en 30 días.
- La reserva china del 33 % es un buen parámetro para la IA.
