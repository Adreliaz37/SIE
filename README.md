# Ruta 70 · SIE

Plataforma personal para preparar el **FINRA Securities Industry Essentials (SIE)**. Explicaciones en español, términos y
preguntas en inglés como en el examen. Un solo usuario, con login.

> No afiliada a FINRA. El contenido es material de estudio redactado con ayuda de IA y marcado **Borrador** hasta verificarse
> contra la fuente oficial que cada unidad enlaza. No contiene preguntas reales del examen ni texto de libros comerciales.

## Qué hay dentro

| Área | Qué hace |
| --- | --- |
| **Tu guía** (inicio) | Cada día arma un plan de 3–5 pasos (repaso, lectura del siguiente capítulo, práctica de lo leído, refuerzo del tema más flojo, simulacro un día sí y otro no) y no lo mueve en el día. Muestra “Ahora toca”, avisa dónde vas atrás (lectura, simulacros, temas flojos u olvidados, tarjetas acumuladas, tipo de error, ritmo), resume lo de ayer y lleva un diario. Una barra arriba de cada pantalla dice el siguiente paso. |
| **Tablero** | Calificación estimada (ponderada 16/44/31/9 como el examen), meta diaria, racha, cifra y trampa del día, siguiente paso. |
| **Para ti** | Feed que mezcla preguntas, reels, cifras, trampas, esquemas y noticias. Thompson sampling por tipo de tarjeta + diversidad + regla del 85 %. |
| **Explícamelo fácil** | 138 reels con analogías (Pancho el chango y su puesto de plátanos) y una pregunta de comprobación. |
| **Series** | Filas tipo streaming: continuar, sagas, trampas, cifras, ciclos, cada sección como temporada. |
| **El SIE completo** | Los 23 códigos del outline como capítulos de un libro: lección, esquemas, cifras, reglas, preguntas. Página X de 1000. |
| **Práctica** | Pregunta por pregunta con porqué y explicación de cada distractor; inteligente, por código, falladas, trampas, ritmo. |
| **Simulacros** | Completo (80 preguntas / 105 min, 5 sin puntaje), medio y mini; marcar, revisar, pausa, resultados por código. Meta: 10 completos. |
| **Repaso espaciado** | Tarjetas con intervalos 1·3·7·15·30·60 días; fallar = mañana. |
| **Juegos** | Contrarreloj, Empareja, Cifras (valor vigente vs. anterior), Verdadero/Falso. |
| **Mapa 3D** | 780+ vértices y 900+ aristas (three.js): lentes por sección, por dominio (“lo que sé”) y por tipo; rutas entre ideas; recorridos “qué va después de qué”. |
| **Esquemas y ciclos** | Diagramas (balancín de bonos, curva, liquidación, fechas del dividendo, payoffs de opciones, reguladores…) y secuencias. |
| **Biblioteca** | Leyes, reglas, cifras, fórmulas, trampas y cambios con fecha, con su estado el día del examen. |
| **Noticias** | SEC, Fed, FINRA y búsquedas de Google News, agrupadas y clasificadas contra el outline con “Para tu SIE”. Se refrescan cada 3 h. |
| **Progreso / Plan** | Capítulos, curvas, tipos de error (Concepto, Cifra, Lectura, Cálculo, Trampa), insignias; plan con simulacro un día sí y otro no. |

El menú muestra solo lo diario (guía, leer, práctica, simulacros, repaso, progreso); el resto vive en “Más material”. Las lecciones recuerdan hasta dónde leíste.

Búsqueda global con `Ctrl K` o `/`. Temas claro, discreto (para la oficina) y oscuro.

## Cifras según la fecha del examen (28-dic-2026)

Regalos $300 (RN 26-05) · espera tras reprobar 30/30/180 días (15/15/60 desde 19-ene-2027) · Rules 3270/3280 vigentes (3290 entra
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
