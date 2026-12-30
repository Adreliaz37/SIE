# Fénix · SIE

Plataforma personal para preparar el **FINRA Securities Industry Essentials (SIE)**. Explicaciones en español, términos y
preguntas en inglés como en el examen. Un solo usuario, con login.

> No afiliada a FINRA. El contenido es material de estudio redactado con ayuda de IA y marcado **Borrador** hasta verificarse
> contra la fuente oficial que cada unidad enlaza. No contiene preguntas reales del examen ni texto de libros comerciales.

## Qué hay dentro

| Área | Qué hace |
| --- | --- |
| **Hoy** (inicio) | Un botón, “Empezar lo de hoy”, y tres datos: horas de la semana, último porcentaje y días al examen. El botón abre el bloque de la hora: comida, casa, examen de fin de semana o cierre. |
| **Lo demás** | Segunda pantalla: libros, reflexiones, conceptos, errores, calendario, cursos y eventos, y las demás formas de estudiar. |
| **Conceptos** | 24 conceptos en cinco semanas. Cada uno con su escalera de cinco niveles, diagrama de quién paga, quién recibe y quién carga el riesgo, y 20 preguntas originales. Dominado = 9 de 10 en preguntas nuevas, y otra vez tres días después. |
| **Tu semana** | Horas, porcentajes por sección y concepto, lo más débil, la decisión sobre la fecha y tres preguntas privadas. |
| **Tablero** | Calificación estimada (ponderada 16/44/31/9 como el examen), meta diaria, racha, cifra y trampa del día, siguiente paso. |
| **Para ti** | Feed que mezcla preguntas, reels, cifras, trampas, esquemas y noticias. Thompson sampling por tipo de tarjeta + diversidad + regla del 85 %. |
| **Explícamelo fácil** | 138 reels con analogías (Pancho el chango y su puesto de plátanos) y una pregunta de comprobación. |
| **Series** | Filas tipo streaming: continuar, sagas, trampas, cifras, ciclos, cada sección como temporada. |
| **El SIE completo** | Los 23 códigos del outline como capítulos de un libro: lección, esquemas, cifras, reglas, preguntas. Página X de 1000. |
| **Práctica** | Eliges, dices si estabas seguro, dudaste o adivinaste, y ves el porqué de cada opción. Lo adivinado cuenta como error. |
| **Exámenes** | Completo (80 preguntas, 75 con puntaje, 105 min, sin pausas), uno por fin de semana, y minis. Preguntas apartadas que no salen antes. |
| **Repaso espaciado** | Tarjetas con intervalos 1·3·7·14·30·60 días; fallar = mañana. |
| **Juegos** | Contrarreloj, Empareja, Cifras (valor vigente vs. anterior), Verdadero/Falso. |
| **Mapa 3D** | 780+ vértices y 900+ aristas (three.js): lentes por sección, por dominio (“lo que sé”) y por tipo; rutas entre ideas; recorridos “qué va después de qué”. |
| **Esquemas y ciclos** | Diagramas (balancín de bonos, curva, liquidación, fechas del dividendo, payoffs de opciones, reguladores…) y secuencias. |
| **Biblioteca** | Leyes, reglas, cifras, fórmulas, trampas y cambios con fecha, con su estado el día del examen. |
| **Noticias** | SEC, Fed, FINRA y búsquedas de Google News, agrupadas y clasificadas contra el outline con “Para tu SIE”. Se refrescan cada 3 h. |
| **Progreso / Calendario** | Curvas, motivos de error (no sabía, confundí, leí mal), insignias; seis semanas con su meta. |

Las reglas del plan viven en `app/js/plan.mjs` (puras, con pruebas en `test/plan.test.js`) y su calendario en `app/js/plan-data.mjs`. `node scripts/check-plan.mjs` revisa los conceptos.

Búsqueda global con `Ctrl K` o `/`. Temas claro, discreto (para la oficina) y oscuro.

## Cifras según la fecha del examen (5-feb-2027)

Regalos $300 (RN 26-05) · espera tras reprobar 15/15/60 días desde el 19-ene-2027 (antes 30/30/180) · Rules 3270/3280 vigentes (3290 entra
25-oct-2027) · IRA $7,500 (+$1,100) · 401(k) $24,500 · SIMPLE $17,000 · liquidación T+1. Las cifras con fecha cambian solas
si se mueve la fecha del examen en Ajustes.

## Correr local

```bash
npm install
npm run user:hash -- ana "Ana"   # pide la contraseña y imprime el JSON de SIE_USERS
SIE_USERS='[{"u":"ana","name":"Ana","hash":"..."}]' npm run dev
```

`npm test` (node:test), `npm run check` (valida el contenido), `npm run news` (lee los feeds y escribe `data/news.json`).

## Variables

| Variable | Para qué |
| --- | --- |
| `SIE_EXAM` | Opcional. JSON `{"day":"AAAA-MM-DD","at":"HH:MM","place":"..."}`: hora y lugar del examen. Solo en el servidor, nunca en el código. |
| `SIE_USERS` | JSON `[{"u","name","hash"}]` (hash scrypt de `npm run user:hash`). Obligatoria. |
| `SESSION_SECRET` | Firma de la cookie. Obligatoria en producción. |
| `STATE_REPO`, `STATE_GITHUB_TOKEN` | Opcional: guarda el progreso en `state/<usuario>.json` de un repo de GitHub. Sin esto se guarda en `DATA_DIR` y en el navegador. |
| `DATA_DIR` | Carpeta del progreso y la caché de noticias (por defecto `./data`). |

El progreso vive en el navegador (localStorage) y se sincroniza con el servidor; gana la copia más reciente. En Render el
servicio usa el plan Starter con un disco persistente de 1 GB montado en `/var/data`, así que el registro sobrevive a deploys
y reinicios.

## Deploy (Render)

`render.yaml` define el servicio web (Node 22, `npm ci --omit=dev`, `npm start`, health check `/healthz`).

## Contenido

`content/units/*.json` con el esquema de `content/SCHEMA.md`: conceptos, reglas, leyes, cifras, fórmulas, trampas, relaciones,
preguntas y reels, cada uno con código del outline, fuente primaria, fecha de verificación y estado.
