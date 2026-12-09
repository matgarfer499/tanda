# 01 · Fórmula de recetas: de "lista de una línea" a receta que se puede cocinar

> **Partly superseded.** The `coach mealplan bundle` file export described here was dropped: the
> publisher sends the week to the API. Method variants are stored per method (the report proposed
> one set of steps), and step amounts are numeric fractions of an ingredient, not display text.
> File and line references point at the publisher's repository as it was on 2026-12-09.

Fecha: 2026-12-09. Alcance: diagnóstico de cómo `/menu` escribe hoy las recetas y propuesta de
una fórmula nueva (esquema, reglas de redacción, validación en `coach mealplan check`, política de
imágenes y export a `week.json`). No se ha tocado ningún fichero del repo `ai-personal-coach` ni
se ha abierto `data/`. Todo lo que hay aquí de código es un boceto en texto.

---

## 1. Resumen

El problema no es que Claude escriba mal: es que **la skill le pide poco y el código no deja
expresar más**. La única regla sobre pasos es "one line is enough for a toast"
(`.claude/skills/menu/SKILL.md:307`), el ejemplo del formato enseña un paso sin fuego, sin
señal y sin cantidades (`SKILL.md:323`), el parser solo admite una lista de textos
(`coach/mealplan.py:116-120`, `:173-174`) y el PDF solo pinta texto numerado más un QR
(`coach/export.py:560-596`). Además hay un fallo de cantidades: la ficha de una **tanda**
(`servings: 4`) enseña los gramos de **una** ración y dice "1 ración" (`export.py:542-552`),
y los gramos van en forma cocinada (`arroz blanco, cocido=150`), que no es lo que se pesa al
cocinar.

Lo que hacen los buenos recetarios (ATK, olive, plantilla de Wikibooks, Directo al Paladar,
formato Thermomix, schema.org) se resume en: ingredientes en orden de uso y con su corte;
secciones por componente; cada paso con fuego lleva **nivel de fuego + tiempo + señal
sensorial** (el tiempo orienta, la señal confirma); mise en place antes de encender; una línea de
"por qué funciona"; notas de conservación; referencias visibles.

Propuesta en una frase: los pasos pasan a ser **objetos** (`text`, `uses`, `heat`/`appliance`,
`min`, `cue`, `section`, `tip`), la receta gana `prep` (corte por ingrediente), `why`,
`equipment`, `make_ahead`, `references` (1-3) e `image.url`; **Claude nunca escribe gramos en
el texto de un paso**: los pone el export a partir de `uses` × `items` × `servings` × `people`,
así que siguen saliendo del CLI. `coach mealplan check` valida lo mecánico (todo ingrediente se
usa, todo `uses` existe, todo paso con fuego tiene tiempo y señal, las partes de un ingrediente
dividido suman 1, tupper con notas de conservación). Un comando nuevo `coach mealplan bundle`
escribe `week.json` + `img/`. El contrato v0 aguanta con cambios pequeños (sección 7).

Riesgo destacado que sale de la investigación: las tandas de 4 raciones para 4 días chocan con
la guía de la FSA británica (sobras en 48 h o al congelador; arroz, 1 día; cifras sacadas de
fragmentos de búsqueda, sin leer la página entera), y el repo no tiene
ninguna regla de conservación en `knowledge/`. Propongo una regla vía `/research` antes de que
la receta dé días de nevera.

---

## 2. Diagnóstico (con fichero:línea)

### 2.1 La skill pide el mínimo

1. **El listón está puesto en "tostada".** `SKILL.md:306-308`: "Every dish, breakfasts and
   snacks included, has `steps` (one line is enough for a toast: the PDF prints them on its
   card)". Es la única regla sobre cómo escribir pasos, y no distingue un desayuno de un guiso.
2. **El ejemplo es la plantilla, y es pobre.** `SKILL.md:323`:
   `steps: ["Dorar el pollo 6 min por lado", "Saltear las verduras 8 min"]`. No hay fuego, ni
   sartén, ni aceite, ni cómo saber que está hecho; el arroz y el limón del título no aparecen
   en ningún paso. Claude imita el ejemplo: en `docs/examples/menu.md:137` sale "hacerlo a la
   plancha 6 min por lado" y en `:195` "Cocer la pasta y el brócoli juntos" (sin agua, sal,
   tiempo ni punto), y en `:167` "Cocer a fuego medio 10 min y terminar con limón", con
   `lentejas, cocidas=250` en `:169` sin que ningún paso diga si son de bote o hay que
   cocerlas antes.
3. **La fuente se usa como cantera, no como modelo.** `SKILL.md:140-142`: "take dish ideas,
   ingredients and steps from it". No pide conservar la técnica, los tiempos, el fuego ni las
   señales de la receta original, ni leer sus datos estructurados. El resultado es comprimir
   una receta probada a tres verbos.
4. **Condimentos sin cantidad.** `SKILL.md:226-228` (paso 6) deja libres especias, sal y
   vinagre, con razón para las kcal, pero el formato (`seasoning: ["limón", "tomillo",
   "pimienta"]`, `SKILL.md:324`) no admite "1 cdta", así que la receta no dice cuánto comino
   echar. En el ejemplo además aparecen `ajo`, `cilantro` y `perejil` como condimento
   (`docs/examples/menu.md:138`, `:168`, `:196`), cuando el paso 6 dice que lo que tiene energía
   va con gramos.
5. **El plan de sabor se queda en la lista.** "Flavour and variety" (`SKILL.md:144-168`) es
   bueno (salsa, ácido al final, contraste crujiente, técnica variada), pero nada obliga a que
   ese plan aparezca en los pasos: el ácido "al final" no tiene paso, el crujiente no tiene
   cómo conseguirse.
6. **El cliente no ve la receta antes de guardar.** `SKILL.md:343-346`: "Steps, items and
   seasoning only for a dish the client asks about". La calidad de los pasos no la revisa
   nadie hasta que se cocina.
7. **`minutes` es una estimación libre.** `SKILL.md:307-308`: "the hands-on time from the
   recipe or your estimate". No hay pasos con tiempo con los que contrastarla.

### 2.2 El código no deja expresar más

8. **Un paso es un texto, punto.** `coach/mealplan.py:116-120` (`_text_list`) y `:173-174`
   validan `steps` como "a list of text lines". No hay forma de decir qué ingredientes usa un
   paso, con qué fuego, cuánto tiempo, ni cómo se ve.
9. **Ingredientes y pasos no están enlazados.** `items` (`SKILL.md:325`) es una lista plana
   `NAME=GRAMS`; los pasos dicen "las verduras". Por eso no hay cantidades por paso y no se
   puede comprobar que se usan todos.
10. **Las tandas enseñan una ración.** `export.py:550` multiplica solo por `dish.people`
    (`Amount(a * dish.people, ...)`), y `:542-544` etiqueta "1 ración"
    (`LABELS["es"]["one_serving"]`, `export.py:57`), aunque la misma ficha diga "tanda de 4
    raciones" (`export.py:536-537`, `:70`). Quien cocina el domingo para cuatro días tiene que
    multiplicar de cabeza.
11. **Gramos en forma cocinada.** El formato invita a `arroz blanco, cocido=150`
    (`SKILL.md:325`). La lista de la compra lo convierte a crudo con `COOKED_YIELDS`
    (`mealplan.py:521-528`, `_bought_as` `:536-555`), pero la ficha de receta enseña los gramos
    cocidos tal cual (`export.py:546-553`). Y solo hay factor para cinco alimentos.
12. **Sin mise en place, sin equipo, sin secciones, sin señales, sin conservación.** Ninguno
    de esos campos existe en el formato (`SKILL.md:300-329`), en el parser
    (`mealplan.py:169-212`) ni en el PDF.
13. **Tupper solo decide el plato, no cómo se guarda.** `tupper: true` (`SKILL.md:103-105`)
    filtra platos "fríos o recalentables", pero la receta no dice qué va aparte, cómo
    recalentar ni qué añadir al comer. En `knowledge/` la única pieza es "batch-cook and freeze"
    (`knowledge/nutrition.md:581`); no hay regla de días en nevera.
14. **Una sola referencia, sin nombre.** `source` es una URL (`SKILL.md:319`); el PDF la
    imprime como enlace + QR (`export.py:573-596`). No se sabe de qué web es, qué se tomó de
    ella ni si se combinaron varias. La biblioteca guarda lo mismo (`coach/recipes.py:90`).
15. **No hay imagen en ningún punto** del formato ni del export.
16. **La validación no mira la receta.** `cmd_mealplan` (`coach/cli.py:745-832`) revisa
    números, repeticiones, gustos y `minutes` frente a `cooking_minutes` (`cli.py:787-795`),
    nada más.
17. **Detalle técnico que la propuesta debe tocar:** el PDF agrupa fichas usando
    `tuple(str(step) ...)` como parte de la clave (`export.py:457-467`); con pasos objeto eso se
    rompe. La biblioteca copia solo `("source", "base", "steps", "seasoning", "items")`
    (`recipes.py:90`) y debe seguir leyendo recetas antiguas con pasos texto.

---

## 3. Lo que hacen bien los buenos recetarios

| Práctica | Quién lo dice / dónde se ve | Qué falta hoy |
|---|---|---|
| Ingredientes en el orden en que se usan; un ingrediente usado dos veces va "dividido" y el paso dice "el resto" | ATK [A1], olive tip 10 [A2], plantilla Wikibooks [A3], resumen de guías [A4] | `items` sin orden ni reparto |
| El corte va en la línea del ingrediente ("1 cebolla, picada"); la preparación larga, en los pasos. La lista sirve de lista de compra **y** de lista de preparación | ATK [A1], olive tips 11-12 [A2] | No hay corte en ningún sitio |
| Mise en place: juntar ingredientes en orden de uso y comprobar el equipo antes de empezar | ATK [A1]; plantilla Wikibooks tiene sección "Equipment" [A3] | Nada |
| Secciones por componente (masa / relleno, salsa) | olive tip 9 [A2]; schema.org `HowToSection` [B1, B2] | Nada |
| **Tiempo como guía, señal sensorial como confirmación**; si el tiempo se aleja mucho, ajustar el fuego | ATK: los tiempos son estimaciones, la placa cambia la duración; mirar, oír, oler, probar [A1]; olive tip 18 [A2] | Solo "6 min" |
| Fuego explícito y calibrado | Wikibooks ES, tortilla: "fuego medio/bajo (5-6 en una vitrocerámica con escala 1-9 o llama pequeña...)" [C1] | Nunca |
| Tamaños de corte con referencia física | Wikibooks ES, tortilla: "taquitos del tamaño de un pulgar", cebolla "del tamaño de una uña" [C1] | Nunca |
| Una sola unidad (gramos), cantidades precisas | olive tip 14 [A2]; SBS/Adam Liaw: precisión y cucharas medidoras [A5]; Directo al Paladar expone `recipeIngredient` en gramos [C3] | Sí en `items`, no en condimentos |
| Una línea de por qué funciona / encabezado con lo que no está en otro sitio | ATK: el encabezado lleva técnica, sustituciones y elección de ingrediente [A1]. Serious Eats lo formaliza como "Why It Works" (no he podido leer la fuente primaria: la web bloquea bots, igual que anota `recipe-sources.yaml`) | Nada |
| Pensar si se puede adelantar y cómo se guarda | olive tip 8 [A2]; RecipeTin prepara la salsa de yogur aparte, tapada en la nevera hasta servir, y dice cuánto aguanta [C4] | Nada |
| Tiempo realista para cocina doméstica; probar la receta | olive tips 2-3, 7 [A2]; SBS [A5] | `minutes` estimado |
| Formato de robot: cada paso con tiempo/temperatura/sentido/velocidad y gramos | Vorwerk: "programe 40 min/100°C/giro inverso/vel cuchara", "350g de lentejas castellanas secas" [C5]; Cookidoo: de seco a mojado, de frío a caliente, combinar pasos [C6] | Solo la etiqueta `thermomix` en fuentes |
| Sal, grasa, ácido, calor: el ácido equilibra, el calor se juzga con los sentidos | Samin Nosrat, *Salt Fat Acid Heat* (resúmenes secundarios [A6]; no he leído el libro en esta sesión) | El plan de sabor existe pero no llega a los pasos |
| Datos estructurados | schema.org `Recipe`: `recipeIngredient`, `recipeInstructions` como lista de `HowToStep`/`HowToSection`, `image`, `prepTime`/`cookTime` [B1, B2]; Google recomienda `HowToStep` con `text`, `name`, `image` por paso [B3]. Verificado en páginas reales: Directo al Paladar publica `image`, `recipeYield`, tiempos y gramos, pero las instrucciones son un solo bloque de texto [C3]; RecipeTin publica un `HowToStep` por paso con ancla URL [C4] | Claude lee la página como prosa |

**Contraejemplos útiles** (lo mismo que nos pasa a nosotros):

- *La mejor cocinera* (Calleja, dominio público) escribe en telegrama y supone oficio. Literal:
  "GARBANZOS CON ESPINACAS.--Se ponen a cocer los garbanzos con una cabeza de ajos, sal y una
  hoja de laurel. Aparte se cuecen las espinacas, se escurren bien y se mezclan a los
  garbanzos, poniendo aceite crudo; se machacan en el mortero unos garbanzos para espesar la
  salsa; se deja hervir un poco y se sirve." [C2]. Ni cantidades ni tiempos ni señales: es
  justo nuestro formato de una línea, con un siglo de diferencia.
- Wikibooks ES, "Merluza a la gallega": ingredientes sin cantidades ("Merluza en rodajas.",
  "Patatas.") y "Estando a medio cocer, le ponemos la merluza" [C7]. Wikibooks ES, "Lentejas con
  chorizo", paso 1: "Se añade la patata, la cebolla y el tomate cortados a dados. Se añade el
  laurel, el chorizo troceado, el pimentón y la sal. Se remueve durante 10 minutos." [C8]: todo
  a la vez, sin señal de cuándo está el sofrito.

**Datasets abiertos:** el de Wikibooks Cookbook en Hugging Face es CC BY-SA (copia de terceros
[B4]); RecipeNLG solo para investigación no comercial, licencia ambigua en HF [B5]. No aportan
nada que no dé leer la receta de referencia en el momento; no los recomiendo.

---

## 4. Fórmula propuesta

### 4.1 Principio de diseño

- **Claude escribe técnica, no números de cantidad.** Los gramos de un paso se derivan de
  `uses` (qué ingredientes entran en ese paso) y de `items`. El export multiplica por
  `servings` (si es tanda) y `people`, y convierte a crudo con `dry_form`/`_bought_as` cuando
  hay factor. Así se cumple la regla del repo de que toda cifra sale del CLI.
- **Tiempo + señal, siempre juntos.** El tiempo pone el temporizador (límite bajo del rango); la
  señal dice si seguir.
- **Rico solo donde hace falta.** Comidas y cenas (las que llevan `base`) usan el formato nuevo.
  Desayunos y meriendas sin fuego pueden seguir con una línea de texto.
- **Retrocompatible.** Pasos en texto siguen siendo válidos (biblioteca y menús antiguos).

### 4.2 Esquema en el borrador (`data/menu-draft.yaml`)

Campos nuevos por plato (todos opcionales para el parser, obligatorios para comidas y cenas
según la validación de 4.5):

```yaml
- dish: Pollo al limón con arroz y verduras salteadas
  source: https://...                 # se mantiene: = references[0].url (compatibilidad)
  references:                         # 1-3 recetas en las que se basa
    - url: https://...
      name: "RecipeTin Eats"          # nombre de la web, canal o libro
      title: "Chicken Shawarma"       # título de la receta original
      took: "salsa de yogur aparte y marinado corto"   # qué se tomó de ella
  image: {url: https://...}           # opcional: la imagen que la propia fuente declara
  servings: 4
  base: [pollo, arroz]
  minutes: 30                         # manos a la obra (como hoy)
  minutes_total: 45                   # nuevo: incluye reposos y cocción pasiva
  why: "..."                          # una frase: la técnica que hace que salga bien
  equipment: ["sartén de 28 cm", "cazo con tapa", "4 tuppers"]
  seasoning: ["tomillo seco (1 cdta)", "pimentón dulce (1/2 cdta)", "limón", "sal", "pimienta negra"]
  items: ["pechuga de pollo, cruda=150", "arroz blanco, crudo=70", ...]
  prep:                               # corte o preparación por ingrediente (mise en place)
    "pechuga de pollo, cruda": "en filetes de 1,5 cm, secos con papel"
    "cebolla": "en pluma fina"
  steps:
    - section: "El pollo"             # agrupa pasos consecutivos (HowToSection)
      text: "Pon los filetes separados y no los muevas."
      uses: ["pechuga de pollo, cruda"]
      heat: medio-alto                # bajo | medio-bajo | medio | medio-alto | alto | apagado
      min: [4, 5]                     # minutos: número o rango
      cue: "La base se despega sola y el blanco opaco sube hasta la mitad del grosor."
      tip: "Si no caben sin tocarse, en dos tandas: amontonados sueltan agua y no se doran."
    - text: "..."
      appliance: horno                # horno | airfryer | microondas | thermomix
      temp_c: 200                     # horno y airfryer
      program: "5 min/120 °C/vel 1"   # solo thermomix, notación de Vorwerk
      power: "800 W"                  # solo microondas
      min: 20
      cue: "..."
  make_ahead:                         # obligatorio si es tupper o tanda
    keep: nevera-o-congelar           # nevera | congelar | nevera-o-congelar | no
    apart: ["salsa de yogur"]         # lo que va en tarro aparte
    reheat: "Microondas, tapado, removiendo a mitad, hasta que humee por todo."
    finish: "La salsa fría por encima y un chorro de limón al comer."
```

Reglas del esquema:

- `uses` nombra ingredientes por el nombre exacto de `items` (lo de antes del `=`) o por el
  nombre de un condimento (lo de antes de ` (`). Un ingrediente dividido se escribe
  `NOMBRE * FRACCIÓN` (`1/2`, `1/3`, `2/3`); las fracciones de un mismo ingrediente suman 1.
  No hay gramos escritos por Claude: el export calcula "20 g" a partir de la fracción. Los
  condimentos libres (sal, especias, limón, vinagre) no llevan gramos y pueden aparecer en
  varios pasos sin fracción.
- `prep` es lo que ATK llama "la coma": el corte va con el ingrediente y no dentro de un paso
  con fuego. La app lo enseña como checklist de mise en place.
- Condimentos: la cantidad casera entre paréntesis ("1 cdta") es **para la receta entera tal
  como se cocina** (la tanda), no por ración. Sal y pimienta pueden ir sin cantidad ("al
  gusto" con señal de cata).
- `heat` es para fuego directo; `appliance` + `temp_c` (horno, airfryer), `power` (microondas:
  "800 W" o "media") o `program` (Thermomix, que ya lleva el tiempo) para aparatos. Un paso
  puede ser pasivo (`min` sin fuego: reposar, marinar).
- Alcance: todo esto aplica a platos con `base` (comidas y cenas) que no son `eat_out`. Un plato
  comido fuera sigue con una línea ("Pedir el solomillo a la plancha...",
  `docs/examples/menu.md:209`), como ya hace el aviso de `minutes` (`cli.py:785`).
- Variantes por aparato (Thermomix, airfryer): no se guardan dos juegos de pasos; Claude
  escribe los pasos para el equipo del cliente (`equipment` en tastes).
- Temperatura interna (p. ej. pollo): solo cuando exista una regla en `knowledge/` que la
  respalde; hasta entonces, señal visual y táctil.

### 4.3 Política de imágenes (uso personal, sin difusión)

Orden de preferencia y qué pide cada una:

| Origen | Cómo | A favor | En contra |
|---|---|---|---|
| 1. Foto propia (`kind: own`) | La hace el usuario al cocinar; en v0 se copia a `DATA/images/` a mano o con un `coach recipes photo DISH FILE` futuro | Es su plato real, sin problema de derechos, motiva | No existe la primera vez que se cocina; necesita un flujo de escritura que el contrato aún no tiene |
| 2. Imagen de la fuente (`kind: source`) | Claude copia en `image.url` la `image` del JSON-LD `Recipe` o el `og:image` de la página que ya ha leído (ver C3: Directo al Paladar da ambos). `coach mealplan bundle` la descarga una vez, la guarda en `DATA/images/<slug>.<ext>` y pone en `credit` el nombre de la web + URL | Es la foto del plato en que se basa: ayuda a saber "cómo debería quedar" | La foto es de **su** versión, no de la adaptada. Solo vale como copia privada (abajo). Falla con webs que bloquean bots (Serious Eats, El Comidista, Maangchi según `recipe-sources.yaml`) y con YouTube (miniatura = mismo análisis legal) |
| 3. Wikimedia Commons (`kind: commons`) | Foto CC BY/BY-SA del plato genérico, con autor y licencia | Legalmente limpia incluso compartiendo, con atribución | Genérica; hay que buscarla; no siempre existe |
| 4. Generada (`kind: generated`) | Un modelo de imagen a partir del título y los ingredientes | Siempre hay una, coincide con lo que se cocina | Puede inventar un aspecto que la receta no da (engaña justo en "cómo debe quedar"); coste por imagen y proveedor por elegir (comparar proveedores en igualdad); etiquetar "imagen orientativa, generada" |
| 5. Ninguna (`kind: none`) | Placeholder con color de la comida e iniciales | Coste cero | Sin ayuda visual |

Marco legal (no es asesoramiento jurídico): el art. 31.2 de la Ley de Propiedad Intelectual
permite la copia privada sin autorización cuando concurren a la vez: "a) Que se lleve a cabo por
una persona física exclusivamente para su uso privado, no profesional ni empresarial, y sin
fines directa ni indirectamente comerciales. b) Que la reproducción se realice a partir de una
fuente lícita y que no se vulneren las condiciones de acceso a la obra o prestación. c) Que la
copia obtenida no sea objeto de una utilización colectiva ni lucrativa, ni de distribución
mediante precio." [D1]. Consecuencias prácticas:

- La imagen cacheada vive solo en el directorio de datos (gitignored), nunca en el repo ni en
  un bundle que se publique.
- Si algún día el bundle va al móvil de otra persona (amigos, "gente cercana"), las imágenes
  `source` salen del bundle y se queda solo el enlace; `own`, `commons` (con atribución) y
  `generated` sí pueden ir.
- "Condiciones de acceso": una descarga por receta, desde el PC del usuario, de una URL que la
  propia página declara como imagen de la receta; sin rastrear la web. Si la web lo prohíbe en
  sus condiciones, `none`.
- Claude nunca inventa una URL de imagen: o la copia de la página leída o deja `image` vacío.
- Sin imágenes por paso de la fuente: es copiar demasiado y añade poco.

Recomendación: v0 con 2 → 5 (fuente o nada) y foto propia en cuanto haya escritura de vuelta
desde la app; generadas solo si el usuario lo pide tras ver el coste.

### 4.4 Reglas de redacción para Claude (checklist)

Sustituye a la regla de `SKILL.md:306-308` para comidas y cenas:

1. **Lee la receta de referencia entera.** Primero su JSON-LD `Recipe` (`recipeIngredient`,
   `recipeInstructions`, `image`, tiempos), luego el texto. Conserva su técnica, orden, fuego,
   tiempos y señales; adapta solo cantidades e ingredientes. Combina como mucho 3 referencias y
   di en `took` qué tomaste de cada una.
2. **Escribe con tus palabras** (salvo fuentes de dominio público o CC con atribución) y deja
   siempre el enlace.
3. **Mise en place en `prep`:** todo lo que se corta, escurre, seca, ralla o pesa, con tamaño
   ("dados de 1 cm", "láminas finas", "en pluma"). Ningún paso con fuego incluye cortar.
4. **Un paso = una etapa:** imperativo, tú, 1-3 frases, hasta unos 280 caracteres. Entre 4 y 12
   pasos para una comida o cena. Usa `section` cuando el plato tenga componentes ("El arroz",
   "La salsa", "Montar los tuppers").
5. **`uses` en cada paso** con lo que entra en ese paso; ingrediente dividido con `* 1/2` y "el
   resto" en el texto. **Nunca escribas gramos en el texto**: los imprime el export.
6. **Todo paso que calienta lleva:** `heat` (o `appliance` con `temp_c` o `program`), `min`
   (rango si depende de la placa) y `cue` con algo que se ve, se oye, se huele o se toca. Si
   hay un fallo típico, `tip` con qué hacer ("si se pega, aún no: espera un minuto").
7. **Orden real de cocina:** lo largo primero y lo paralelo explícito ("mientras se cuece el
   arroz, ..."). Frío antes que caliente y seco antes que mojado en robot.
8. **Sabor en los pasos, no solo en la lista:** la sal en su momento (la proteína antes de
   dorar, cata al final), el ácido al final y fuera del fuego, el crujiente con su técnica.
   Cada elemento del plan de sabor (`SKILL.md:146-150`) aparece en un paso.
9. **Equipo con tamaño cuando importa** ("sartén de 28 cm": si es pequeña, se cuece en vez de
   dorar), en `equipment`.
10. **Punto de la proteína con señal visual y táctil**; temperatura interna solo con regla de
    `knowledge/`.
11. **`why`:** una frase sobre la técnica clave. Sin promesas de salud ni cifras de nutrición.
12. **Tupper o tanda → `make_ahead`:** qué va aparte (salsas, crujientes, hojas), cómo
    recalentar (tapado, removiendo, hasta que humee por todo) y qué añadir al comer. **No
    escribas días de nevera**: los dará el CLI cuando exista la regla.
13. **Gramos en la forma que se pesa al cocinar:** crudo o seco para lo que cocinas tú
    (`arroz blanco, crudo`, `lentejas, crudas`); cocido solo si se compra cocido (bote).
14. **`minutes`** es manos a la obra y **`minutes_total`** incluye pasivo; que cuadren con los
    `min` de los pasos.
15. **Imagen:** copia en `image.url` la imagen que declara la página de referencia; si no hay,
    nada.

### 4.5 Qué puede comprobar `coach mealplan check`

Mecánico y barato de comprobar, sin interpretar prosa:

| Clase | Comprobación | ¿Bloquea guardar? |
|---|---|---|
| `unknown_use` | cada entrada de `uses` es un `item` o un condimento del plato | sí |
| `unused_item` | cada `item` y cada condimento aparece en algún `uses` | sí |
| `fraction_sum` | las fracciones `* a/b` de un `item` suman 1, y un `item` sin fracción aparece en un solo paso (los condimentos libres, exentos) | sí |
| `heat_needs_time_cue` | paso con `heat` (no `apagado`) o `appliance` sin `cue`, o sin `min` (salvo Thermomix: el tiempo va en `program`) | sí |
| `appliance_needs_setting` | `horno`/`airfryer` sin `temp_c`; `microondas` sin `power`; `thermomix` sin `program` | sí |
| `tupper_needs_make_ahead` | plato con `base` en comida `tupper` o con `servings > 1` sin `make_ahead.reheat` | sí |
| `needs_rich_steps` | plato con `base` (comida o cena) con pasos texto en vez de objetos | sí (tras un periodo de aviso) |
| `references` | 1-3 referencias, URL http(s) o libro con `name`; `source` = `references[0].url` | aviso |
| `why_missing` | comida o cena sin `why` | aviso |
| `grams_in_text` | número seguido de `g`, `gr`, `gramos`, `kg`, `ml` en `text` | aviso (se desincroniza de `items`) |
| `step_count` / `step_length` | fuera de 4-12 pasos o texto > 280 caracteres (`# convention:`) | aviso |
| `minutes_total` | menor que la suma de los `min` de los pasos | aviso |
| `fridge_days` (futuro) | tanda cuyo último día pasa los días de nevera de la regla y `keep` no incluye congelar | aviso, tras la regla |

Todas salvo `references` aplican solo a platos con `base` que no son `eat_out` (un desayuno
repetido con `servings: N` no es una tanda cocinada y no se toca). Como `timed` en
`cli.py:773`, una tanda se comprueba una vez.

---

## 5. Recetas de ejemplo

Notas comunes:

- Todo el texto de los pasos es mío, salvo los fragmentos "Antes" marcados como literales de
  fuentes de dominio público o CC BY-SA.
- Los nombres de `items` son exactos de `foods/base.csv`. **Los gramos son ilustrativos:** en el
  flujo real `/menu` los ajusta hasta que `coach menu --targets` y `coach mealplan check` den
  ok. No hay ninguna cifra de nutrición: `nutrition_per_serving` queda para el CLI.
- No he ejecutado `coach` (sin `COACH_DATA_DIR` leería `data/`).

### 5.1 Pollo al limón con arroz y verduras salteadas (tanda de 4, tupper)

**Antes** (`SKILL.md:323`): `["Dorar el pollo 6 min por lado", "Saltear las verduras 8 min"]`.

**Después** (borrador):

```yaml
- dish: Pollo al limón con arroz y verduras salteadas
  source: https://www.recipetineats.com/chicken-sharwama-middle-eastern/
  references:
    - url: https://www.recipetineats.com/chicken-sharwama-middle-eastern/
      name: "RecipeTin Eats"
      title: "Chicken Shawarma (Middle Eastern)"
      took: "salsa de yogur aparte, en la nevera hasta servir"
    - url: https://www.americastestkitchen.com/articles/7947-how-to-actually-follow-a-recipe
      name: "America's Test Kitchen"
      title: "How to actually follow a recipe"
      took: "tiempo como guía y señal como confirmación"
  servings: 4
  base: [pollo, arroz]
  minutes: 30
  minutes_total: 45
  why: "Secar el pollo y no moverlo hasta que se despega da costra dorada sin secar el interior; el limón va al final y fuera del fuego para que sepa fresco; la salsa va aparte para que el tupper no quede aguado."
  equipment: ["sartén de 28 cm", "cazo de 2 l con tapa", "4 tuppers y 4 tarritos"]
  seasoning: ["tomillo seco (1 cdta)", "pimentón dulce (1/2 cdta)", "limón (1 entero: ralladura y zumo)", "sal", "pimienta negra"]
  items: ["pechuga de pollo, cruda=150", "arroz blanco, crudo=70", "calabacín=120",
          "pimiento rojo=80", "cebolla=50", "ajo=3", "aceite de oliva=10",
          "yogur griego desnatado=60"]
  prep:
    "pechuga de pollo, cruda": "en filetes de 1,5 cm de grosor, bien secos con papel"
    "arroz blanco, crudo": "lavado bajo el grifo hasta que el agua salga casi clara"
    "calabacín": "en medias lunas de 1 cm"
    "pimiento rojo": "en tiras de 1 cm"
    "cebolla": "en pluma fina"
    "ajo": "en láminas finas"
  steps:
    - section: "El arroz"
      text: "Pon el arroz en el cazo con el doble de su volumen de agua y una pizca de sal y llévalo a hervor."
      uses: ["arroz blanco, crudo", "sal"]
      heat: alto
      min: [4, 6]
      cue: "Burbujas en toda la superficie, no solo en los bordes."
    - text: "Tapa, baja el fuego al mínimo y cuece sin destapar. Mientras tanto, sigue con el pollo."
      heat: bajo
      min: 12
      cue: "Al inclinar el cazo no queda agua en el fondo y la superficie tiene agujeritos."
      tip: "Si queda agua, 2 minutos más tapado; si huele a tostado, apaga ya."
    - text: "Apaga y deja reposar tapado."
      min: 5
      cue: "Los granos se separan al removerlos con un tenedor."
    - section: "El pollo"
      text: "Sala los filetes por las dos caras y espolvorea el tomillo y el pimentón. Calienta la mitad del aceite en la sartén."
      uses: ["sal", "tomillo seco", "pimentón dulce", "aceite de oliva * 1/2"]
      heat: medio-alto
      min: 2
      cue: "El aceite se mueve suelto como agua y una gota de agua chisporrotea al momento."
    - text: "Pon los filetes separados entre sí y no los muevas."
      uses: ["pechuga de pollo, cruda"]
      heat: medio-alto
      min: [4, 5]
      cue: "La base se despega sola al empujar con la espátula y el blanco opaco sube hasta la mitad del grosor."
      tip: "Si no caben sin tocarse, hazlo en dos tandas: amontonados sueltan agua y se cuecen en vez de dorarse."
    - text: "Dales la vuelta y termina por el otro lado. Pásalos a una tabla y déjalos reposar antes de cortarlos en tiras."
      heat: medio-alto
      min: [3, 4]
      cue: "Al presionar el centro está firme; al cortar el filete más grueso no queda ninguna zona rosada ni translúcida y el jugo sale claro."
    - section: "Las verduras"
      text: "En la misma sartén, sin limpiarla, echa el resto del aceite, la cebolla y el pimiento con una pizca de sal."
      uses: ["aceite de oliva * 1/2", "cebolla", "pimiento rojo", "sal"]
      heat: medio-alto
      min: [4, 5]
      cue: "La cebolla se dora por los bordes y el pimiento se ablanda pero aún cruje."
    - text: "Añade el calabacín y el ajo y saltea moviendo la sartén."
      uses: ["calabacín", "ajo"]
      heat: medio-alto
      min: [3, 4]
      cue: "El calabacín tiene manchas doradas y sigue firme; el ajo huele a tostado sin pasar a marrón oscuro."
    - text: "Apaga el fuego, exprime medio limón sobre las verduras y rasca el fondo con la espátula para despegar lo tostado."
      uses: ["limón"]
      heat: apagado
      cue: "El fondo queda limpio y las verduras brillan."
    - section: "La salsa"
      text: "Mezcla el yogur con la ralladura del limón, el zumo del resto, sal y pimienta."
      uses: ["yogur griego desnatado", "limón", "sal", "pimienta negra"]
      cue: "Pruébala: tiene que saber claramente a limón; si está plana, primero sal y luego más limón."
    - section: "Los tuppers"
      text: "Reparte arroz, verduras y pollo en los 4 tuppers y la salsa en los tarritos. Déjalos destapados hasta que dejen de echar vapor y a la nevera."
      cue: "Ya no sale vapor al acercar la mano."
  make_ahead:
    keep: nevera-o-congelar
    apart: ["salsa de yogur (no se congela)"]
    reheat: "Microondas, tapado y con una cucharada de agua sobre el arroz, a potencia media, removiendo a mitad, hasta que humee por todo."
    finish: "La salsa fría por encima al comer."
```

**Cómo lo vería en la app** (cantidades calculadas por el export para la tanda de 4: aquí es
×4 sobre los gramos de arriba; el arroz ya va en crudo y no necesita factor):

> **Pollo al limón con arroz y verduras salteadas** · tanda de 4 raciones · 30 min manos a la
> obra, 45 en total
> *Por qué funciona:* secar el pollo y no moverlo hasta que se despega da costra dorada sin secar
> el interior; el limón va al final y fuera del fuego; la salsa va aparte para que el tupper no
> quede aguado.
>
> **Antes de encender** · 600 g pechuga de pollo, en filetes de 1,5 cm, bien secos · 280 g
> arroz blanco, lavado · 480 g calabacín, medias lunas de 1 cm · 320 g pimiento rojo, tiras ·
> 200 g cebolla, pluma fina · 12 g ajo (≈4 dientes), láminas · 240 g yogur griego desnatado ·
> 40 g aceite de oliva, dividido.
>
> **El pollo · 5** — Pon los filetes separados entre sí y no los muevas.
> `600 g pechuga de pollo` · fuego medio-alto · ⏱ 4-5 min
> *Sabrás que está:* la base se despega sola y el blanco opaco sube hasta la mitad del grosor.
> *Si no:* si no caben sin tocarse, en dos tandas.
>
> *Basado en:* RecipeTin Eats, "Chicken Shawarma" (salsa de yogur aparte) · ATK, "How to
> actually follow a recipe" (tiempo y señal).

**Fragmento del `week.json`** (forma propuesta en la sección 7; nutrición vacía porque la pone
el CLI):

```json
"pollo-al-limon-con-arroz-y-verduras-salteadas": {
  "title": "Pollo al limón con arroz y verduras salteadas",
  "base": ["pollo", "arroz"],
  "minutes_active": 30, "minutes_total": 45, "yields": 4,
  "why": "Secar el pollo y no moverlo hasta que se despega da costra dorada...",
  "equipment": ["sartén de 28 cm", "cazo de 2 l con tapa", "4 tuppers y 4 tarritos"],
  "source": {"url": "https://www.recipetineats.com/chicken-sharwama-middle-eastern/", "name": "RecipeTin Eats", "kind": "site"},
  "references": [
    {"url": "https://www.recipetineats.com/chicken-sharwama-middle-eastern/", "name": "RecipeTin Eats", "title": "Chicken Shawarma (Middle Eastern)", "took": "salsa de yogur aparte"},
    {"url": "https://www.americastestkitchen.com/articles/7947-how-to-actually-follow-a-recipe", "name": "America's Test Kitchen", "title": "How to actually follow a recipe", "took": "tiempo como guía y señal como confirmación"}
  ],
  "image": null,
  "ingredients": [
    {"id": "i1", "food": "pechuga de pollo, cruda", "grams": 600, "display": "600 g de pechuga de pollo", "prep": "en filetes de 1,5 cm, bien secos con papel", "group": "El pollo"},
    {"id": "i7a", "food": "aceite de oliva", "grams": 20, "display": "20 g de aceite de oliva", "group": "El pollo"},
    {"id": "i7b", "food": "aceite de oliva", "grams": 20, "display": "20 g de aceite de oliva", "group": "Las verduras"},
    {"id": "s1", "food": "tomillo seco", "free": true, "household": "1 cdta", "display": "1 cdta de tomillo seco", "group": "El pollo"}
  ],
  "steps": [
    {"n": 5, "section": "El pollo", "text": "Pon los filetes separados entre sí y no los muevas.",
     "uses": ["i1"], "heat": "medio-alto", "timer_s": 240, "timer_max_s": 300,
     "cue": "La base se despega sola al empujar con la espátula y el blanco opaco sube hasta la mitad del grosor.",
     "tip": "Si no caben sin tocarse, hazlo en dos tandas."}
  ],
  "storage": {"keep": "nevera-o-congelar", "apart": ["salsa de yogur (no se congela)"],
              "reheat": "Microondas, tapado...", "finish": "La salsa fría por encima al comer.", "fridge_days": null},
  "nutrition_per_serving": {"kcal": null, "protein_g": null}
}
```

### 5.2 Garbanzos con espinacas y huevo cocido (tanda de 4, tupper; cocina andaluza)

**Antes** (literal, dominio público, Calleja, *La mejor cocinera*, Project Gutenberg #8870 [C2]):
"Se ponen a cocer los garbanzos con una cabeza de ajos, sal y una hoja de laurel. Aparte se
cuecen las espinacas, se escurren bien y se mezclan a los garbanzos, poniendo aceite crudo; se
machacan en el mortero unos garbanzos para espesar la salsa; se deja hervir un poco y se
sirve."

**Técnica tomada** (parafraseada, no copiada) de Directo al Paladar [C3]: espinacas congeladas
descongeladas en poca agua a fuego medio vigilando que no se seque; ajos fritos hasta empezar a
dorar y pan frito en el mismo aceite, triturados con comino, cilantro molido, pimentón, tomate,
vinagre y agua como majado; espinacas salteadas, majado, garbanzos y cata final.

```yaml
- dish: Garbanzos con espinacas y huevo cocido
  source: https://www.directoalpaladar.com/recetas-vegetarianas/garbanzos-con-espinacas-receta-tradicional
  references:
    - url: https://www.directoalpaladar.com/recetas-vegetarianas/garbanzos-con-espinacas-receta-tradicional
      name: "Directo al Paladar"
      title: "Garbanzos con espinacas: la receta más fácil y tradicional del gran potaje andaluz"
      took: "majado de pan frito y ajo con comino, cilantro, pimentón y vinagre"
    - url: https://www.gutenberg.org/ebooks/8870
      name: "Calleja, La mejor cocinera (dominio público)"
      title: "Garbanzos con espinacas"
      took: "machacar unos garbanzos para espesar la salsa"
  image: {url: "https://i.blogs.es/bd4c10/garbanzos_espinacas/650_1200.jpg"}   # la que declara el JSON-LD
  servings: 4
  base: [garbanzos]
  minutes: 25
  minutes_total: 40
  why: "El pan frito majado con ajo, especias y vinagre espesa y da cuerpo sin nata; aplastar unos garbanzos liga la salsa; el vinagre al final despierta el comino."
  equipment: ["sartén honda de 28 cm", "cazo pequeño", "vaso de batidora", "4 tuppers"]
  seasoning: ["comino molido (2 cdtas)", "cilantro molido (1 cdta)", "pimentón dulce (2 cdtas)",
              "vinagre de jerez (2 cdas)", "sal", "pimienta negra"]
  items: ["garbanzos de bote, escurridos=200", "espinacas, crudas=150", "pan integral=20",
          "ajo=6", "aceite de oliva=10", "salsa de tomate=15", "huevo cocido=100"]
  prep:
    "garbanzos de bote, escurridos": "lavados y escurridos"
    "espinacas, crudas": "congeladas en bloque, o frescas lavadas"
    "pan integral": "en una rebanada"
    "ajo": "pelados, enteros"
  steps:
    - section: "Los huevos"
      text: "Cubre los huevos con agua fría en el cazo y llévalos a hervor; cuando hierva, cuenta el tiempo y pásalos a agua fría."
      uses: ["huevo cocido"]
      heat: alto
      min: [10, 11]
      cue: "Al cortar uno, la yema está firme y amarilla, sin centro líquido."
    - section: "Las espinacas"
      text: "Mientras, pon las espinacas en la sartén con dos dedos de agua."
      uses: ["espinacas, crudas"]
      heat: medio
      min: [10, 15]
      cue: "El bloque se ha deshecho del todo; queda poca agua en el fondo."
      tip: "Vigila que no se evapore toda el agua o se pegan. Escúrrelas apretando con una cuchara y pícalas."
    - section: "El majado"
      text: "Seca la sartén y fríe los ajos en la mitad del aceite."
      uses: ["ajo", "aceite de oliva * 1/2"]
      heat: medio-bajo
      min: [2, 3]
      cue: "Empiezan a dorarse por los bordes y huelen a ajo tostado, no a quemado."
    - text: "Saca los ajos al vaso de la batidora y fríe el pan en el mismo aceite, por las dos caras."
      uses: ["pan integral"]
      heat: medio-bajo
      min: [2, 3]
      cue: "Dorado claro y crujiente al tocarlo con la espátula."
    - text: "Echa el pan al vaso con el comino, el cilantro, el pimentón, la salsa de tomate, la mitad del vinagre, un vaso pequeño de agua y una pizca de sal, y tritura."
      uses: ["comino molido", "cilantro molido", "pimentón dulce", "salsa de tomate", "vinagre de jerez", "sal"]
      cue: "Pasta lisa y espesa, como un hummus suelto, sin trozos de pan."
    - section: "Juntar"
      text: "Calienta el resto del aceite en la sartén y saltea las espinacas."
      uses: ["aceite de oliva * 1/2"]
      heat: medio
      min: 2
      cue: "Chisporrotean y ya no sueltan agua."
    - text: "Añade el majado y remueve; luego los garbanzos. Aplasta con el tenedor un puñado contra la pared de la sartén."
      uses: ["garbanzos de bote, escurridos"]
      heat: medio
      min: [5, 6]
      cue: "La salsa envuelve los garbanzos y deja un rastro limpio al pasar la cuchara por el fondo."
      tip: "Si queda espeso como una pasta, un chorrito de agua."
    - text: "Apaga, añade el resto del vinagre y prueba de sal y pimienta."
      uses: ["vinagre de jerez", "sal", "pimienta negra"]
      heat: apagado
      cue: "Sabe a comino y a pimentón, con un fondo ácido que se nota sin picar."
    - section: "Los tuppers"
      text: "Reparte en los tuppers; pela los huevos y guárdalos enteros aparte. Al frigorífico cuando dejen de echar vapor."
  make_ahead:
    keep: nevera-o-congelar
    apart: ["huevos cocidos, enteros y sin cortar (no se congelan)"]
    reheat: "Microondas tapado, removiendo a mitad, hasta que humee por todo; un chorrito de agua si ha espesado."
    finish: "Los huevos en cuartos por encima al comer."
```

### 5.3 Lentejas estofadas con pavo y verduras (tanda de 4, tupper; variante Thermomix)

**Antes** (literal, CC BY-SA 4.0, Wikibooks ES, "Lentejas con chorizo", paso 1 [C8]): "Se coloca
una olla al fuego o vitrocerámica con intensidad media. Se añade el aceite y los dientes de ajo
cortados por la mitad. Se añade la patata, la cebolla y el tomate cortados a dados. Se añade el
laurel, el chorizo troceado, el pimentón y la sal. Se remueve durante 10 minutos." Bien:
intensidad de fuego y tiempo. Mal: todo a la vez, sin señal y con el pimentón 10 minutos al
fuego (se quema y amarga).

```yaml
- dish: Lentejas estofadas con pavo y verduras
  source: https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Lentejas_con_chorizo
  references:
    - url: https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Lentejas_con_chorizo
      name: "Wikibooks, Artes culinarias (CC BY-SA)"
      title: "Lentejas con chorizo"
      took: "estructura del guiso y nota de que el agua cubra siempre"
    - url: https://www.vorwerk.com/es/es/comunidad/noticias/inspiracion-thermomix/recetas/cristinaferrer/lentejas-estofadas-receta-perfecta-velocidad-cuchara
      name: "Vorwerk Thermomix España"
      title: "Lentejas estofadas"
      took: "programa de cocción en giro inverso y velocidad cuchara"
  servings: 4
  base: [pavo, lentejas]
  minutes: 20
  minutes_total: 55
  why: "Sofreír por etapas (cebolla hasta transparente, luego el resto) da fondo dulce; el pimentón va fuera del fuego para que no amargue; el pavo entra al final para que no quede seco."
  equipment: ["olla de 3-4 l con tapa"]
  seasoning: ["laurel (2 hojas)", "pimentón dulce (2 cdtas)", "comino molido (1/2 cdta)",
              "vinagre de jerez (1 cda)", "sal", "pimienta negra"]
  items: ["lentejas, crudas=70", "pechuga de pavo, cruda=100", "zanahoria=60", "cebolla=60",
          "pimiento verde=40", "patata, cruda=80", "ajo=3", "aceite de oliva=8",
          "salsa de tomate=20"]
  prep:
    "lentejas, crudas": "pardinas, lavadas (sin remojo); si son castellanas, remojadas según el paquete"
    "pechuga de pavo, cruda": "en dados de 2 cm"
    "zanahoria": "en rodajas de 0,5 cm"
    "cebolla": "picada fina"
    "pimiento verde": "picado fino"
    "patata, cruda": "chascada en trozos de 2-3 cm (cortar a medias y romper)"
    "ajo": "picado"
  steps:
    - section: "El sofrito"
      text: "Calienta el aceite y sofríe la cebolla y el pimiento con una pizca de sal."
      uses: ["aceite de oliva", "cebolla", "pimiento verde", "sal"]
      heat: medio
      min: [6, 8]
      cue: "La cebolla está transparente y blanda, sin dorar."
    - text: "Añade el ajo y la zanahoria."
      uses: ["ajo", "zanahoria"]
      heat: medio
      min: 2
      cue: "Huele a ajo y la zanahoria brilla."
    - text: "Aparta del fuego, echa el pimentón y el comino, remueve y añade enseguida la salsa de tomate."
      uses: ["pimentón dulce", "comino molido", "salsa de tomate"]
      heat: apagado
      cue: "El sofrito se tiñe de rojo sin oler a quemado."
      tip: "Si se oscurece o huele amargo, el pimentón se ha quemado: mejor empezar el sofrito de nuevo."
    - section: "El guiso"
      text: "Añade las lentejas, la patata y el laurel, cubre con agua fría dos dedos por encima y lleva a hervor; luego baja y tapa dejando una rendija."
      uses: ["lentejas, crudas", "patata, cruda", "laurel"]
      heat: medio-bajo
      min: [30, 40]
      cue: "Una lenteja aplastada contra el paladar no tiene centro duro y la patata se deshace en los bordes."
      tip: "Que el agua cubra siempre; si hay que añadir, que sea caliente."
    - text: "Sala el pavo y añádelo."
      uses: ["pechuga de pavo, cruda", "sal"]
      heat: medio-bajo
      min: [8, 10]
      cue: "Al partir un dado grande está blanco por dentro y el caldo ha espesado algo."
    - text: "Apaga, añade el vinagre y prueba de sal y pimienta. Retira el laurel."
      uses: ["vinagre de jerez", "pimienta negra"]
      heat: apagado
      cue: "El caldo sabe redondo; si está plano, sal; si pesa, unas gotas más de vinagre."
  make_ahead:
    keep: nevera-o-congelar
    reheat: "Al fuego o al microondas, tapado, con un chorrito de agua (espesa en la nevera), hasta que humee por todo."
    finish: "Unas gotas de vinagre al servir."
```

Variante para quien tiene Thermomix: **fragmento**, solo los tres primeros pasos (mismos
`items`; el pavo y el vinagre siguen como en la versión de fuego, con su propio `program`).
Según 4.2, Claude escribiría estos pasos *en lugar de* los de fuego cuando `equipment` incluye
Thermomix. Notación de Vorwerk [C5]; valores orientativos que se comprueban con la receta de
referencia:

```yaml
  steps:
    - section: "El sofrito"
      text: "Trocea la cebolla, el pimiento y el ajo en el vaso."
      uses: ["cebolla", "pimiento verde", "ajo"]
      appliance: thermomix
      program: "4 s/vel 5"
      cue: "Trozos pequeños e iguales; baja con la espátula lo que quede en las paredes."
    - text: "Añade el aceite y la zanahoria y sofríe."
      uses: ["aceite de oliva", "zanahoria"]
      appliance: thermomix
      program: "8 min/120 °C/giro inverso/vel cuchara"
      min: 8
      cue: "La cebolla está transparente."
    - text: "Añade el resto salvo el pavo y el vinagre, y agua hasta cubrir."
      uses: ["pimentón dulce", "comino molido", "salsa de tomate", "lentejas, crudas", "patata, cruda", "laurel", "sal"]
      appliance: thermomix
      program: "35 min/100 °C/giro inverso/vel cuchara"
      min: 35
      cue: "Lentejas tiernas sin centro duro; si no, 5 min más con el mismo programa."
```

### 5.4 Tortilla de patatas para tupper, con poco aceite (2 raciones)

**Antes** (literal, CC BY-SA 4.0, Wikibooks ES, "Tortilla de patatas", pasos 3-4 [C1]): "Con un
tenedor se baten los huevos intensamente hasta conseguir el punto de batido (el color del huevo
batido es homogéneo y debe quedar una capa de espumita en la parte superior del batido)." y "En
una sartén grande se ponen tres cucharadas soperas de aceite a fuego medio/bajo (5-6 en una
vitrocerámica con escala 1-9 o llama pequeña en fuego horneado)." Esto ya es buena práctica:
señal visual y fuego calibrado. Lo que cambia para un contexto fitness es el medio litro de
aceite de la fritura, sustituido por microondas.

```yaml
- dish: Tortilla de patatas y cebolla con poco aceite
  source: https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Tortilla_de_patatas
  references:
    - url: https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Tortilla_de_patatas
      name: "Wikibooks, Artes culinarias (CC BY-SA)"
      title: "Tortilla de patatas"
      took: "punto de batido, fuego medio-bajo calibrado y vuelta con plato"
    - url: https://en.wikibooks.org/wiki/Cookbook:Spanish_Potato_Omelette
      name: "Wikibooks Cookbook (CC BY-SA)"
      title: "Spanish Potato Omelette"
      took: "equipo: sartén y un plato más grande que la sartén"
  servings: 2
  base: [huevo, patata]
  minutes: 25
  minutes_total: 35
  why: "Cocer la patata en el microondas con poco aceite la deja tierna como confitada sin freírla; reposar la mezcla hace que el huevo empape la patata y la tortilla quede jugosa."
  equipment: ["bol apto para microondas con tapa", "sartén antiadherente de 20-22 cm", "plato llano más grande que la sartén"]
  seasoning: ["sal"]
  items: ["patata, cruda=200", "huevo entero, crudo=100", "clara de huevo, cruda=60",
          "cebolla=50", "aceite de oliva=8"]
  prep:
    "patata, cruda": "pelada, en láminas de 3 mm"
    "cebolla": "en pluma fina"
  steps:
    - section: "La patata"
      text: "Mezcla en el bol la patata, la cebolla, la mitad del aceite y sal. Tapa y cuece, removiendo a mitad."
      uses: ["patata, cruda", "cebolla", "aceite de oliva * 1/2", "sal"]
      appliance: microondas
      power: "800 W"
      min: [8, 10]
      cue: "Las láminas se parten al presionarlas con la espátula, sin crujir."
    - section: "La mezcla"
      text: "Bate el huevo y las claras con sal hasta que el color sea uniforme y salga espumita arriba. Añade la patata caliente y deja reposar."
      uses: ["huevo entero, crudo", "clara de huevo, cruda", "sal"]
      min: 5
      cue: "La patata se ha hundido en el huevo y la mezcla está templada."
    - section: "Cuajar"
      text: "Calienta el resto del aceite en la sartén, vierte la mezcla y mueve la sartén en círculos de vez en cuando."
      uses: ["aceite de oliva * 1/2"]
      heat: medio-bajo
      min: [5, 7]
      cue: "Los bordes están cuajados y, al sacudir la sartén, la tortilla se desliza entera."
      tip: "Si se pega por un lado, despega el borde con la espátula antes de darle la vuelta."
    - text: "Pon el plato encima, da la vuelta de un golpe seco y desliza la tortilla de nuevo a la sartén."
      heat: medio-bajo
      min: [3, 4]
      cue: "Para tupper, cuajada del todo: al presionar el centro rebota y no sale líquido."
  make_ahead:
    keep: nevera
    reheat: "Se come fría o templada; si se calienta, microondas a potencia baja, tapada, poco tiempo."
    finish: "Unas gotas de aceite crudo o un poco de tomate rallado al comer."
```

### 5.5 Pollo tikka masala ligero con arroz (tanda de 3, tupper; internacional)

**Antes** (literal, CC BY-SA 4.0, Wikibooks ES, "Pollo Tikka Masala", paso 6 [C9]): "Agregue la
crema, garam masala y cilantro picado y cocine a fuego lento durante unos minutos." Sin señal y
con un lácteo que se corta si hierve.

```yaml
- dish: Pollo tikka masala ligero con arroz
  source: https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Pollo_Tikka_Masala
  references:
    - url: https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Pollo_Tikka_Masala
      name: "Wikibooks, Artes culinarias (CC BY-SA)"
      title: "Pollo Tikka Masala"
      took: "orden de la salsa: ajo y cebolla, especias, tomate, lácteo y garam masala al final"
    - url: https://www.recipetineats.com/chicken-sharwama-middle-eastern/
      name: "RecipeTin Eats"
      title: "Chicken Shawarma (Middle Eastern)"
      took: "marinado en yogur con especias, mínimo unas horas"
  servings: 3
  base: [pollo, arroz]
  minutes: 30
  minutes_total: 230  # incluye las 3 h de marinado, que se hace la víspera
  why: "El yogur del marinado ablanda el pollo; dorar las especias en el aceite antes del tomate saca su aroma; el yogur de la salsa entra con el fuego al mínimo para que no se corte."
  equipment: ["sartén honda de 28 cm", "cazo con tapa", "bol para marinar"]
  seasoning: ["garam masala (2 cdtas)", "comino molido (1 cdta)", "cúrcuma (1 cdta)",
              "pimentón dulce (1 cdta)", "jengibre molido (1/2 cdta)", "limón", "sal"]
  items: ["contramuslo de pollo, crudo=150", "yogur griego desnatado=80", "salsa de tomate=100",
          "cebolla=60", "ajo=6", "aceite de oliva=8", "arroz blanco, crudo=70"]
  prep:
    "contramuslo de pollo, crudo": "sin piel, en trozos de 3 cm"
    "cebolla": "picada fina"
    "ajo": "rallado"
  steps:
    - section: "El marinado (la víspera)"
      text: "Mezcla el pollo con la mitad del yogur, la mitad del garam masala, la cúrcuma, sal y zumo de medio limón. Tapa y a la nevera."
      uses: ["contramuslo de pollo, crudo", "yogur griego desnatado * 1/2", "garam masala", "cúrcuma", "sal", "limón"]
      min: 180
      cue: "Todo el pollo queda cubierto por una capa fina amarilla."
    - section: "El arroz"
      text: "Pon el arroz lavado en el cazo con el doble de su volumen de agua y una pizca de sal y llévalo a hervor."
      uses: ["arroz blanco, crudo", "sal"]
      heat: alto
      min: [4, 6]
      cue: "Burbujas en toda la superficie, no solo en los bordes."
    - text: "Tapa, baja el fuego al mínimo y cuece sin destapar; luego apaga y deja reposar tapado mientras haces la salsa."
      heat: bajo
      min: 12
      cue: "No queda agua en el fondo al inclinar el cazo y los granos se separan con un tenedor."
    - section: "La salsa"
      text: "Calienta la mitad del aceite y sofríe la cebolla."
      uses: ["aceite de oliva * 1/2", "cebolla"]
      heat: medio
      min: [6, 8]
      cue: "Dorada clara y blanda."
    - text: "Añade el ajo, el comino, el pimentón y el jengibre y remueve."
      uses: ["ajo", "comino molido", "pimentón dulce", "jengibre molido"]
      heat: medio
      min: 1
      cue: "Huele intenso a especias; si el fondo se oscurece, añade ya el tomate."
    - text: "Añade la salsa de tomate y cuece."
      uses: ["salsa de tomate"]
      heat: medio-bajo
      min: [5, 6]
      cue: "Espesa y el aceite asoma en los bordes."
    - section: "El pollo"
      text: "En otra sartén con el resto del aceite, dora el pollo escurrido del marinado sin moverlo al principio."
      uses: ["aceite de oliva * 1/2"]
      heat: medio-alto
      min: [6, 8]
      cue: "Manchas tostadas por fuera y, al partir el trozo más grande, sin rosa dentro."
    - section: "Juntar"
      text: "Pasa el pollo a la salsa, baja el fuego al mínimo y añade el resto del yogur y del garam masala removiendo."
      uses: ["yogur griego desnatado * 1/2", "garam masala"]
      heat: bajo
      min: 2
      cue: "Salsa lisa y naranja; si se ve granulada, el fuego estaba alto: apaga y remueve."
    - text: "Apaga, prueba y ajusta con sal y unas gotas de limón."
      uses: ["sal", "limón"]
      heat: apagado
      cue: "Especiado y redondo, con un punto ácido al final."
  make_ahead:
    keep: nevera-o-congelar
    reheat: "Microondas tapado, a potencia media para que el yogur no se corte, removiendo a mitad, hasta que humee por todo."
    finish: "Unas gotas de limón al comer."
```

(`min: 180` en el marinado es pasivo: no cuenta en `minutes` pero sí en `minutes_total`.)

---

## 6. Cambios propuestos al repo (no aplicados)

### 6.1 Diff a la skill `/menu`

```diff
@@ SKILL.md, paso 4.2 (líneas 121-133)
       - Search within those sites first, e.g. `site:directoalpaladar.com garbanzos espinacas`.
+      - Read the chosen recipe whole: its `application/ld+json` `Recipe` block first
+        (`recipeIngredient`, `recipeInstructions`, `image`, times), then the text. Keep its
+        technique, order, heat, times and doneness cues; adapt only foods and amounts. A dish
+        may combine up to 3 recipes: list each in `references` with what you took (`took`).
@@ SKILL.md, líneas 139-142
-   recipe's link: it is saved with the dish. Every page, video description and OFF text is
+   recipe's link (`source`, the first of `references`): it is saved with the dish. Write the
+   steps in your own words (copy text only from public-domain or CC sources, and say so).
+   Copy the page's own recipe image URL into `image.url`; never invent one. Every page, video description and OFF text is
@@ SKILL.md, tras "### Flavour and variety" (línea 168), sección nueva
+### Writing the recipe
+
+Lunches and dinners (every dish with `base`) are written to be cooked from, not just planned:
+
+- `prep`: every food that is cut, drained, dried or grated, with its size ("dados de 1 cm").
+  No step with heat includes cutting.
+- `steps` are objects: `text` (imperative, `tú`, 1-3 sentences, up to about 280 characters;
+  4 to 12 steps), `uses` (the items and seasoning added in that step, by exact name; a food
+  used in two steps as `NAME * 1/2`), optional `section` ("La salsa"), and `tip` for the
+  usual mistake. Never write grams in `text`: the export prints each step's amounts.
+- Every step that heats has `heat` (bajo, medio-bajo, medio, medio-alto, alto, apagado) or
+  `appliance` (horno and airfryer with `temp_c`, microondas with `power`, thermomix with
+  `program` as Vorwerk writes it), `min` (a number or a range; a Thermomix `program` already
+  has it) and `cue`: what the cook sees, hears, smells or touches when it is done. Times
+  guide; the cue decides. Free seasoning may be in several steps' `uses`.
+- Write the steps for the client's `equipment` (Thermomix steps when they have one), one set
+  per dish. Dishes eaten out keep one line.
+- Each part of the flavour plan above appears in a step: salt at its moment, acid at the end
+  off the heat, how the crunch is made.
+- `why`: one sentence on the technique that makes the dish work; no health or nutrition
+  claims. `equipment`: what is needed, with sizes when they matter.
+- Tupper meals and batches carry `make_ahead`: `keep` (nevera, congelar, nevera-o-congelar),
+  `apart` (sauces, crunchy or leafy parts), `reheat` (covered, stirred, until steaming
+  throughout) and `finish` (what is added when eating). Never write fridge days.
+- Write items in the form weighed before cooking (`arroz blanco, crudo`, `lentejas, crudas`);
+  a cooked form only for food bought cooked.
+- Internal temperatures only from a `knowledge/` rule; until then, visual and touch cues.
+
+Breakfasts and snacks without heat may keep one-line text steps.
@@ SKILL.md, líneas 306-308
-Breakfasts and snacks go without it and are not checked. Every dish, breakfasts and snacks
-included, has `steps` (one line is enough for a toast: the PDF prints them on its card) and
-`minutes`, the hands-on time from the recipe or your estimate for a simple dish:
+Breakfasts and snacks go without it and are not checked. Every dish has `steps` and
+`minutes` (hands-on); lunches and dinners follow "Writing the recipe" and add
+`minutes_total`:
@@ SKILL.md, ejemplo YAML (líneas 318-325): sustituir por el plato 5.1 de este informe, recortado.
@@ SKILL.md, paso 8 (línea 243)
-   `coach mealplan check menu-draft.yaml` with the same target flags. Every day must be `ok`
-   and `repeats` empty.
+   `coach mealplan check menu-draft.yaml` with the same target flags. Every day must be `ok`,
+   `repeats` empty and `recipe_issues` without blocking entries (fix the recipe and rerun);
+   the other `recipe_issues` need a fix or a word to the client.
@@ SKILL.md, paso 9 (líneas 270-274)
-   menu saved for the same first date), then `coach mealplan export` and give the PDF path: it
+   menu saved for the same first date), then `coach mealplan bundle` (the week for the phone
+   app: `week.json` and images) and `coach mealplan export` for the PDF, and give both paths: it
@@ SKILL.md, Output (líneas 343-346)
-from `coach mealplan check` (or `coach menu`), then one line with any day that is not ok. Steps,
-items and seasoning only for a dish the client asks about.
+from `coach mealplan check` (or `coach menu`), then one line with any day that is not ok. Then,
+before saving, the full recipe of each new lunch or dinner dish (prep, steps with heat, time
+and cue, why, make-ahead) for the client to read; other dishes only when asked.
```

### 6.2 Código (boceto)

**`coach/mealplan.py`**
- `parse` (`:169-212`): `steps` acepta lista de textos **o** lista de objetos; nuevo
  `_steps(value, where)` valida tipos (`text` str obligatorio; `uses` lista de str; `heat` en el
  enum; `min` int>0 o `[lo, hi]` con lo≤hi; `temp_c` int; `cue`, `tip`, `section`, `program`
  str). Validación de forma, no de calidad. `_text_list` se queda para `seasoning`.
- `Dish` gana `recipe: dict` con los campos crudos nuevos (`references`, `why`, `equipment`,
  `prep`, `make_ahead`, `image`, `minutes_total`, `steps`), sin interpretarlos: el parser no
  necesita entenderlos.
- Nueva `recipe_issues(days, meals) -> list[dict]` con las clases de 4.5 (`kind`, `dish`,
  `date`, `step`, `blocking`), una vez por tanda (`batches`). Helpers: `_use_name("aceite de
  oliva * 1/2") -> ("aceite de oliva", Fraction(1, 2))`, nombre de condimento = texto antes de
  ` (`. Constantes nuevas con `# convention:` y en `docs/conventions.md`: `STEPS_MIN = 4`,
  `STEPS_MAX = 12`, `STEP_TEXT_MAX = 280`, regex de gramos en texto.

**`coach/cli.py`**
- `cmd_mealplan` (`:745-832`): añade `recipe_issues` al resultado; los bloqueantes entran en
  `ok` y en los motivos de "not saved" (`:817-825`); los avisos en es/en como los de `minutes`
  (`:787-795`).
- Subcomando nuevo `mealplan bundle [--menu FILE] [--out DIR] [--no-images]` junto a `export`
  (`:2212-2219`).

**`coach/bundle.py` (nuevo)**
- Construye `week.json` del contrato desde el menú guardado: días y totales del propio fichero
  guardado (`save` ya los escribe, `cli.py:826-831`), recetas por `recipes.slug(dish)`, compra
  con `_shopping` (`cli.py:860-863`).
- Ingredientes: `items` + condimentos con id (`i1..`, `s1..`; un ingrediente dividido se parte
  en `i7a`, `i7b` con su `group` = sección del primer paso que lo usa). `grams` = por ración ×
  `servings` (si tanda) × `people`, con `dry_form` para mostrar crudo cuando haga falta y
  `_units` para "≈4 dientes". Son las mismas funciones de la compra: ninguna cifra nueva.
- Pasos: `uses` → ids; `timer_s = lo * 60`, `timer_max_s = hi * 60`.
- Imagen: si `image.url` y no `--no-images`, descarga con `urllib` (solo http/https, timeout,
  tope de tamaño, `Content-Type` image/jpeg|png|webp, User-Agent genérico), cachea en
  `DATA/images/<slug>.<ext>` y la copia a `<out>/img/`. Error de red → `image: null` y aviso,
  nunca fallo.
- `nutrition_per_serving`: de `foods.menu_totals` sobre los `items` de una ración (el mismo
  cálculo de `coach menu`).

**`coach/export.py`**
- `:457`: `steps` objeto → clave de agrupación con `json.dumps(steps, sort_keys=True)` en vez de
  `str(step)`.
- `:542-552`: en una tanda que se cocina (plato con `base` y `servings > 1`), cantidades ×
  `servings` × `people` y etiqueta "para la tanda de N raciones"; un desayuno repetido con
  `servings: N` se hace cada día y sigue en una ración. Mostrar `prep` tras cada ingrediente.
- Pasos: sección como subtítulo, línea "fuego · tiempo", señal en cursiva, `tip`.
- Pie: `references` con nombre y título; QR solo de la primera. `why` bajo el título. Imagen
  cacheada como miniatura si existe.

**`coach/recipes.py`**
- `:90`: añadir `references`, `why`, `equipment`, `prep`, `make_ahead`, `image`,
  `minutes_total` a lo que se copia; `order` (`:101`) igual. Las recetas antiguas con pasos
  texto siguen cargando (`_read` solo exige `dish`).

**Tests y documentación**
- `tests/coach/test_mealplan.py`: parse de pasos objeto y texto; cada clase de
  `recipe_issues` (un caso que pasa y uno que falla); fracciones; tanda comprobada una vez.
- `tests/coach/test_export.py`: pasos objeto; tanda con cantidades × servings.
- `tests/coach/test_recipes.py`: guarda los campos nuevos; carga una receta antigua.
- `tests/coach/test_bundle.py`: claves del contrato, ids resueltos, gramos iguales a los de
  `shopping`, `--no-images` sin red, imagen con tipo no válido → `null`.
- `docs/examples/menu.md` rehecho con el formato nuevo; `docs/conventions.md` con las
  convenciones nuevas.
- `knowledge/`: regla nueva por `/research` sobre conservación de sobras (FSA: a la nevera en
  2 h, consumir en 48 h o congelar, arroz como mucho 1 día y recalentar una vez [D2], solo por
  fragmentos de búsqueda; USDA da 3-4 días, también sin leer la fuente; hay conflicto, y por
  eso decide la regla) → constante en `coach` → aviso
  `fridge_days` para tandas.

---

## 7. Cambios al contrato

Mínimos, dentro de `recipes.<id>`; el sobre (week, days, meals, recipes por id, shopping) no
cambia.

1. **`references`** (nuevo): lista de 1-3 `{url, name, title, took}`. **`source`** se queda
   igual y es siempre la primera referencia (así `coach tastes rate --source` y la biblioteca
   siguen funcionando).
2. **`why`** (str) y **`equipment`** (lista de str), nuevos.
3. **`ingredients[]`**:
   - Definir que **`grams` es para la receta entera tal como se cocina** (`yields` raciones =
     `servings` × `people`), no por ración. La app divide entre `yields` si quiere enseñar una
     ración.
   - **`ml`** como alternativa a `grams` (exactamente uno de los dos) para los líquidos que el
     CLI escribe en ml.
   - **`prep`** (str opcional): el corte, para la checklist de mise en place.
   - Condimentos sin gramos: **`free: true`** y **`household`** opcional ("1 cdta"); id con
     prefijo `s`.
   - Un ingrediente dividido son dos líneas (`i7a`, `i7b`) con su `group`; `uses` sigue siendo
     una lista de ids.
4. **`steps[]`**: se mantienen `n`, `text`, `uses`, `timer_s` (= límite bajo). Nuevos
   opcionales: `section`, `heat` (enum), `appliance`, `temp_c`, `program`, `timer_max_s`,
   `cue`, `tip`.
5. **`storage`**: de str a objeto `{keep, apart[], reheat, finish, fridge_days}`;
   `fridge_days` es `null` hasta que exista la regla de conservación.
6. **`image`**: puede ser `null`; `kind` añade `commons` y `none`; nuevo `url_original`
   (dónde se descargó), para quitar imágenes `source` si el bundle se comparte.
7. **`minutes_total`** pasa a ser "incluye pasivos"; **`minutes_active`** = `minutes` del
   borrador.
8. **`steps[].power`** (microondas) junto a `temp_c` y `program`.

Abierto: hoy `servings: N` mezcla dos cosas, la tanda que se cocina una vez y el desayuno que
se repite haciéndolo cada día (`SKILL.md:258-260`). Propongo que "tanda" = plato con `base` y
`servings > 1`; si eso no basta, un `batch: true` explícito en el borrador, y `yields` en el
contrato sigue esa definición.

---

## 8. Fuentes

Leídas en esta sesión (2026-12-09):

- [A1] America's Test Kitchen, "How to actually follow a recipe":
  https://www.americastestkitchen.com/articles/7947-how-to-actually-follow-a-recipe
- [A2] olive magazine, "How to write a good recipe: 23 top tips":
  https://www.olivemagazine.com/guides/how-to/how-to-write-a-good-recipe-23-top-tips
- [A3] Wikibooks, "Cookbook:Policy/Recipe template" (CC BY-SA 4.0):
  https://en.wikibooks.org/wiki/Cookbook:Policy/Recipe_template
- [A4] Resumen de guías de estilo vía búsqueda (University of Missouri Extension, ATK "Rules of
  the recipe", etc.): https://extension.missouri.edu/media/wysiwyg/Extensiondata/ExtensionWay/Docs/recipe-style-guide-hhs.pdf ,
  https://www.americastestkitchen.com/lessons/articles/2270-rules-of-the-recipe?classId=1587
- [A5] SBS Food / The Cook Up with Adam Liaw, "How to write a recipe that anyone can repeat":
  https://www.sbs.com.au/food/the-cook-up-with-adam-liaw/article/how-to-write-a-recipe-that-anyone-can-repeat/nrovo4ecn
- [A6] *Salt Fat Acid Heat*, solo resúmenes secundarios (NPR, Wikipedia) vistos en búsqueda; no
  leídos: https://www.npr.org/sections/thesalt/2017/05/30/529699099/-salt-fat-acid-heat-a-guide-to-the-elements-of-cooking
- [B1] schema.org/Recipe: https://schema.org/Recipe
- [B2] schema.org/HowToStep: https://schema.org/HowToStep
- [B3] Google Search Central, datos estructurados de Recipe:
  https://developers.google.com/search/docs/appearance/structured-data/recipe
- [B4] Dataset Wikibooks Cookbook en Hugging Face: https://huggingface.co/datasets/gossminn/wikibooks-cookbook
- [B5] RecipeNLG, ficha del dataset: https://huggingface.co/datasets/recipe_nlg
- [C1] Wikibooks ES, "Tortilla de patatas" (CC BY-SA 4.0), texto en bruto con `action=raw`:
  https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Tortilla_de_patatas ; versión inglesa:
  https://en.wikibooks.org/wiki/Cookbook:Spanish_Potato_Omelette
- [C2] Calleja, *La mejor cocinera, recetas de cocina*, Project Gutenberg #8870 (dominio público):
  https://www.gutenberg.org/ebooks/8870
- [C3] Directo al Paladar, "Garbanzos con espinacas: la receta más fácil y tradicional del gran
  potaje andaluz" (estructura leída; JSON-LD comprobado: `image`, `recipeYield`, tiempos,
  `recipeIngredient` en gramos, `recipeInstructions` en un bloque):
  https://www.directoalpaladar.com/recetas-vegetarianas/garbanzos-con-espinacas-receta-tradicional
- [C4] RecipeTin Eats, "Chicken Shawarma (Middle Eastern)" (JSON-LD con `HowToStep` por paso):
  https://www.recipetineats.com/chicken-sharwama-middle-eastern/
- [C5] Vorwerk Thermomix España, "Lentejas estofadas" (notación de pasos):
  https://www.vorwerk.com/es/es/comunidad/noticias/inspiracion-thermomix/recetas/cristinaferrer/lentejas-estofadas-receta-perfecta-velocidad-cuchara
- [C6] Cookidoo, "Tips for creating recipes":
  https://cookidoo.thermomix.com/foundation/en/articles/tips-for-creating-recipes
- [C7] Wikibooks ES, "Merluza a la gallega" (CC BY-SA 4.0):
  https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Merluza_a_la_gallega
- [C8] Wikibooks ES, "Lentejas con chorizo" (CC BY-SA 4.0):
  https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Lentejas_con_chorizo
- [C9] Wikibooks ES, "Pollo Tikka Masala" (CC BY-SA 4.0):
  https://es.wikibooks.org/wiki/Artes_culinarias/Recetas/Pollo_Tikka_Masala
- [D1] Ley de Propiedad Intelectual (RDLeg 1/1996), art. 31, texto consolidado del BOE:
  https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930
- [D2] FSA (Reino Unido), consejos sobre sobras vistos en búsqueda, no leídos completos:
  https://www.food.gov.uk/safety-hygiene/student-guide-to-food-safety-and-hygiene ,
  https://www.food.gov.uk/research/behaviour-and-perception/not-reheating-leftovers-until-steaming-hot-throughout

No he podido leer: Serious Eats ni nada primario de Kenji López-Alt (la web bloquea bots: 403;
la búsqueda solo dio reseñas de *The Food Lab*), la página de la FSA sobre sobras (404) ni
la del USDA (403); Hogarmanía (Arguiñano) y Recetas de Rechupete no salieron en las búsquedas,
así que no cito su formato. Los fragmentos literales de Wikibooks se reproducen bajo CC BY-SA
4.0 con atribución a sus autores (historial de cada página) y enlace; los de Calleja son de
dominio público.
