# 02b · Apps de recetas, voz de usuarios y principios de diseño para cocinar

Fecha: 2026-12-09. Alcance: las apps en sí, sus reseñas y principios de diseño. Las capturas de Mobbin
las cubre otro informe. Se ha leído `00-contrato-datos-v0.md`: la app es un lector del paquete
`week.json`, así que la importación de recetas (schema.org) ocurre en el PC y aquí solo importa cómo
se muestra la fuente.

**Límite importante de las fuentes.** Reddit bloquea las herramientas de búsqueda y lectura usadas:
no se ha leído ningún hilo de r/cooking, r/mealprep, r/Thermomix ni r/selfhosted. La voz de usuarios
sale de reseñas del App Store, issues de GitHub, la encuesta de Mealie de 2024, Hacker News, prensa
(MacStories, PopSci, Android Authority, Nieman Lab) y una recopilación de BuzzFeed de quejas de
r/Cooking. Lo que no tiene URL directa va marcado "sin verificar". Las citas de App Store pasaron por
un modelo de resumen al leer la página: muy probablemente fieles, pero no leídas en crudo.

## Resumen

1. **El modo cocina "bueno" ya tiene forma conocida**: un paso por pantalla con "Paso n de N", texto
   grande, pantalla siempre encendida, ingredientes con su cantidad dentro del paso, temporizadores
   que se tocan desde el paso, varios a la vez, y visibles en la pantalla de bloqueo. Paprika 4, Pestle
   y Crouton cubren casi todo; ninguno lo cubre entero.
2. **Lo que más piden los usuarios** (encuesta de Mealie, reseñas de Mela, issues de Tandoor) es no
   tener que subir a la lista de ingredientes en mitad de un paso, temporizadores fiables con la
   pantalla apagada y que la app recuerde en qué paso iban.
3. **Lo que más odian**: suscripciones (Paprika 4 pasa de pago único a suscripción; Cookidoo cobra
   una suscripción encima de una máquina cara y sube precios), el modo cocina detrás de un muro de pago (Samsung Food), IA metida sin pedirla (NYT
   Cooking: ~77 % de 171 comentarios en contra), importaciones que fallan, listas que se pierden sin
   cobertura en el súper, y servicios que cierran sin exportar (Mealime cerró el 21-10-2026).
4. **Hueco probable para esta app**: la cocina en tanda (batch cooking) y los tuppers. En las apps
   revisadas no se encontró ninguna que combine la preparación de varias recetas (Mealime solo
   reutilizaba ingredientes); no se buscó a fondo en Paprika (escala por comida, menús reutilizables),
   Crouton ni Mealie (raciones por entrada del plan). El contrato ya trae `tupper`, `cook_today` y `servings_planned`:
   ese es el elemento propio.
5. **El contrato tiene ventaja estructural**: `timer_s` explícito evita el fallo de detectar tiempos
   en texto (Pestle no detecta "twenty minutes"), `steps.uses` permite cantidades en el paso sin
   parsear, y el paquete local hace la app offline por diseño (el fallo más repetido en Mealie,
   Tandoor y KitchenOwl).
6. **Diseño**: la HIG asume una distancia de visión de "a foot or two", justo 30-60 cm, así que basta
   el extremo grande de Dynamic Type, controles mucho mayores de 44 pt y chrome oculto en modo cocina.
   El riesgo visual nº 1 de una app de recetas es caer en "crema + serif + terracota" (SD1).
7. **Skills**: las siete cargaron. `better-interface` es solo un orquestador y seis de sus skills de
   dominio no están instaladas; se usó solo lo que dice ella misma.
8. **Tres direcciones visuales** al final para que el usuario elija: "Nativa y callada", "Libreta de
   tandas" y "Encimera de noche".

## Tabla de competidores

Leyenda: ✓ sí (con fuente) · ✗ no (confirmado por la propia app, su código o su mantenedor) · ~
parcial · ? sin verificar o no mencionado (no mencionado no significa que falte) · — no aplica ·
(frag.) solo en un fragmento de buscador, no en la página leída. Las fuentes de cada celda están en
"Qué aman y qué odian" y en "Fuentes". Paprika se comprobó directamente en su página de ayuda v4.

| App | Paso a paso | Ingredientes en el paso | Temporizador desde el texto | Varios temporizadores | Pantalla encendida | Manos libres | Bloqueo / Live Activity | iPad · Watch | Plan semanal | Lista de compra | Fuente original | Precio |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Mela** | ✓ pantalla completa; iPad/Mac un paso + ingredientes al lado | ✗ (resaltado manual) | ? (manual ✓) | ? | ✓ ajuste | ? (no encontrado) | ✓ temporizadores | ✓ iPad y Mac · ? | ~ vía Calendario | ~ vía Recordatorios | ✓ enlace con menú | 6,99 $ pago único |
| **Paprika 4** (antes 3) | ✓ paso resaltado, "Step 3 of 6" | ? (no encontrado) | ✓ | ✓ | ✓ ajuste "Keep Screen On" | ✓ voz (inglés, iOS 26) y lectura en voz alta | ✓ paso y temporizadores en bloqueo y Dynamic Island | ✓ · ✓ seguir pasos desde la muñeca | ✓ día/semana/mes, arrastrar | ✓ por pasillo, fusiona ("5 eggs"), despensa | ✓ campos Source y Source URL | gratis 50 recetas; Premium suscripción |
| **Crouton** | ✓ un paso | ✓ tocar ingrediente → cantidad | ✓ | ✓ + HUD flotante | ? (inferido) | ✓ guiños (Face ID) y gestos de pulgar; Siri | ~ Watch ✓, iPhone ? | ✓ · ✓ | ✓ autogenera | ~ vía Recordatorios | ? | 24,99 $ único + suscripción IA |
| **Pestle** | ✓ texto grande | ✓ resaltados en verde, tocar → cantidad | ✓ solo cifras | ✓ | ✓ al empezar | ✓ voz "Next/Previous"; SharePlay | ~ algo en bloqueo, Live Activity ? | ✓ · ✓ (funciones ?) | ✓ 14 días | ~ desmarcar lo que tienes | ✓ "visit original website" | Pro suscripción o vitalicio |
| **Mealime** (cerrada 21-10-2026) | ✓ (frag.) | ? | ? | ? | ? | ~ anunciado, mecanismo ? | ? | ? | ✓ | ✓ categorías, fusiona | — cerrada | — |
| **Samsung Food** | ✓ de pago (IA) | ? | ~ tiempo por etapa | ? | ? | ? | ? | ✓ · ? | ✓ 7 días | ✓ compartida (quejas de sync) | ✓ enlace | Food+ 6,99 $/mes |
| **NYT Cooking** | ✓ desde la v4.158 (mayo) | ~ marcar ingredientes | ✓ 1 min-24 h (v4.175, nov.) | ✓ | ? | ? | ✓ "on the lock screen" | ✓ · ? | ? (no listado) | ~ solo suscriptores, solo recetas NYT | — no importa | suscripción |
| **Kitchen Stories** | ✓ foto por paso (vídeo por paso sin confirmar) | ? | ~ icono de temporizador por paso (frag.) | ? | ✓ (reseña) | ? | ? | ✓ (y Mac, TV) · ? | ~ ideas semanales | ✓ por receta o combinada | ~ import solo Plus | gratis con anuncios + Plus |
| **Cookidoo** | ✓ en la Thermomix: tiempo, temperatura, velocidad, báscula (frag.) | ✓ en la máquina (frag.) | — la máquina | — | — | — | ~ notificaciones | ✓ · ? | ✓ "Mi semana" | ✓ por categoría o receta | ~ import URL | ~75 $/año |
| **Mealie** (OSS) | ~ diálogo lado a lado, no un paso por pantalla | ✓ `ingredient_references` | ✗ (PR sin temporizador automático) | ✗ | ✓ interruptor (Wake Lock) | ? | — (web) | PWA | ✓ calendario, arrastrar | ✓ etiquetas, fusiona; falla sin red en iPhone | ✓ `orgURL`, oculto en modo cocina | gratis |
| **Tandoor** (OSS) | ~ pasos en tarjetas | ✓ `Step.ingredients` + plantillas de cantidad en el texto | ~ tiempo por paso | ? | ✓ automático (con fallos) | ? | — (web; el temporizador se para con pantalla apagada) | PWA | ? | ✓ por supermercado y orden de categorías; pierde ticks sin red | ✓ `source_url` | gratis |
| **KitchenOwl** (OSS) | ✓ un paso por pantalla, "n / total" | ✓ ingredientes mencionados, escalados | ✗ (solo pedido) | ✗ | ✓ automático (y en la compra) | ? | ? | app Flutter | ✓ sincroniza con compra | ✓ orden que se adapta a la tienda; pierde cambios sin red | ? | gratis |
| **Grocy** (OSS) | ? (parece texto libre) | ? | ? | ? | ? | ? | — (web) | PWA sin offline | ? | ~ por grupo de producto, sin orden de tienda | ✗ sin importación | gratis |

### Importación, sincronización y offline

En esta app la importación ocurre en el PC, pero lo que hacen otros sirve para ese lado:

- **Importación**: Mealie y Tandoor usan la librería Python `recipe-scrapers` (JSON-LD y microdata de
  schema.org/Recipe); Mealie añade `extruct` e `ingredient-parser-nlp` para separar cantidad, unidad y
  alimento. Crouton importa JSON-LD desde la v2026.5, además de OCR, PDF e IA. Mela solo extrae de
  webs que publican los datos estructurados ("only works for websites that support this") y lee las
  descripciones de vídeos. Paprika tiene navegador interno con "Download". NYT Cooking no importa
  nada de fuera.
- **Sincronización**: Mela y Crouton usan iCloud; Paprika, una cuenta propia (Paprika Cloud Sync);
  Pestle cobra la sincronización (Pro); Samsung Food tiene quejas de listas compartidas que no
  sincronizan.
- **Offline**: en las apps nativas no se encontró documentación explícita (?). En las de código
  abierto es el fallo más repetido: Mealie deja la lista en blanco sin red en iPhone, Tandoor pierde
  ticks, KitchenOwl pierde los cambios al reconectar, Grocy no tiene modo offline.

## Qué aman y qué odian los usuarios

### Por app

- **Mela.** Aman: "clean, simple, uncluttered"; quita la "historia de vida" de las webs; 4,6★ (912).
  Odian: no resalta solo los ingredientes de cada paso ("deselecting everything, and then manually
  highlighting the step ingredients"); no guarda la posición al cambiar de app; plan solo vía
  Calendario ("create a meal plan without syncing to iCal"); sin carpetas. Última versión junio 2025.
  [App Store](https://apps.apple.com/us/app/mela-recipe-manager/id1548466041),
  [MacStories](https://www.macstories.net/reviews/mela-an-elegant-and-innovative-recipe-and-cooking-app-for-iphone-ipad-and-mac/),
  [ayuda](https://mela.recipes/help).
- **Paprika.** Aman: fiabilidad durante años, "changed my life for the better", 4,9★ (55 K).
  Odian: estancada desde 2017 (PopSci, antes de la v4), los números escritos con letra "don't scale",
  y ahora el paso a suscripción con Paprika 4. Sincroniza con cuenta propia, no iCloud.
  [App Store](https://apps.apple.com/us/app/paprika-recipe-manager-3/id1303222868),
  [ayuda v4](https://www.paprikaapp.com/help/v4/ios/all/),
  [PopSci](https://www.popsci.com/diy/recipe-apps/),
  [Techloy/The Verge](https://www.techloy.com/brief/recipe-app-paprika-launches-version-4-with-new-features-1u003r0/).
- **Crouton.** Aman: "by far the best recipe organizer", 4,8★ (~3 K); el HUD de temporizadores.
  Odian: manos libres "inconsistent at times"; OCR con letra manuscrita; no escalar a mitad de receta.
  [App Store](https://apps.apple.com/us/app/crouton/id1461650987),
  [MacStories](https://www.macstories.net/reviews/crouton-review-an-elegant-modern-recipe-manager-and-cooking-aid/),
  [Product Hunt](https://www.producthunt.com/products/crouton/reviews).
- **Pestle.** Aman: "nicest simplest app", importación fluida, ingredientes y tiempos resaltados
  dentro del paso. Odian: importaciones que fallan ("Almost 100% of the recipes I try to save will
  not save", 2022), pérdida de datos y tope de 15 recetas gratis (2024).
  [App Store](https://apps.apple.com/us/app/pestle-save-manage-recipes/id1574776971),
  [MacStories](https://www.macstories.net/reviews/pestle-1-2-the-macstories-review/),
  [9to5Mac](https://9to5mac.com/2022/01/21/pestle-cooking-app-for-ios-release/).
- **Mealime.** Aman: lista de compra que combina ("If two recipes call for onion, it combines
  them"). Odian: no se puede buscar recetas, los tiempos se quedan cortos ("5-15 longer to make than
  stated"), cambiar el plan reinicia la lista. Cerró el 21-10-2026 borrando los datos y sin exportar.
  [cierre](https://www.mealime.com/closing),
  [eathealthy365](https://eathealthy365.com/our-honest-mealime-app-review/),
  [iPhone Life](https://iphonelife.com/content/mealime-pro-review-perfect-recipe-app-busy-professionals).
- **Samsung Food.** Aman: "saved me hundreds of dollars". Odian: modo cocina de pago, listas
  compartidas que no sincronizan, anuncios (quitados en la 5.47.0).
  [App Store](https://apps.apple.com/us/app/-/id1133637674),
  [Android Authority](https://www.androidauthority.com/samsung-food-3517054/).
- **NYT Cooking.** Aman: 4,9★ (553 K), "belongs in every kitchen". Odian: funciones de IA impuestas
  ("I pay you because I prefer mine done by people"), confusión con el muro de pago.
  [ayuda](https://thenewyorktimeshelpcenter.helpjuice.com/360011047512-New-York-Times-Cooking/new-york-times-cooking-app),
  [Nieman Lab](https://www.niemanlab.org/2026/10/the-new-york-times-is-adding-more-ai-features-to-its-cooking-app-and-users-arent-thrilled/).
- **Kitchen Stories.** Aman: "Finally, it's not junked up", fotos por paso. Odian: "Ingredients are
  randomly listed in both the ingredients lists and directions", anuncios, importación que no
  funcionaba (2020). [App Store](https://apps.apple.com/us/app/-/id771068291).
- **Cookidoo.** Aman: la máquina hace el trabajo (ajustes y báscula por paso). Odian: suscripción
  sobre una máquina cara, subidas de precio ("outraged", Polonia, dic. 2026).
  [antyweb](https://antyweb.pl/niemal-dwukrotny-wzrost-ceny-abonamentu-thermomix),
  [Cookidoo](https://cookidoo.international/foundation/en/articles/cookidoo-releases).
- **Mealie / Tandoor / KitchenOwl / Grocy.** Lo que piden en GitHub y en la encuesta de Mealie es casi
  un pliego de requisitos de modo cocina (abajo). Lo que se rompe: temporizador de Tandoor que se para
  con la pantalla apagada ("not reliable for cooking, where the screen is usually off while
  waiting", [#4981](https://github.com/TandoorRecipes/recipes/issues/4981)); listas que fallan sin red
  en el súper (Mealie [#3718](https://github.com/mealie-recipes/mealie/issues/3718), Tandoor
  [#4939](https://github.com/TandoorRecipes/recipes/issues/4939), KitchenOwl
  [#1253](https://github.com/TomBursch/kitchenowl/issues/1253)); y no poder ordenar la lista como está
  la tienda (Grocy [#1719](https://github.com/grocy/grocy/issues/1719)).

### Encuesta de Mealie 2024 (lo más cercano a "qué quieres en la cocina")

[q12](https://mealie.io/news/surveys/2024-october/q12/), [q13](https://mealie.io/news/surveys/2024-october/q13/):
"In steps, make links to quantities or ingredients so I don't have to scroll up to the top again";
tocar "carrots" en un paso y ver la cantidad de ese paso; "Allow ticking (marking as done) of the
linked ingredients of a recipe step"; "Timers linked to steps"; "the timer 'floats' and follows as
you scroll down. 2. Multiple timers. 3. Visual warning when timer goes off"; "a button that reads out
one step at a time… just say the word next"; "recipes available offline".

### Voz general

- **La pantalla que se apaga**: "Far too often my screen turns off while my hands are dirty"
  ([OpenEats #148](https://github.com/open-eats/OpenEats/issues/148)). Betty Crocker añadió un
  interruptor de pantalla encendida: lo usó el 3,5 %, con sesiones ~3,1 veces más largas
  ([web.dev](https://web.dev/case-studies/betty-crocker)).
- **Cantidades en el paso y mise en place** ([HN](https://news.ycombinator.com/item?id=23873200)):
  "put all references to an ingredient in the steps in bold"; "no implicit ingredients… Let me mise
  en place without reading the steps!"; "don't say '200g sugar' if you mean '100g… cake; 100g…
  frosting'". Tesis de Buykx (York, 2013): los cocineros no siguen los pasos en orden y entienden
  mejor pasos con la información del ingrediente integrada
  ([White Rose](https://etheses.whiterose.ac.uk/id/eprint/5158/)).
- **Quejas de r/Cooking (vía [BuzzFeed](https://www.buzzfeed.com/mayaogolini/annoying-recipe))**:
  ingredientes divididos sin avisar, ingredientes fuera del orden de uso, un ingrediente que nunca
  aparece en los pasos, pasos con cuatro o cinco acciones, el agua de la pasta mencionada después de
  escurrir.
- **Historias de vida y anuncios**: "I just want to cook dinner!"
  ([HN](https://news.ycombinator.com/item?id=32319879)). Aquí no aplica (las recetas llegan limpias
  del PC), pero confirma que la fuente se enseña sin arrastrar su ruido.
- **Voz**: las reseñas sugieren que obliga a una cocina en silencio y que "next step" a veces repite
  el paso. Sin verificar (resúmenes de búsqueda sin URL concreta).

## Patrones de cocina (cook mode) imprescindibles

Cada patrón con quién lo hace y qué campo del contrato lo alimenta.

1. **Pantalla encendida solo en modo cocina, automática.** KitchenOwl y Tandoor la activan al entrar,
   Pestle al pulsar "Start Cooking"; Mela, Paprika y Mealie la esconden en un ajuste. Apple pide
   activarla "only if necessary" y restaurarla al salir
   ([isIdleTimerDisabled](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled)).
   Propuesta: automática al entrar en modo cocina y en la lista de la compra en el súper, se apaga al
   salir. (No es una regla de la HIG: es evidencia de apps y usuarios.)
2. **Un paso por pantalla con "Paso n de N" y saltos libres.** Paprika ("Step 3 of 6" con flechas y
   salto), KitchenOwl ("n / total"), Pestle, Mela en iPad. Como no se cocina en orden (Buykx), además
   del paginador hace falta ver todos los pasos de un vistazo. Campo: `steps[].n`.
3. **Ingredientes con su cantidad dentro del paso.** Pestle (resaltados, tocar → cantidad), Crouton,
   KitchenOwl, Tandoor; es lo que más pide la encuesta de Mealie y lo que echan de menos en Mela.
   Campo: `steps[].uses` → `ingredients[].display`. Falta: cantidades partidas (ver "Cambios al
   contrato").
4. **Mise en place antes de empezar**: la lista global con ticks (Paprika, NYT, Mela). Campos:
   `ingredients[]` con `group`.
5. **Temporizadores desde el paso, no adivinados del texto.** Todos los buenos los detectan en el
   texto y fallan con "twenty minutes" (Pestle). `timer_s` explícito es mejor. Requisitos:
   - varios a la vez y **con nombre** (Paprika, Crouton, NYT);
   - calculados con **hora de fin**, no con ticks, para que no se paren con la pantalla apagada
     (Tandoor #4981);
   - **visibles mientras navegas** (HUD de Crouton; "the timer floats" en Mealie);
   - suenan con la app cerrada o en silencio (Paprika, Pestle; Crouton usa AlarmKit);
   - **Live Activity** en bloqueo y Dynamic Island con el tiempo restante y, como Paprika 4, el paso
     actual. La HIG: menos de 8 h, presentación mínima con el tiempo y no un logo, un solo control,
     cerrarla al acabar.
6. **Manos libres por capas.** Primero, zonas táctiles enormes (medio ancho de pantalla para
   anterior/siguiente) que funcionen con un nudillo o el dorso del dedo. Segundo, voz corta: Paprika 4
   ("Next step", "Repeat that", "Start a timer for 10 minutes", solo en inglés y con la app delante),
   Pestle ("Next"/"Previous"); en español sería vía Siri/App Shortcuts. Tercero, cámara (guiños y
   gestos de Crouton): "inconsistent at times", mejor dejarlo fuera de v0.
7. **Recordar la posición.** Paprika la guarda; Mela no y lo critican. Volver de otra app o del
   bloqueo al mismo paso con los mismos temporizadores.
8. **La fuente, visible pero fuera del camino.** Mealie la oculta en modo cocina; Paprika separa
   nombre y URL; Mela abre un menú al tocar. Propuesta: en la ficha de receta, "Receta de
   {source.name}" con enlace y crédito de la foto (`image.credit`); nunca en el modo cocina. Campos:
   `source.{url,name,kind}`, `image.{credit,kind}`.
9. **Avisos de esperas largas.** Pestle "Head Up" avisa de marinados largos. En una app de semana es
   aún más útil: "Mañana: descongelar el pollo esta noche". Falta en el contrato.
10. **Offline total.** El paquete local ya lo resuelve; los ticks de la compra deben persistir en el
    móvil aunque no haya red en el súper.
11. **Escalado honesto.** Raciones planificadas frente a `yields`; cifras tabulares; nada de "dos
    tazas" que no escalan (queja de Paprika). Campos: `servings_planned`, `yields`, `grams`.
12. **iPad / horizontal**: dos columnas, ingredientes del paso a un lado y el paso al otro (Mela,
    Crouton). **Watch**: Paprika refleja el paso y lanza temporizadores; deseable, no imprescindible.

**Lista de la compra** (patrones que se repiten): agrupada por sección en el orden de la tienda
(Paprika, Tandoor, KitchenOwl; Grocy lo tiene pedido); líneas fusionadas mostrando de qué recetas
vienen (⊕ de Paprika; los bugs de Mealie con unidades distintas avisan del coste); lo marcado baja a
"Ya lo tengo" (Cookidoo); pantalla encendida y offline.

**Plan semanal**: hoy primero; distinguir "cocino hoy" de "como de tupper"; aquí es donde ninguna app
ayuda con las tandas, y el contrato ya trae `tupper`, `eat_out`, `cook_today` y `servings_planned`.

## Principios de diseño por skill

Las siete skills están escritas para revisar interfaces ya hechas (y varias, para web). Aquí no hay
interfaz todavía, así que no se finge ninguna revisión: se extrae lo que cada una dice que importa
para una app de cocina en iPhone, vista a 30-60 cm, con las manos sucias. Lo que es criterio propio
(no lo dice la skill ni la guía) va marcado como **[criterio]**.

### apple-design (HIG de Apple, copia local de 2026)

Cargó bien. Páginas abiertas: `designing-for-ios.md`, `typography.md`, `accessibility.md`,
`layout.md`, `gestures.md`, `live-activities.md`, `dark-mode.md`, `going-full-screen.md`,
`tab-bars.md`, `siri.md`, `app-shortcuts.md`.

- **La distancia del usuario es exactamente la que Apple asume.** `designing-for-ios.md`, párrafo "Ergonomics" de la introducción:
  "their viewing distance tends to be no more than a foot or two" (30-60 cm). Es decir, la encimera
  está en el borde lejano del caso normal, no fuera de él: no hace falta un "modo cartel", hace falta
  usar el extremo grande de la escala.
- **Tamaños.** `typography.md › Ensuring legibility` y `› Specifications`: Body 17 pt por defecto, mínimo 11 pt en iOS. Con
  Dynamic Type en AX5, Body llega a 53 pt. `accessibility.md › Vision`: "give people the option to
  enlarge text by at least 200 percent". Para la cocina: el texto del paso debe ser un estilo de
  texto del sistema (o una fuente propia que escale igual), nunca un tamaño fijo. **[criterio]**: el
  paso activo en modo cocina debería partir de Title 2/Title 1 (22-28 pt) y no de Body, porque se lee
  a 50 cm de reojo; la HIG no da una cifra para esa distancia.
- **No truncar al crecer.** `typography.md › Supporting Dynamic Type`: "aim to display as much useful
  text at the largest accessibility font size as you do at the largest standard font size". Un paso
  de receta nunca va con `…`.
- **Pesos.** `typography.md`: con pesos finos, "aim for larger than the recommended sizes". En
  cocina, nada de Light/Thin para texto de paso o cantidades.
- **Controles.** `accessibility.md › Mobility`: 44×44 pt por defecto, 28×28 mínimo. Con dedos
  mojados o con nudillo, **[criterio]**: los dos controles del modo cocina (anterior / siguiente)
  deben ser mucho mayores que 44 pt, media pantalla cada uno si hace falta.
- **Zona de alcance.** `designing-for-ios.md › Best practices`: los controles son más cómodos "in the
  middle or bottom area of the display". Siguiente/anterior abajo, no en la barra superior.
- **Esconder el chrome cuando el contenido manda.** `going-full-screen.md › Best practices`:
  "Prioritize content by temporarily hiding toolbars and navigation controls", pero "keep controls
  visible when they're essential". El modo cocina oculta pestañas y navegación, nunca el paso, el
  temporizador ni la salida.
- **Gestos estándar, más de una vía.** `gestures.md › Best practices`: "Give people more than one way
  to interact with your app" y "avoid creating a unique gesture to perform a standard action". Un
  gesto raro (agitar, tocar con dos dedos) para avanzar paso es mala idea; tocar y deslizar, sí, y
  además voz (Siri/App Shortcuts) como alternativa.
- **Voz.** `app-shortcuts.md`: "Keep voice interactions simple" y "brief, memorable activation
  phrases". Candidatas: "Siguiente paso", "Repite el paso", "Pon el temporizador". `siri.md`:
  respuestas "succinct" y que funcionen "audibly and visually".
- **Live Activities para el temporizador.** `live-activities.md` (secciones Best practices, Minimal presentation, Offering interactivity, Starting, updating, and ending, y StandBy presentation): para tareas "that
  have a defined beginning and end", de menos de ocho horas; texto "large, heavier-weight"; la
  presentación mínima debe mostrar el dato, no un logo ("the Timer app's minimal Live Activity
  presentation displays the remaining time"); interactividad limitada a "a single element"; tocarla
  abre la app "at the right location" (el paso del temporizador). Al terminar, cerrarla y dejarla
  15-30 min como mucho. StandBy: revisar en Night Mode (tinte rojo). Un iPhone cargando en horizontal
  en la encimera es justo StandBy.
- **Modo oscuro.** `dark-mode.md › Best practices`: "Avoid offering an app-specific appearance
  setting", aunque "In rare cases, consider using only a dark appearance" para contenido inmersivo.
  Conflicto abierto con un modo cocina siempre oscuro: ver "Conflictos entre skills".
- **Fotos en oscuro.** `dark-mode.md`: "Soften the color of white backgrounds" en imágenes. Las fotos
  de recetas con fondo blanco (muy comunes en webs de recetas) brillan en modo oscuro.
- **Pestañas.** `tab-bars.md`: navegan, no actúan; pocas; siempre visibles fuera del modo inmersivo.
  Para esta app caben 3: Semana, Recetas, Compra.
- **Lo que la HIG no dice.** No hay guía sobre mantener la pantalla encendida (busqué "idle", "auto-lock",
  "sleep" en las 123 páginas: nada aplicable). Que el modo cocina desactive el bloqueo automático es
  evidencia de competidores y de usuarios, no de Apple.
- **Lente de oficio** (de la propia skill): un punto de vista, la audacia gastada en un solo sitio,
  la marca en el contenido y la tipografía y no en los controles; los componentes del sistema para
  navegar. Advierte de tres plantillas: crema + serif + terracota; casi negro + un acento ácido;
  "broadsheet" de filetes finos.

### apple-motion (WWDC "Designing Fluid Interfaces", traducido a web)

Cargó bien. Está escrito para CSS/JS; aquí se traduce a principios sin código.

- **Respuesta inmediata, en el toque y no al soltar.** Con dedos mojados el toque es impreciso; que el
  botón reaccione al bajar el dedo confirma que "ha pillado".
- **Interrumpible.** Un deslizamiento entre pasos debe poder agarrarse y devolverse a mitad; nunca
  bloquear la entrada durante una transición.
- **Muelles sin rebote por defecto** (amortiguación 1.0); rebote solo si el gesto llevó impulso
  (deslizar con fuerza a otro paso).
- **Coherencia espacial.** Si el paso siguiente entra por la derecha, el anterior vuelve por la
  izquierda; una hoja que sube desde el temporizador vuelve a él.
- **Retroalimentación multimodal con criterio** (causalidad, armonía, utilidad): háptica y sonido
  solo en momentos con significado. En cocina el aviso de fin de temporizador es el caso claro; un
  "tic" háptico en cada paso, no.
- **Movimiento reducido**: sustituir deslizamientos por fundidos; sin rebote. Transparencia
  reducida: superficies sólidas.
- **Tipografía**: tracking negativo en tamaños grandes, positivo en pequeños; jerarquía con peso +
  tamaño + interlineado como conjunto; respetar Dynamic Type; fuente del sistema salvo motivo.
- **Principios de diseño (WWDC 2026)**, con un ejemplo que es de nuestro dominio: "an allergy-aware
  recipe app must not suggest a harmful ingredient" (Responsabilidad). Y **Simplicidad no es
  minimalismo**: "sometimes adding context simplifies". En cocina, repetir la cantidad dentro del
  paso añade texto pero simplifica.
- **Orientación**: cada pantalla responde "¿dónde estoy, adónde puedo ir, cómo salgo?". En modo
  cocina: "Paso 4 de 9", qué viene después, salir.

### better-interface

Cargó, pero **es solo un orquestador**: delega en siete skills de dominio y seis no están instaladas
(`better-accessibility`, `better-layout`, `better-writing`, `better-colors`, `better-ui`,
`better-motion`; en el directorio local de skills solo existen `better-interface` y `better-typography`). Su
propia regla prohíbe reconstruir esos dominios de memoria, así que de ella solo se toma lo que dice
por sí misma:

- **Disparadores de severidad alta** que valen como lista de comprobación futura para la app:
  control sin nombre accesible; movimiento que ignora "reducir movimiento"; contenido cortado a 320
  pt o al 200 % de texto; contraste de texto insuficiente; estado comunicado solo por color (p. ej.
  "hecho" solo en verde en la lista de la compra); **texto truncado sin forma de ver el valor
  completo**; un error que no dice cómo recuperarse; un cambio de estado comunicado solo por
  movimiento.
- **El arreglo más barato primero**: borrar, usar la plataforma, reutilizar, corregir el valor, y
  solo al final añadir. Para el diseño: antes de inventar un control propio (p. ej. un temporizador
  dibujado a mano), usar el del sistema.
- **Revisar también estados vacíos, de carga, de error y anchos estrechos.** Aquí: semana sin plan,
  receta sin foto, paquete de semana que no llegó, iPhone SE / modo Zoom.

### better-typography

Cargó bien. Escrita para CSS; principios trasladables:

- **Pocas fuentes, tamaños y pesos**; jerarquía con peso y tamaño. Serif de titular sobre sans de
  texto se lee como decisión; dos sans casi iguales, como error.
- **Por debajo de ~18 px, peso 400 o más**; pesos 100-300 solo a 28 px o más.
- **Interlineado por rol**: titulares 1.1-1.3, texto 1.5-1.6; texto que ocupa tres o más líneas,
  nunca menos de 1.4. Un paso de receta suele ocupar 3-5 líneas: interlineado generoso.
- **Medida de 60-75 caracteres** para texto largo. En iPhone vertical a tamaño grande la medida será
  corta (25-35 caracteres); en iPad u horizontal hay que limitarla.
- **Cifras tabulares en valores que cambian**: temporizadores, cantidades escaladas, kcal/proteína.
  Que la cuenta atrás no "baile".
- **Truncado con vuelta atrás** (coincide con la HIG): nada de títulos de receta cortados sin modo de
  leerlos enteros.
- **Puntuación tipográfica** (comillas, rayas, "…", espacio fino entre número y unidad: "150 g").
  **[criterio]**: espacio de no separación entre cantidad y unidad para que "150" y "g" nunca queden
  en líneas distintas.
- **`lang` correcto**: en iOS, el idioma de la app en español para que la partición de palabras y la
  voz (VoiceOver, lectura de pasos) pronuncien bien.

### avoid-ai-design

Cargó bien. Su catálogo es la lista de lo que hay que evitar en las direcciones visuales:

- **Primer orden**: degradado violeta-azul, Inter para todo, héroe centrado con tres tarjetas, shadcn
  sin tocar, texto con degradado.
- **Segundo orden ("IA con gusto")**: **SD1** crema + terracota con serif de alto contraste (el
  "look Claude", `#F4F1EA` / `#D97757`); **SD2** casi negro + un acento verde ácido o bermellón;
  **SD3** "broadsheet" (filetes finos, radio cero, columnas densas); **SD4** cromo de plantilla
  (etiquetas en mayúsculas espaciadas, metadatos con "·", monoespaciada para datos pequeños, "→" en
  cada enlace); **SD5** una palabra del titular resaltada; **SD6** 01/02/03 decorativos; **SD9**
  fondos azul pizarra, espresso con naranja, beige o arena; **C10** paleta de un solo tono; **T2**
  las "fuentes gratis con gusto" (Space Grotesk, Geist, Syne, Sora, Instrument Serif, Fraunces, Cal
  Sans).
- **Por qué importa aquí**: una app de recetas es el terreno natural de SD1 (crema, serif editorial,
  terracota "de barro"). Es lo primero que saldría por defecto y lo primero que hay que descartar o
  justificar.
- **Método**: la dirección sale del tema (sus materiales, su lugar, lo que su mundo ya imprime), no de
  un menú de estilos. 4-6 colores con funciones, las fuentes y su papel, el layout en una frase, un
  detalle de firma. **Prueba del competidor**: si la idea vale igual para Paprika o Mela, es de
  categoría, no de este producto.
- **60/30/10**: un color dominante, uno secundario, un acento escaso.

### frontend-design:frontend-design

Cargó bien. Coincide con avoid-ai-design en las cinco plantillas (crema/terracota, casi negro/ácido,
broadsheet, kit de tarjetas SaaS, cromo de plantilla). Lo propio que aporta para esta app:

- **Partir del tema**: qué es, para quién, cuál es el trabajo principal. Aquí: una persona, su semana
  de tuppers, cocinar en tanda el domingo, comprar en Mercadona, números de macros que vienen de una
  CLI.
- **La estructura es información**: numerar solo si el contenido es una secuencia. **Los pasos de una
  receta sí lo son**, así que "Paso 3 de 8" es legítimo; numerar los días o las secciones de la
  compra, no.
- **Evitar**: resaltar una sola palabra del titular, etiquetas en mayúsculas, etiquetas innecesarias
  encima del contenido.
- **Movimiento**: el que responde a una acción (abrir, expandir, confirmar) es bienvenido; el
  decorativo (aparecer deslizando cada bloque) delata plantilla.
- **Escritura**: verbos claros ("Empezar a cocinar", no "Continuar"); la acción conserva su nombre
  en todo el flujo; los vacíos invitan a actuar ("Esta semana aún no tiene plan. Genera el menú en el
  PC con /menu."); los errores dicen qué pasó y cómo arreglarlo.
- **Gastar la audacia en un sitio** y quitar un accesorio antes de salir.

### taste-skill:design-taste-frontend

Cargó bien. Distingue "página" (se lee y desplaza) de "pantalla de app" (se trabaja en ella); esta
app es lo segundo, así que aplica `references/app-screens.md`. Ojo: su estudio son 23 pantallas de
escritorio y la sección del móvil es "house rule", no medición. Probé su repartidor
(`draw.mjs --app --kind workspace --options 3`) con una descripción de esta app: ofreció solo dos
estilos de escritorio (`achromatic-ledger`, `editorial-greeting`), ninguno pensado para cocina; no
se usan como dirección, solo como vocabulario.

- **Cada pantalla responde una pregunta primero.** Semana: "¿qué como hoy y qué cocino hoy?". Receta
  en cocina: "¿qué hago ahora?". Compra: "¿qué me falta coger?". Lo más grande de la pantalla es lo
  que responde esa pregunta.
- **Un hallazgo arriba**: el dato de hoy que más importa ("Hoy cocinas 2 recetas para 6 tuppers").
- **La tarea más frecuente a un toque**: desde Hoy, "Empezar a cocinar" la receta con `cook_today`.
- **Color en los datos, no en el cromo**: la navegación neutra; el color va en lo que significa algo
  (hoy, cocinar hoy, temporizador en marcha).
- **Las cifras son tipografía, no fichas**: kcal y proteína como números, sin iconos en círculos de
  color ni minigráficos.
- **Superficies planas**: separación por un escalón de tono, sin sombras en reposo, sin cristal ni
  desenfoques, sin degradados.
- **Datos honestos**: ceros como ceros, valores ausentes como un guion gris, la sección vacía conserva
  su marco.
- **Palabras del oficio** en etiquetas y vacíos ("Para tupper", "Comes fuera", "Sobra para el
  martes"), no "Elementos" o "Estado".
- **Un elemento que solo tenga este producto**, hecho con sus cosas: aquí, p. ej., la semana como
  fila de tuppers (qué receta llena cada comida y de qué tanda sale).
- **En el móvil**: márgenes 16-20 px, objetivos táctiles de al menos 44 px, título 20-24 px, una sola
  fila de controles encima de los datos, las listas como filas de dos líneas.
- **Sus prohibiciones duras de página** (sin numeración índice, sin filetes, sin etiquetas pequeñas)
  se relajan en pantallas de app; la numeración solo como dato ("1." de un ranking, un nodo).

### Conflictos entre skills (sin resolver aquí)

1. **Numerar pasos.** taste-skill prohíbe "01 / 02 / 03" y "Step 2" en páginas y solo admite números
   "como dato" en apps; frontend-design y apple-design lo permiten cuando el contenido es una
   secuencia real. Los pasos de una receta son secuencia real: **[criterio]** "Paso 3 de 8" en el
   modo cocina, sin ceros a la izquierda ni números decorativos gigantes.
2. **Modo cocina oscuro.** La HIG dice no ofrecer un ajuste de apariencia propio de la app, pero
   permite oscuro permanente "in rare cases" de contenido inmersivo. Un modo cocina siempre oscuro
   (menos deslumbramiento, ahorra batería en OLED) choca con lo primero. Opciones: seguir siempre al
   sistema, o tratar el modo cocina como "inmersivo" y justificarlo. Decide el usuario.
3. **Filetes finos.** taste-skill los prohíbe en páginas y los admite (1 px muy suave) en filas de
   listas y tablas; la HIG usa separadores en listas. En la lista de la compra los separadores son
   legítimos.
4. **Serif.** better-typography y frontend-design ven bien un serif de titular sobre sans de texto;
   avoid-ai-design avisa de que el serif de alto contraste es parte de SD1. Se puede usar, pero no
   con crema y terracota, y no Fraunces/Instrument Serif por defecto.
5. **Fuente del sistema.** La HIG y apple-motion recomiendan la fuente del sistema (Dynamic Type,
   tamaños ópticos, accesibilidad gratis); avoid-ai-design marca "Inter o la pila del sistema para
   todo" como T1, una señal de primer orden de diseño por defecto. Las direcciones A y C usan SF Pro
   para todo y aceptan ese riesgo: su personalidad tiene que salir del color de dato, de la escala y
   del elemento propio (la tira de tuppers, el paso a tamaño cartel), no de la fuente.

## Anti-patrones

### De producto y de cocina

- **Pantalla que se apaga** en mitad de un paso, o mantenerla encendida en toda la app (Apple: solo
  "if necessary").
- **Cantidades solo arriba**: obligar a subir a la lista con las manos sucias.
- **Temporizador que se para con la pantalla apagada** o que vive solo dentro de la pantalla del paso.
- **Detectar tiempos en el texto** cuando el dato ya viene estructurado (`timer_s`).
- **Gestos inventados** para acciones estándar (agitar, dos dedos) y manos libres por cámara como
  única vía.
- **Controles pequeños o arriba del todo** en modo cocina; "Siguiente" a 44 pt en la barra superior.
- **Perder la posición** al cambiar de app o al bloquear.
- **Lista de compra que depende de la red** o que pierde los ticks.
- **Paso con cuatro o cinco acciones**, ingredientes que aparecen en el paso y no en la lista, o al
  revés, "200 g" que en realidad son dos usos (esto lo debe cuidar la generación de recetas en el PC).
- **La fuente dentro del modo cocina** o, al revés, sin crédito visible en la ficha.
- **Ajustes de apariencia propios** sin motivo (HIG), texto de tamaño fijo, títulos truncados sin
  forma de leerlos enteros.
- **Lo que odian de la competencia y aquí no tiene sentido**: muros de pago, anuncios, IA metida sin
  pedirla, cuentas y sincronización propias.

### De aspecto "hecho por IA" (avoid-ai-design, frontend-design, taste-skill)

- **SD1, el más probable en recetas**: fondo crema o pergamino, serif de alto contraste, acento
  terracota o barro. Es el look por defecto de "cocina cálida" y el propio look de Claude.
- **SD2**: casi negro con un acento verde ácido o bermellón (un modo cocina oscuro cae aquí con
  facilidad si el acento es "verde albahaca neón").
- **SD9**: espresso con naranja, beige o arena, azul pizarra. En cocina: "madera y especias".
- **C10**: todo de un solo tono (verdes "saludables" para todo).
- **SD4 / T5**: etiquetas en MAYÚSCULAS espaciadas ("INGREDIENTES", "PASOS"), metadatos con "·"
  ("25 min · 4 raciones · fácil"), monoespaciada para gramos, "→" en cada botón.
- **SD6**: 01 / 02 / 03 gigantes como decoración. Los pasos sí son secuencia: "Paso 3 de 8" en
  tamaño de texto, no un número decorativo enorme.
- **T2**: Fraunces, Instrument Serif, Space Grotesk, Geist, Syne, Sora, Cal Sans como único gesto de
  diseño.
- **Kit de tarjetas**: cada receta y cada día en tarjetas iguales con el mismo radio y la misma
  sombra gris; degradados de adorno; iconos en círculos de color sobre kcal y proteína; minigráficos.
- **Cristal y desenfoques** sobre el contenido (la HIG reserva Liquid Glass a la capa de controles).
- **Emojis** de comida en etiquetas, vacíos o navegación.
- **Movimiento decorativo**: cada bloque entrando con fundido y subida; rebotes en todo.

## Propuesta de direcciones visuales

Tres direcciones distintas en densidad y en ánimo, no solo en color. Todas comparten la base no
negociable: fuente con Dynamic Type, controles del sistema para navegar (pestañas Semana, Recetas,
Compra), cifras tabulares, modo cocina con el chrome oculto y anterior/siguiente enormes abajo. Los
colores van en palabras con un hex orientativo; hay que medir el contraste cuando se diseñe.

Comprobadas contra SD1-SD9, C10 y T2 (A y C aceptan el riesgo T1 de usar solo la fuente del sistema; ver "Conflictos entre skills"), y con la prueba del competidor: cada una se apoya en algo que
Paprika o Mela no tienen (tuppers, tandas, Mercadona, macros que vienen de una CLI).

### A. "Nativa y callada"

- **Idea**: la app parece de Apple y desaparece; la única personalidad es el dato de hoy.
- **Tipografía**: SF Pro en toda la app, con los estilos de texto del sistema. En modo cocina, el paso
  en Title 1/Title 2 semibold (28/22 pt a tamaño por defecto, escalando con Dynamic Type). Cifras
  (gramos, kcal, cuenta atrás) en SF Pro con cifras tabulares; el temporizador en SF Pro Rounded,
  como el Reloj de iOS.
- **Color**: colores semánticos del sistema (fondo blanco / negro según el sistema, grises de
  etiqueta). Un único color de dato, **verde laurel** (~`#3D7A4E` en claro; en oscuro una versión
  más clara pero apagada, ~`#6FA37E`, nunca verde ácido), solo para "hoy", "cocinar hoy" y el
  temporizador en marcha. Nada más lleva color. Se descartó un rojo tomate: en modo oscuro del
  sistema quedaba negro + un acento bermellón, que es SD2.
- **Densidad**: media en Semana y Compra (filas de lista estándar), mínima en modo cocina (un paso,
  sus ingredientes, el temporizador).
- **Ánimo**: tranquilo, fiable, invisible.
- **Planificar frente a cocinar**: mismas pantallas a distinta escala; el modo cocina sigue la
  apariencia del sistema (cumple la HIG, sin ajuste propio).
- **Referencia**: Paprika 4 (modo cocina, Live Activity) con la sobriedad de Recordatorios y el
  temporizador del Reloj de iOS.
- **Riesgo**: que sea anodina; su firma depende de lo bien resuelto que esté "Hoy".

### B. "Libreta de tandas"

- **Idea**: la semana es una fila de tuppers y la tanda del domingo es la protagonista. Sale del
  mundo real de esta app: la lista escrita a boli, la etiqueta del tupper con la fecha, el ticket del
  súper.
- **Tipografía**: una serif de texto robusta, de baja modulación (de libro de cocina de uso, no de
  revista; no Fraunces ni Instrument Serif), solo para títulos de receta y nombres de día; el resto en
  SF Pro. Cifras siempre en la sans, tabulares. Nada de mayúsculas espaciadas.
- **Color**: papel **blanco** puro o ligeramente frío (~`#F6F8FA`, con el azul como canal más alto; nada crema), tinta casi negra neutra, **azul
  bolígrafo** (~`#1F43A8`) como único acento para lo que se marca y lo que se toca, y tintes pálidos
  de identidad por tanda (cada receta cocinada el domingo tiene su tinte, y sus tuppers durante la
  semana lo heredan). Comprobar que el azul no derive a índigo (C2).
- **Densidad**: alta en planificación (la semana entera en una pantalla: días × comidas, qué tupper
  sale de qué tanda, kcal y proteína del día contra objetivo), mínima en modo cocina.
- **Ánimo**: ordenado, doméstico, de cuaderno que se usa.
- **Firma**: la "tira de tuppers" de la semana, el elemento que solo tiene este producto.
- **Planificar frente a cocinar**: es la más rica para planificar; el modo cocina pierde la serif y
  se queda en sans grande.
- **Referencia**: Crouton (planificador semanal, ingrediente tocable en el paso) y la claridad de
  Mela.
- **Riesgo**: el serif + papel se acerca a SD1. Por eso papel frío, azul y no terracota, y serif solo
  en títulos.

### C. "Encimera de noche"

- **Idea**: el móvil apoyado en la encimera es una pantalla de cocina, como el reloj del horno o
  StandBy: se lee de reojo a 60 cm, con vapor y con luz de campana.
- **Tipografía**: SF Pro Display en pesos altos (semibold/bold) a tamaños de cartel en modo cocina; el
  paso es lo más grande de la pantalla y las cantidades del paso van en negrita dentro del texto. La
  cuenta atrás, muy grande y tabular. Fuera del modo cocina, la escala normal del sistema.
- **Color**: en modo cocina, **negro real** (`#000`, no `#0B0B0B`), tinta **blanca suavizada**
  (~`#F2F2F2`) y un único acento **amarillo yema** (~`#FFC633`) solo para el temporizador y el paso
  actual en la lista. Sin verde ácido ni bermellón (SD2). Fuera del modo cocina, sigue al sistema.
- **Densidad**: la más baja; en modo cocina una idea por pantalla. La Semana y la Compra quedan en
  listas sobrias, sin firma propia.
- **Ánimo**: concentrado, nocturno, de herramienta.
- **Planificar frente a cocinar**: todo el diseño se gasta en cocinar; planificar es correcto pero
  plano.
- **Referencia**: el modo guiado de Pestle (texto grande, ingredientes resaltados) con StandBy y la
  Live Activity del temporizador de iOS.
- **Riesgo**: choca con la HIG ("Avoid offering an app-specific appearance setting"); solo cabe
  tratándolo como modo inmersivo ("In rare cases, consider using only a dark appearance") y sin
  ajuste. Y en cocinas muy iluminadas el negro refleja más; habría que probarlo de día.

Para elegir: A si se quiere el mínimo riesgo y que dure; B si la semana y las tandas son lo que más se
usa; C si lo que más se usa es cocinar con el móvil en la encimera.

## Cambios al contrato (propuestas, sin esquema paralelo)

1. **Cantidades partidas por paso.** `steps[].uses` solo da ids. Para "100 g para la masa, 100 g para
   la cobertura" permitir que un uso lleve su cantidad: `uses: ["i1", {"id": "i2", "display": "100 g
   de azúcar"}]` o un campo hermano `uses_display`. Lo decide el informe de recetas.
2. **Nombre del temporizador.** `timer_label` en el paso ("arroz", "horno") para distinguir varios a la
   vez en pantalla y en la Live Activity.
3. **Esperas y antelación.** Un campo para lo que hay que hacer antes (descongelar, marinar, remojar),
   con cuánto tiempo, para avisar desde la Semana el día anterior (patrón "Head Up" de Pestle).
4. **Sección de tienda en la compra.** `shopping[]` tiene `chain` y `line` pero no la sección; añadir
   `section` (y su orden) para agrupar como está el Mercadona, y `recipes` con los ids de origen para
   mostrar de dónde sale cada línea.
5. **De qué tanda sale cada tupper.** En `meals[].dishes[]`, cuando `cook_today` es falso, un
   `cooked_on` (fecha de la tanda) para dibujar la tira de tuppers y avisar de lo que caduca.
6. **Fuente**: valorar `source.author` (el nombre de la persona además del sitio) para el crédito.
7. **Escritura de vuelta** (ticks de compra, "cocinado", posición en el paso): en v0 al menos deben
   persistir en el móvil aunque no vuelvan al PC; la pregunta abierta del contrato sigue abierta.

## Fuentes

### Competidores (iOS)

- Mela: https://apps.apple.com/us/app/mela-recipe-manager/id1548466041 ·
  https://apps.apple.com/us/app/mela-recipe-manager/id1568924476?mt=12 · https://mela.recipes/ ·
  https://mela.recipes/help ·
  https://www.macstories.net/reviews/mela-an-elegant-and-innovative-recipe-and-cooking-app-for-iphone-ipad-and-mac/
- Paprika: https://apps.apple.com/us/app/paprika-recipe-manager-3/id1303222868 ·
  https://www.paprikaapp.com/help/v4/ios/all/ · https://www.popsci.com/diy/recipe-apps/ ·
  https://www.techloy.com/brief/recipe-app-paprika-launches-version-4-with-new-features-1u003r0/
- Crouton: https://apps.apple.com/us/app/crouton/id1461650987 · https://crouton.app/ ·
  https://www.macstories.net/reviews/crouton-review-an-elegant-modern-recipe-manager-and-cooking-aid/ ·
  https://www.producthunt.com/products/crouton/reviews
- Pestle: https://apps.apple.com/us/app/pestle-save-manage-recipes/id1574776971 ·
  https://pestlechef.app/ · https://www.macstories.net/reviews/pestle-1-2-the-macstories-review/ ·
  https://9to5mac.com/2022/01/21/pestle-cooking-app-for-ios-release/ ·
  https://techcrunch.com/2024/07/08/pestles-app-can-now-save-recipes-from-reels-using-on-device-ai
- Mealime: https://www.mealime.com/closing · https://www.mealime.com/ ·
  https://support.mealime.com/article/88-how-to-use-cooking-mode (fragmento) ·
  https://support.mealime.com/article/73-viewing-and-cooking-recipes (fragmento) ·
  https://eathealthy365.com/our-honest-mealime-app-review/ ·
  https://iphonelife.com/content/mealime-pro-review-perfect-recipe-app-busy-professionals ·
  https://blog.eatthismuch.com/best-mealime-alternatives/
- Samsung Food: https://apps.apple.com/us/app/-/id1133637674 ·
  https://www.androidauthority.com/samsung-food-3517054/ ·
  https://news.samsung.com/global/samsung-announces-global-launch-of-samsung-food-an-ai-powered-personalized-food-and-recipe-service ·
  https://recipesage.com/alternatives/samsung-food/ (competidor, sesgado) ·
  https://unitq.com/unitq-scorecards/whisk (fragmento)
- NYT Cooking: https://apps.apple.com/us/app/-/id911422904 ·
  https://thenewyorktimeshelpcenter.helpjuice.com/360011047512-New-York-Times-Cooking/new-york-times-cooking-app ·
  https://thenewyorktimeshelpcenter.helpjuice.com/360011047512-New-York-Times-Cooking/19698276311700-Cooking-Recipe-Box ·
  https://www.niemanlab.org/2026/10/the-new-york-times-is-adding-more-ai-features-to-its-cooking-app-and-users-arent-thrilled/
- Kitchen Stories: https://apps.apple.com/us/app/-/id771068291 · https://pages.kitchenstories.com/en/app ·
  https://home-connect.com/is/en/works-with/food-recipes/kitchen-stories ·
  https://screensdesign.com/showcase/kitchen-stories-easy-recipes ·
  https://www.kitchenstories.com/en/stories/faq-all-your-kitchen-stories-plus-questions-answered
- Cookidoo: https://apps.apple.com/us/app/-/id1470401164 ·
  https://cookidoo.international/foundation/en/articles/cookidoo-releases ·
  https://globalsupport.vorwerk.com/hc/en-us/articles/360005449559-What-is-Guided-Cooking (fragmento) ·
  https://cookidoo.co.uk/foundation/en/pages/tutorials-organise ·
  https://cookidoo.co.uk/foundation/tutorials/en-GB/courses/how-to-import/import-followthesesteps ·
  https://antyweb.pl/niemal-dwukrotny-wzrost-ceny-abonamentu-thermomix

### Código abierto

- Mealie: https://github.com/mealie-recipes/mealie/releases/tag/v2.3.0 ·
  https://github.com/mealie-recipes/mealie/issues/5420 · https://github.com/mealie-recipes/mealie/issues/2305 ·
  https://github.com/mealie-recipes/mealie/pull/8705 · https://github.com/mealie-recipes/mealie/issues/9014 ·
  https://github.com/mealie-recipes/mealie/issues/3718 · https://mealie.io/documentation/getting-started/features/ ·
  https://mealie.io/news/surveys/2024-october/q12/ · https://mealie.io/news/surveys/2024-october/q13/
- Tandoor: https://github.com/TandoorRecipes/recipes · https://github.com/TandoorRecipes/recipes/issues/4981 ·
  https://github.com/TandoorRecipes/recipes/issues/2318 · https://github.com/TandoorRecipes/recipes/issues/4590 ·
  https://github.com/TandoorRecipes/recipes/issues/4939 · https://docs.tandoor.dev/features/templating/ ·
  https://docs.tandoor.dev/features/shopping/
- KitchenOwl: https://kitchenowl.org/features · https://github.com/TomBursch/kitchenowl/issues/755 ·
  https://github.com/TomBursch/kitchenowl/issues/986 · https://github.com/TomBursch/kitchenowl/issues/1253
- Grocy: https://grocy.info/ · https://github.com/grocy/grocy/issues/1719 ·
  https://github.com/grocy/grocy/issues/210

### Voz de usuarios y diseño

- https://github.com/open-eats/OpenEats/issues/148 · https://news.ycombinator.com/item?id=42863160 ·
  https://news.ycombinator.com/item?id=23873200 · https://news.ycombinator.com/item?id=32319879 ·
  https://news.ycombinator.com/item?id=32321581 · https://web.dev/case-studies/betty-crocker ·
  https://etheses.whiterose.ac.uk/id/eprint/5158/ · https://www.buzzfeed.com/mayaogolini/annoying-recipe
- Apple: https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled ·
  https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes · HIG local
  en la copia local de las HIG de Apple (`designing-for-ios.md`, `typography.md`,
  `accessibility.md`, `layout.md`, `gestures.md`, `live-activities.md`, `dark-mode.md`,
  `going-full-screen.md`, `tab-bars.md`, `siri.md`, `app-shortcuts.md`).

### Skills cargadas

`apple-design`, `apple-motion`, `better-interface` (sin sus seis skills de dominio),
`better-typography`, `avoid-ai-design` (más `references/ai-tells-catalog.md` y
`aesthetic-directions.md`), `frontend-design:frontend-design`, `taste-skill:design-taste-frontend`
(más `references/app-screens.md` y una prueba de `draw.mjs --app`).
