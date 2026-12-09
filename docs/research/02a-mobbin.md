# 02a · Referencias de UI y flujos en Mobbin (iOS)

Fecha: 2026-12-09. Fuente: Mobbin MCP (`search_screens` en modo `deep`, `search_flows`), plataforma iOS.
Objetivo: recopilar referencias para la app personal de iPhone que muestra la semana de menús y recetas
generada en el PC (ver `00-contrato-datos-v0.md`: semana → días → comidas → platos → recetas con pasos,
ingredientes, imagen y fuente; lista de la compra). **No es un diseño**: solo referencias, qué copiar y qué evitar.

Todas las pantallas se han mirado en la imagen devuelta, no solo en los metadatos. Las pantallas que solo
vi dentro de un flujo se enlazan al flujo e indico «pantalla N del flujo». En los flujos largos (6-11
pantallas) solo comento los fotogramas que Mobbin devolvió como vista previa.

## Avisos de Mobbin

- Ninguna llamada devolvió `ai_usage_notice`.
- Ninguna llamada devolvió error de límite de uso, de plan de pago ni de créditos de IA.

## Apps pedidas por nombre

| App | Resultado |
|---|---|
| Crouton | Sí, muchas pantallas y flujos (la app con más material útil). |
| Kitchen Stories | Sí. |
| NYT Cooking | Sí. |
| Tasty | Sí (modo paso a paso). |
| HelloFresh | Sí. |
| Mela, Paprika, Mealime, Samsung Food (Whisk), Pestle, Yummly, BBC Good Food, Cookpad | La búsqueda por nombre no devolvió pantallas de la app (devolvió Crouton, NYT, Recime, Julienne, CREME, Cherrypick, etc.). |
| Apple Fitness, Duolingo, Things 3, Structured | Sí (patrones de foco y de «hoy»). |

Otras apps de recetas que salieron solas y merecen mirarse: Recime, CREME, Julienne, Cherrypick, Centr,
BitePal, Wabi, Alma, Blue Apron.

---

## 1. Plan semanal (calendario de la semana)

Mejores referencias:
- [Crouton · Meal Plan](https://mobbin.com/screens/8152dc30-0ed1-43b2-bad3-e2d5783dc246): una tarjeta por día, cabecera «Monday Jun 8» y debajo miniatura + título; hoy con borde de color. **Robar**: lista vertical de 7 tarjetas, legible de un vistazo y sin rejilla.
- [Recime · My Meal Plan](https://mobbin.com/screens/5780fcc2-a600-41d5-8dd3-5c232926f690): rango «23 Mar – 29 Mar» con flechas ‹ ›, «Today • Monday 23» en color y etiquetas de tipo de comida (Dinner/Snack). **Robar**: navegar semana a semana con flechas y marcar hoy con texto, no solo con color.
- [BitePal · Meal plan](https://mobbin.com/screens/6fe19c81-cca8-4b7a-a83c-924360c77685): tira L-D con el día seleccionado y, debajo, bloques Breakfasts / Meals / Snacks con plato redondo + «795 kcal • 15 min». **Robar**: tira de 7 días + contenido del día; encaja con `totals` y `minutes_*`.
- [Wabi · semana](https://mobbin.com/screens/a6147a60-54d3-46a6-9e80-4a6949846227): estilo editorial, título serif de la semana, «Monday» destacado, etiqueta BREAKFAST/LUNCH/DINNER en versalitas pequeñas, foto a la derecha. **Robar**: jerarquía tipográfica tranquila para una semana que solo se lee.

Para `tupper` / sobras: [Cherrypick · Cook it](https://mobbin.com/screens/bf3b0936-aafc-49d2-ab1a-327c4f73b697) repite el mismo plato en otro hueco con una etiqueta «Leftovers». Es lo más parecido a `tupper`/`cook_today: false` que devolvió Mobbin. Para `eat_out` no hay referencia clara.

Evitar:
- [Notion · Weekly Plan](https://mobbin.com/screens/3cb253aa-3a56-462b-9cee-76decd1366a6): la semana como checklist genérica de «To-do», sin fotos ni tipo de comida.
- [Cherrypick · semana con arrastre](https://mobbin.com/screens/f7468e0d-2be6-4f00-81b3-87af39738cd4): rejilla con huecos vacíos para arrastrar. Sobra en una app de solo lectura.

## 2. Vista de un día con sus comidas

Mejores referencias:
- [Crouton · día con Breakfast/Lunch/Dinner](https://mobbin.com/screens/015e13a8-e594-4d5a-8489-a824c29f6359): dentro del día, subbloques con icono (sol, tenedor), varias recetas por comida y una nota libre («Defrost the chicken»). **Robar**: agrupar por comida y permitir una línea de aviso del día (descongelar, sacar tupper).
- [Centr · comidas del día](https://mobbin.com/screens/705eaf3c-a294-402a-abd2-870d1eb06136): tira semanal + tarjetas con foto grande, tipo de comida, minutos y un check verde en la ya hecha. **Robar**: estado «hecho» visible en la tarjeta.
- [HelloFresh · Coming up](https://mobbin.com/screens/20a26e73-5743-4568-84b9-43c9eeb991be): tarjeta con foto y fila de iconos «20 min · 860 Cal · 33 g» (proteína). **Robar**: fila compacta de metadatos con icono, justo lo que da `minutes_total` + `nutrition_per_serving`.
- [Alma · día en línea de tiempo](https://mobbin.com/screens/b599837d-75f6-4374-b5d7-1990a189bfc0): anillos de macros arriba y cada comida como tarjeta colocada en su hora. **Robar** solo los anillos de totales del día (encaja con `days[].totals` frente a `targets`).

Evitar:
- La línea de tiempo por horas de [Alma](https://mobbin.com/screens/b599837d-75f6-4374-b5d7-1990a189bfc0): deja huecos enormes (1 PM… 6 PM vacíos) y obliga a hacer scroll para ver la cena.
- Los badges de macros por comida de [Alma](https://mobbin.com/screens/b599837d-75f6-4374-b5d7-1990a189bfc0) (P/C/F en cada tarjeta): demasiado ruido para mirar rápido «qué como hoy».

## 3. Detalle de receta con foto principal

Mejores referencias:
- [Crouton · Garlic Toast](https://mobbin.com/screens/57fada57-d4f0-4519-a6ba-b7aaedb514f3): foto con título encima, botón grande «Start» (modo cocina), personas, Prep/Cook, ingredientes con cantidades en color y pasos numerados con los ingredientes resaltados dentro del texto. **Robar**: el botón de empezar a cocinar arriba y el resaltado de ingredientes en los pasos (casa con `steps[].uses`).
- [CREME · Banana Pancakes](https://mobbin.com/screens/c732e610-62de-4fda-abb4-3770f551c000): foto a sangre, autor bajo el título, botón «Cook» y fila Level / Cooking 10m / Overall 25m / **Ready 1:17pm**. **Robar**: la hora a la que estará listo, calculada desde ahora con `minutes_total`.
- [Noom · receta](https://mobbin.com/screens/2fbd2af1-a7c7-4ce2-825f-2f2666481376): foto ancha, título serif, una línea «30 minutes • 2,228 calories • 4 servings» y los ingredientes justo debajo. **Robar**: cabecera mínima; los ingredientes se ven sin scroll.
- [Centr · Broccoli Quinoa Salad](https://mobbin.com/screens/945762c3-cfde-44b2-95dc-5836395b5ea5): PREP/COOK y un texto que dice que aguanta 3 días en la nevera y sirve para batch cooking. **Robar**: el sitio del campo `storage`.

Evitar:
- [Yazio · receta](https://mobbin.com/screens/7da1a177-50ed-4b48-ad96-2889b15ee5bf): nube de 15 etiquetas bajo la descripción.
- [Walmart · receta](https://mobbin.com/screens/830d9fc4-52ec-4d74-b3cb-2dcbd068d6ec): la receta convertida en carrito con precios por ración.
- [Lifesum · receta](https://mobbin.com/screens/34fafc9c-a35a-4bb8-86af-02a17fb87a31): botón TRACK fijo tapando el contenido.

## 4. Ingredientes con escalador de raciones

Mejores referencias:
- [Kitchen Stories · Ingredients](https://mobbin.com/screens/1e04386d-385e-4207-af18-7ef9a73cdba8): tabla de 2 columnas (cantidad alineada | ingrediente), «4 Servings – 4 +», utensilios aparte y botón flotante «Start cooking!». **Robar**: la columna de cantidades alineada; se lee de lejos.
- [Centr · Number of Servings](https://mobbin.com/screens/0555a2ce-5562-4509-b1f2-c8cc33adb9ac): la preparación del ingrediente en cursiva gris («cut into small florets») y el aviso «This method is based on 2 servings». **Robar**: separar el qué del cómo; el aviso es honesto si el texto de los pasos no escala.
- [Crouton · Scale ×3.5](https://mobbin.com/screens/8141a43a-8f1a-436b-a663-652e32ca65cd): escalado por factor, raciones o ingrediente; cantidades en azul y temperaturas en naranja dentro de los pasos. **Robar**: el color distinto para cantidades y temperaturas.
- [NYT Cooking · Metric](https://mobbin.com/screens/f26aa911-7364-4bf6-8834-0b5b2490f382): conversión automática a métrico con el aviso «You are seeing an automatically converted version». **Robar**: avisar cuando la cantidad mostrada no es la original.

Evitar:
- [Recime · 13 servings](https://mobbin.com/screens/23767ade-328f-4232-b804-6f6903272987): al escalar salen «2.17 large eggs» y «0.81 cup». Nuestros gramos vienen del CLI, así que no hay que reinventarlos en el móvil (ver «Cambios al contrato»).
- [Lifesum · ingredientes](https://mobbin.com/screens/09abbe08-111a-4a5d-be64-ac871c6e3d24): tipografía monoespaciada que cansa en listas largas.

## 5. Modo cocina paso a paso (texto grande, un paso cada vez)

Mejores referencias:
- [Recime · Playing step-by-step (flujo)](https://mobbin.com/flows/430be35c-f111-45ca-bd89-d450071ffc77?tab=screens): «Step 1 of 4» con barra segmentada arriba, un solo paso en texto grande, temperaturas en color y un botón ancho «Next» abajo (el último dice «Finish») + botón de lista. **Robar**: es el esqueleto más limpio que he visto.
- [Kitchen Stories · paso con temporizador](https://mobbin.com/screens/85a4ace6-390e-40b5-a231-14f134af1752): foto o vídeo del paso, encima del texto los ingredientes del paso («½ lemon») y los utensilios, tiempos «30 min.» en naranja con icono de reloj y barra inferior 01/02/03/bandera. **Robar**: ingredientes del paso encima del texto (`steps[].uses`). Parece que los tiempos del texto lanzan el temporizador.
- [HelloFresh · Step 2 of 6](https://mobbin.com/screens/a8ce2bb8-cecc-423b-aaaf-53e3e00e333a): número grande, varios temporizadores con nombre por paso («Start "Cook Pasta" 09:00», «Start "Cook Pepper" 04:00») y una barra inferior desplegable con los ingredientes. **Robar**: temporizadores con nombre. En la barra superior hay un icono de micrófono (parece control por voz).
- [Tasty · 1 of 8](https://mobbin.com/screens/bf0b3021-7cef-4bd6-bcaa-6047e05aace7): vídeo del paso con la cantidad sobreimpresa («OLIVE OIL 2 Tbsp.») y una frase corta debajo. **Robar**: la cantidad del ingrediente en grande sobre la imagen del paso.

Apoyo:
- [NYT Cooking · Preparation](https://mobbin.com/screens/7ac6224d-cbaa-4fa9-a39d-51dba1db3a00): pasos en lista, el actual en negrita y el resto en peso normal. Alternativa si no se quiere paginar.
- [Crouton · All Ingredients / Current Step](https://mobbin.com/screens/fd9fd83a-638a-4031-a3a9-d1a6c1643bfa): dentro del modo cocina, un selector para ver solo los ingredientes del paso actual.
- [Blue Apron · STEP 1 OF 5](https://mobbin.com/screens/efd46517-8af3-4395-a301-7dfa97375ec2): cada paso con un título corto en serif («Prepare & roast the carrots»).

Evitar:
- [Tasty · paso 6 of 8](https://mobbin.com/screens/529363fb-4625-4057-99be-47fe724cdc4c): anuncio dentro del paso.
- [MasterClass · Instructions](https://mobbin.com/screens/77440d65-aed3-4427-84fd-1b869e0decac): bloques densos de serif pequeña, ilegibles a un metro.
- [Cherrypick · paso tachado](https://mobbin.com/screens/45d440e2-636a-4855-8b34-ea35a1fcfffa): al marcar el paso se tacha el párrafo entero y deja de leerse.

## 6. Temporizador de cocina

Mejores referencias:
- [CREME · temporizador](https://mobbin.com/screens/2fbd258f-ef89-4c4d-98d4-f1aa04db4f55): hoja sobre el paso con la miniatura y «Place in the oven / to dry», un anillo grande 9:58, **la hora de fin (11:00 AM)**, «Finish timer» y «Repeat». **Robar**: la hora de fin y el nombre de la tarea.
- [Crouton · temporizador flotante](https://mobbin.com/screens/d4f7df3b-0b48-4401-b10a-81fa1514dcff): panel flotante arriba con «Step 1: …», cuenta atrás, +1/+5 y cancelar (tapa las primeras líneas del paso); flecha grande «siguiente» abajo a la derecha. **Robar**: temporizador compacto que se queda en pantalla mientras sigues con el paso.
- [HelloFresh · Recipe timers](https://mobbin.com/screens/10a2bd84-7d81-4ad4-97f2-88f6e534958c): menú con todos los temporizadores de la receta y su duración. **Robar**: una lista de temporizadores accesible desde cualquier paso.
- [Kitchen Stories · Stop timer?](https://mobbin.com/screens/a6fa7a3c-d30c-4e1c-80d5-26eb28b6c795): pide confirmación antes de parar un temporizador. **Robar**: un toque accidental con la mano mojada no debe borrar una cuenta atrás.

Evitar:
- [Crouton · Create Timer](https://mobbin.com/screens/b2e73c0c-dc34-40b2-bae5-0ebb07c7d302): teclado numérico con muchos botones pequeños de colores para crear un temporizador a mano. Si `timer_s` ya viene en el paso, sobra.
- [TIDE · foco](https://mobbin.com/screens/5d524f74-de16-47e9-b9c0-8daa440e3621): cifras finas sobre un vídeo de fondo; poco contraste para leer de lejos.

## 7. Lista de la compra agrupada por pasillo, con check

Mejores referencias:
- [Recime · Grocery List](https://mobbin.com/screens/c7692449-3f88-4ae5-9ca6-7d33d7bdf0bc): «27 items», orden «Aisle», secciones FRESH PRODUCE / MEAT & SEAFOOD, icono + nombre + cantidad en gris y checkbox a la derecha. **Robar**: la estructura completa.
- [Centr · Shopping list](https://mobbin.com/screens/6bd1b652-3d8c-44e1-b376-23b7205ba7d7): fila de miniaturas de las recetas que alimentan la lista, secciones plegables y cantidad en negrita a la derecha. **Robar**: ver de qué recetas sale la lista.
- [Amazon Alexa · Shopping](https://mobbin.com/screens/33112b25-7376-48e4-ba8b-956e27fc6207): contador por sección («PRODUCE (1)», «BAKING & COOKING (5)») y «Group by: Store». **Robar**: el contador por sección y agrupar por tienda (encaja con `shopping[].chain`).
- [Woolworths · por ubicación](https://mobbin.com/screens/a54cf97c-c685-47a9-9b5a-9403c8cce5d7): agrupa por sitio real del súper (Freezer Section, Dairy, Aisle 19). **Robar**: el orden de la lista sigue el recorrido por la tienda.

Evitar:
- [Amazon Shopping · lista](https://mobbin.com/screens/9f00ab11-d18a-4b07-9fa8-bf29f69954c2): «Added a few seconds ago» en cada fila, ruido sin valor.
- [Careem · Grocery List](https://mobbin.com/screens/8c2ca09f-06c6-4b1e-827d-feb3ffc46981): lista plana con un lápiz de editar en cada fila.

## 8. Biblioteca de recetas / guardadas

Mejores referencias:
- [NYT Cooking · All Saved](https://mobbin.com/screens/b955740b-559a-4cca-b9a9-4efe21b9f6d2): buscador, chips de filtro, «8 recipes» y rejilla de 2 columnas con foto, título, autor y minutos. **Robar**: rejilla con autor visible (fuente).
- [Crouton · All Recipes](https://mobbin.com/screens/fa16592b-62a3-489b-8742-b49f34226ad6): título sobre la foto y chips de personas/minutos; buscador «Recipes, Ingredients and More». **Robar**: buscar también por ingrediente.
- [HelloFresh · Past Recipes / Favorites](https://mobbin.com/screens/083e0edd-5635-4c0b-bdd6-a896cddd6cab): pestañas entre lo ya cocinado y lo favorito. **Robar**: historial de lo cocinado como biblioteca natural.
- [Instacart · Your recipes](https://mobbin.com/screens/6b4dfe98-7a50-41b7-b2cd-119a19215de2): logo de la fuente (NYT) en la esquina de la miniatura. **Robar**: la procedencia se ve sin abrir la receta.

Evitar:
- [Blinkit · Bookmarked](https://mobbin.com/screens/79aa1c32-5a42-4562-b60e-93f78f1f50e6): chips de cocina tapando la foto.
- [Walmart · Saved recipes](https://mobbin.com/screens/35789e7d-83cf-4995-9fff-78f5b78b4557): precio por ración en cada tarjeta.

## 9. Estados vacíos

Mejores referencias:
- [HelloFresh · Your first delivery is coming!](https://mobbin.com/screens/64030db8-cdaf-4c06-bb4d-ba86f41df851): explica que las recetas aparecerán en unos días y ofrece un botón para ver lo que viene. **Robar**: es el caso «aún no ha llegado la semana del PC».
- [Wabi · No meals planned for this week](https://mobbin.com/screens/5b05240d-61b8-41e7-9896-a554a4c25977): una frase sobria dentro de la tarjeta de la semana. **Robar**: el hueco vacío conserva la estructura de la pantalla.
- [MacroFactor · No recipes yet](https://mobbin.com/screens/54b7f90a-8e48-4ee8-acdb-973e77fbaf09): texto mínimo en tarjeta gris, sin ilustración. **Robar**: tono neutro que no distrae.
- [Garmin Connect · Create a meal](https://mobbin.com/screens/28f1eabe-315b-4ea6-b6a2-f1c1a1da9195): icono + título + una línea + botón. **Robar**: estructura mínima completa para un vacío con una acción.

Evitar:
- [Recime · semana vacía](https://mobbin.com/screens/68544caf-24cb-4429-bd50-9d2a87a70f8b) y [Crouton · semana vacía](https://mobbin.com/screens/ca1e3eb1-7f04-4954-ad8a-73e709972ec0): siete filas «No recipes yet» que no dicen nada.
- Ilustraciones grandes genéricas: [Yazio](https://mobbin.com/screens/8a97aa6a-2f03-4ece-8152-1656d093d1f8), [Walmart](https://mobbin.com/screens/288be242-ce52-46a9-a226-27df538956d8), [Blinkit](https://mobbin.com/screens/91b3493b-015d-4427-8615-16138c937372), [Cherrypick](https://mobbin.com/screens/2c197883-1486-4efc-8c59-b528f939d5f7).

## 10. Atribución de la fuente

Mejores referencias:
- [NYT Cooking · Shrimp Tacos](https://mobbin.com/screens/bcbe558c-91a8-430c-a980-578b45c2aa9a): crédito de la foto bajo la imagen («Kelly Marshall for The New York Times») y «By Yewande Komolafe» subrayado. **Robar**: dos créditos separados, receta y foto (encaja con `source` e `image.credit`).
- [Julienne · Pistachio Matcha Banana Bread](https://mobbin.com/screens/9ead86ce-70f2-453e-a564-d77f70a3b660): «by @_foodbyk · See Original Link» bajo el título. **Robar**: una sola línea con autor y enlace.
- [Amazon Alexa · Chocolate Overnight Oats](https://mobbin.com/screens/0a11c07c-c448-4d1c-b05a-9ce35fe28fd4): nombre del blog y «View on simpleindianmeals.com ↗». **Robar**: mostrar el dominio, no solo «fuente».
- [Instacart · Taverna Salad](https://mobbin.com/screens/0532323f-1c75-4311-be94-ef6890f7686f): crédito de foto y estilista sobre la imagen + «By New York Times Cooking · autor». **Robar**: el crédito de la foto vive pegado a la foto.

Para recetas cuyo texto genera una IA (sin fuente externa): [Blinkit](https://mobbin.com/screens/1cd5e2f7-dd8b-428c-ae2d-586b1f9cda50) añade al final «This AI-generated recipe may contain inaccuracies», y el [flujo de Postmates](https://mobbin.com/flows/2c31c5fb-0d9e-44a1-95b9-0ce23c80062d?tab=screens) pone un aviso parecido y otro de seguridad alimentaria. Ojo: esos avisos etiquetan el texto de la receta, no la imagen; ninguna pantalla vista etiqueta una imagen generada, así que `image.kind: generated` no tiene referencia clara.

Evitar:
- [Kitchen Stories · Chicken Marbella](https://mobbin.com/screens/292eee66-f54b-48f6-b1ea-af03a086f786): la fuente original está enterrada en un párrafo dentro de la ficha del colaborador.
- [Canopi · bon appétit](https://mobbin.com/screens/946d5427-c946-41ce-8f30-e24a3c4ad968): la web original dentro de un navegador in-app, sin ficha propia.

## 11. Patrones de foco de apps que no son de recetas

- [Apple Fitness · en curso](https://mobbin.com/screens/98936404-4997-4707-b71a-1d5e186e976a): fondo negro, cifras enormes, panel inferior con cronómetro y botones circulares grandes. **Robar**: tamaño de controles para manos mojadas.
- [Apple Fitness · Lock Controls](https://mobbin.com/screens/7009a2a2-4da9-4fa5-b976-3dc7d1c436da): bloquear los controles y desbloquear deslizando. **Robar**: evitar toques accidentales con la mano o el codo.
- [Apple Fitness · End Workout](https://mobbin.com/screens/3f826ed9-77a8-43c5-9ce9-b9aad18f90e6): la acción destructiva («End») separada y en rojo.
- [Duolingo · lección](https://mobbin.com/screens/61cbdb80-29c5-4f75-83d4-2d086ea19cac): X arriba a la izquierda, barra de progreso gruesa y un único botón ancho abajo. **Robar**: salida clara y avance con el pulgar.
- [Things 3 · Today](https://mobbin.com/screens/e90634cd-7e0b-4852-9fc6-f57a017276b6): resumen gris arriba, banner «You have 1 new to-do · OK» y secciones «Today» / «This Evening». **Robar**: el banner como aviso de «semana nueva recibida» y las secciones de mediodía/noche.
- [Structured · Timeline](https://mobbin.com/screens/574482d9-3640-4553-805e-944f11f27428): tira semanal con puntitos de color por día (qué hay cada día) y bloques con duración. **Robar**: los puntitos de la tira semanal.

---

## Flujos revisados

- **Modo cocina**: [Recime · Playing step-by-step](https://mobbin.com/flows/430be35c-f111-45ca-bd89-d450071ffc77?tab=screens) (lista → paso 1 de 4 → paso 4 «Finish»); [NYT Cooking · Cooking a recipe](https://mobbin.com/flows/7c8997bf-48c6-4c24-bd45-c24cee09a9ae?tab=screens) (detalle → hoja de ingredientes con checks, marcados en gris → preparación con el paso actual en negrita); [CREME · Cooking steps](https://mobbin.com/flows/b0b5ee7e-d2c2-41c7-a98f-381ea415aa1d?tab=screens) (en las vistas previas: detalle con «Ready 3:03pm» → pasos en tarjetas oscuras con el actual iluminado → pantalla final con «Next steps» y «More from» el autor).
- **Planificar la semana**: [Crouton · Generating a plan for a week](https://mobbin.com/flows/34a8aaab-e859-40df-8ca1-ad8b16f6a5b3?tab=screens) (menú «…» con Add to Groceries / Generate Plan for Week / Clear Current Week / Show Weather → semana llena); [Crouton · Meal Plan](https://mobbin.com/flows/c4b2d3bb-c67c-473e-9307-1e3bbdb7f917?tab=screens); [BitePal · Meal plan](https://mobbin.com/flows/cc32eb02-2db1-4fa5-8fc7-1e4738532a78?tab=screens) (widget en el inicio con la lista del día y un aviso «Plan doesn't match your eating preferences» → plan semanal).
- **Check-off de la compra**: [Recime · Marking item as checked](https://mobbin.com/flows/4d2720b1-0b4c-4d60-89cd-6c6d5662573b?tab=screens) (pantalla 2 del flujo: lo marcado baja a «CHECKED ITEMS», tachado, con «Clear all»); [Amazon Shopping · Checking off an ingredient](https://mobbin.com/flows/438e39d0-3fe6-44b5-adab-a6a8f6d87428?tab=screens) (cada ítem dice «Recipe needs: 16 oz…» y de qué receta viene; lo marcado baja a «COMPLETED (3)» plegable); [Yazio · Checking off items](https://mobbin.com/flows/7a5d8400-ef66-4de0-9f99-8d1daec0b1ef?tab=screens) (tachado in situ + «Delete Completed»); [Instacart · Marking a product as bought](https://mobbin.com/flows/db0784f4-d922-4194-bcbe-2619803e4855?tab=screens) (selector Planning | Shopping).
- **Importar una receta**: [Crouton · Importing a recipe (link)](https://mobbin.com/flows/24463139-4848-404d-a628-355680cdacae?tab=screens) (menú «+» con From Link / From Camera / From Text / From PDF; en otra vista previa, un aviso abajo «Website Available — On your clipboard · Import»; navegador con «Save Recipe»); [Recime · Importing a recipe (browser)](https://mobbin.com/flows/19d68d56-c76b-436a-847b-ee48b1568cbf?tab=screens) (en las vistas previas: web → «Import to ReciMe» → hoja de revisión con «Save» y «Report import mistake» → cookbook con 1 receta); [MacroFactor · Adding a recipe (link)](https://mobbin.com/flows/10a97380-a3ba-43ad-9dd3-1196f036f801?tab=screens) (elegir scratch/link/IA → pegar link → desglose de nutrientes). Para esta app «importar» equivale a recibir el paquete de la semana; lo útil es el aviso de Crouton y la hoja de revisión de Recime, no el navegador in-app ([Kitchen Stories](https://mobbin.com/flows/0973cc0b-6a15-4dba-9440-bcbc921cbe48?tab=screens) llega a mostrar un captcha de la web dentro de la app: evitar).
- **Valorar el plato**: [Recime · Rating a recipe](https://mobbin.com/flows/735cd22b-b41a-4f97-82b4-9d6512324f04?tab=screens) («Mark as Cooked ✓» + 5 estrellas arriba del detalle → hoja «Rate & review» con nota opcional → vuelve con estrellas y nota visibles); [NYT Cooking · Rating a recipe](https://mobbin.com/flows/5b9073fd-fe10-43ca-8987-b6c760928b09?tab=screens) (fila «Mark as Cooked · Rate ☆☆☆☆☆» y las estrellas se rellenan ahí mismo, con X para borrar; ver [pantalla](https://mobbin.com/screens/dab36560-7c32-4d44-842c-993760d7aad1)); al final de los pasos, [BitePal](https://mobbin.com/screens/0fae7298-0f69-46db-8f9d-539aea047a38) pregunta «Rate this meal» con pulgar arriba/abajo. Evitar el flujo social de [Cherrypick · Reviewing a recipe](https://mobbin.com/flows/0a5cc4aa-a887-4843-ad2c-5163e813126c?tab=screens) (reseñas públicas, fotos): sobra para un solo usuario.

---

## Cambios al contrato (propuestas, no decisiones)

Lo que las referencias piden y `week.json` v0 no tiene o deja abierto:

1. **Escalador de raciones contra «todo número sale del CLI».** La mayoría de las referencias vistas escalan en el móvil (Noom y Hers no muestran escalador), y salen cosas como «2.17 large eggs» ([Recime](https://mobbin.com/screens/23767ade-328f-4232-b804-6f6903272987)) o el aviso «This method is based on 2 servings» ([Centr](https://mobbin.com/screens/0555a2ce-5562-4509-b1f2-c8cc33adb9ac)). Opciones para la sesión principal: no escalar en v0, o que el CLI exporte las cantidades para `servings_planned` ya calculadas.
2. **Pasillo / categoría en `shopping`.** Las listas buenas agrupan por sección del súper ([Recime](https://mobbin.com/screens/c7692449-3f88-4ae5-9ca6-7d33d7bdf0bc), [Woolworths](https://mobbin.com/screens/a54cf97c-c685-47a9-9b5a-9403c8cce5d7)). El contrato solo tiene `chain`. Posible campo `section` (p. ej. «Fruta y verdura», «Carne»), y opcionalmente las recetas que usan cada línea ([Amazon Shopping](https://mobbin.com/flows/438e39d0-3fe6-44b5-adab-a6a8f6d87428?tab=screens)).
3. **Varios temporizadores por paso.** Hay un `timer_s` por paso y [HelloFresh](https://mobbin.com/screens/a8ce2bb8-cecc-423b-aaaf-53e3e00e333a) usa varios con nombre en el mismo paso. Posible `timers: [{label, s}]`.
4. **Título corto por paso**, como el de [Blue Apron](https://mobbin.com/screens/efd46517-8af3-4395-a301-7dfa97375ec2) («Prepare & roast the carrots»). Ayuda a la barra de progreso y al temporizador («Paso 3: Hornear»).
5. **Nota del día** («descongelar el pollo», «sacar el tupper»), como en [Crouton](https://mobbin.com/screens/015e13a8-e594-4d5a-8489-a824c29f6359). Posible `days[].notes`.
6. **Escritura de vuelta**: tachar la compra, «cocinado» y la valoración (Recime, NYT, BitePal) necesitan guardar estado. v0 lo deja abierto; como mínimo haría falta estado local en el móvil, y que vuelva al PC solo si la sesión principal lo decide.
7. **Recetas generadas**: [Blinkit](https://mobbin.com/screens/1cd5e2f7-dd8b-428c-ae2d-586b1f9cda50) y [Postmates](https://mobbin.com/flows/2c31c5fb-0d9e-44a1-95b9-0ce23c80062d?tab=screens) avisan cuando el *texto* de la receta lo ha generado una IA. El contrato solo marca la imagen (`image.kind`); si las recetas las redacta Claude, podría hacer falta un indicador a nivel de receta (p. ej. `source.kind: generated`). Para imágenes generadas no hay referencia clara.

Campos sin referencia clara en Mobbin: `eat_out`, `people`, `cook_today` (aparte de la etiqueta «Leftovers» de Cherrypick) y `base`.

---

## Las 10 referencias que más merece la pena copiar (por orden)

1. [Recime · Playing step-by-step (flujo)](https://mobbin.com/flows/430be35c-f111-45ca-bd89-d450071ffc77?tab=screens): el modo cocina más limpio, un paso, texto grande, «Next» en la zona del pulgar.
2. [Kitchen Stories · paso con ingredientes y temporizador](https://mobbin.com/screens/85a4ace6-390e-40b5-a231-14f134af1752): ingredientes del paso encima del texto y tiempos resaltados.
3. [Recime · Grocery List por pasillo](https://mobbin.com/screens/c7692449-3f88-4ae5-9ca6-7d33d7bdf0bc): la lista de la compra completa, agrupada y con check.
4. [Crouton · Meal Plan](https://mobbin.com/screens/8152dc30-0ed1-43b2-bad3-e2d5783dc246): la semana como 7 tarjetas legibles con hoy marcado.
5. [Crouton · día con Breakfast/Lunch/Dinner y nota](https://mobbin.com/screens/015e13a8-e594-4d5a-8489-a824c29f6359): la vista de un día agrupada por comida.
6. [CREME · temporizador con hora de fin](https://mobbin.com/screens/2fbd258f-ef89-4c4d-98d4-f1aa04db4f55): anillo grande + a qué hora suena + nombre de la tarea.
7. [HelloFresh · temporizadores con nombre](https://mobbin.com/screens/a8ce2bb8-cecc-423b-aaaf-53e3e00e333a): varios temporizadores por paso, cada uno con su etiqueta.
8. [NYT Cooking · créditos de receta y foto](https://mobbin.com/screens/bcbe558c-91a8-430c-a980-578b45c2aa9a): autor y fotógrafo separados, más «Mark as Cooked / Rate».
9. [Crouton · Garlic Toast](https://mobbin.com/screens/57fada57-d4f0-4519-a6ba-b7aaedb514f3): detalle con «Start» arriba e ingredientes resaltados dentro de los pasos.
10. [Apple Fitness · Lock Controls](https://mobbin.com/screens/7009a2a2-4da9-4fa5-b976-3dc7d1c436da): controles grandes y bloqueables para usar con las manos sucias.

---

## Flujos clave que necesita la app (con sus referencias)

Paso → referencia → qué hace esa referencia. Sin decisiones de diseño.

### A. Abrir la app el lunes → ver hoy
1. Llega una semana nueva → [Things 3 · banner «You have 1 new to-do · OK»](https://mobbin.com/screens/e90634cd-7e0b-4852-9fc6-f57a017276b6): avisa de lo nuevo dentro de la vista de hoy y se descarta con OK. [Crouton · aviso «On your clipboard · Import»](https://mobbin.com/flows/24463139-4848-404d-a628-355680cdacae?tab=screens): propone importar algo detectado sin abrir menús.
2. Aún no ha llegado → [HelloFresh · Your first delivery is coming!](https://mobbin.com/screens/64030db8-cdaf-4c06-bb4d-ba86f41df851): explica cuándo aparecerá y ofrece ver lo próximo.
3. Ver hoy → [BitePal · tira semanal + comidas del día](https://mobbin.com/screens/6fe19c81-cca8-4b7a-a83c-924360c77685): abre en el día actual con sus comidas y kcal/min. [Crouton · día por comidas con nota](https://mobbin.com/screens/015e13a8-e594-4d5a-8489-a824c29f6359): agrupa por comida y muestra el aviso del día.
4. Saber si toca cocinar o tirar de tupper → [Cherrypick · Leftovers](https://mobbin.com/screens/bf3b0936-aafc-49d2-ab1a-327c4f73b697): marca el plato repetido con una etiqueta. (No hay referencia clara para `eat_out`.)

### B. Cocinar un plato de principio a fin con las manos sucias
1. Desde la receta, empezar → [Crouton · botón Start](https://mobbin.com/screens/57fada57-d4f0-4519-a6ba-b7aaedb514f3) y [CREME · «Cook» + Ready 1:17pm](https://mobbin.com/screens/c732e610-62de-4fda-abb4-3770f551c000): un botón de empezar arriba y la hora a la que estará listo.
2. Preparar ingredientes → [NYT Cooking · checklist de ingredientes](https://mobbin.com/screens/4cea7541-c8ea-41a1-a34f-e71e9754d6c0): los marcados pasan a gris.
3. Paso a paso → [Recime · Playing step-by-step](https://mobbin.com/flows/430be35c-f111-45ca-bd89-d450071ffc77?tab=screens): un paso por pantalla y «Next» abajo. [Kitchen Stories · ingredientes del paso](https://mobbin.com/screens/85a4ace6-390e-40b5-a231-14f134af1752) y [Crouton · All Ingredients / Current Step](https://mobbin.com/screens/fd9fd83a-638a-4031-a3a9-d1a6c1643bfa): solo lo que usa este paso.
4. Temporizadores → [HelloFresh · Start "Cook Pasta"](https://mobbin.com/screens/a8ce2bb8-cecc-423b-aaaf-53e3e00e333a), [Crouton · temporizador flotante](https://mobbin.com/screens/d4f7df3b-0b48-4401-b10a-81fa1514dcff), [CREME · hora de fin](https://mobbin.com/screens/2fbd258f-ef89-4c4d-98d4-f1aa04db4f55), [Kitchen Stories · Stop timer?](https://mobbin.com/screens/a6fa7a3c-d30c-4e1c-80d5-26eb28b6c795).
5. Proteger de toques accidentales → [Apple Fitness · Lock Controls](https://mobbin.com/screens/7009a2a2-4da9-4fa5-b976-3dc7d1c436da), [Duolingo · X + un botón](https://mobbin.com/screens/61cbdb80-29c5-4f75-83d4-2d086ea19cac).
6. Terminar y valorar → [BitePal · Rate this meal 👍/👎](https://mobbin.com/screens/0fae7298-0f69-46db-8f9d-539aea047a38), [NYT Cooking · Rating a recipe](https://mobbin.com/flows/5b9073fd-fe10-43ca-8987-b6c760928b09?tab=screens), [Recime · Rating a recipe](https://mobbin.com/flows/735cd22b-b41a-4f97-82b4-9d6512324f04?tab=screens).

### C. Hacer la compra
1. Ver de dónde sale la lista → [Centr · recetas arriba de la lista](https://mobbin.com/screens/6bd1b652-3d8c-44e1-b376-23b7205ba7d7).
2. Recorrer por pasillo o tienda → [Recime · Aisle](https://mobbin.com/screens/c7692449-3f88-4ae5-9ca6-7d33d7bdf0bc), [Amazon Alexa · Group by Store con contadores](https://mobbin.com/screens/33112b25-7376-48e4-ba8b-956e27fc6207).
3. Marcar → [Recime · Marking item as checked](https://mobbin.com/flows/4d2720b1-0b4c-4d60-89cd-6c6d5662573b?tab=screens) (lo marcado baja a «CHECKED ITEMS»), [Amazon Shopping · Checking off an ingredient](https://mobbin.com/flows/438e39d0-3fe6-44b5-adab-a6a8f6d87428?tab=screens) (cada ítem dice para qué receta es), [Instacart · Planning | Shopping](https://mobbin.com/flows/db0784f4-d922-4194-bcbe-2619803e4855?tab=screens) (modo tienda).

### D. Revisar la semana
1. Vista de conjunto → [Crouton · Meal Plan](https://mobbin.com/screens/8152dc30-0ed1-43b2-bad3-e2d5783dc246), [Wabi · semana editorial](https://mobbin.com/screens/a6147a60-54d3-46a6-9e80-4a6949846227), [Structured · puntitos por día](https://mobbin.com/screens/574482d9-3640-4553-805e-944f11f27428).
2. Totales frente a objetivo → [MacroFactor · Weekly Nutrition](https://mobbin.com/screens/bd53bd86-3623-4f5a-9273-24cc95e861b6) (rejilla kcal/P/F/C × 7 días con «430 of 2041»), [Alma · 7-day average](https://mobbin.com/screens/20269b12-2453-4595-b52c-17332e3d26b9), [BitePal · Statistics This week](https://mobbin.com/screens/16f3cb2a-9684-4f1c-a8c9-423b28f01db8) (barras por día y una frase de diagnóstico).
3. Lo ya cocinado → [HelloFresh · Past Recipes](https://mobbin.com/screens/083e0edd-5635-4c0b-bdd6-a896cddd6cab), [NYT Cooking · Recipe Box con «Cooked Recipes»](https://mobbin.com/screens/96a23f66-f783-4154-8b61-a2b1f79c186a).

### E. Consultar una receta fuera de la semana
1. Biblioteca → [NYT Cooking · All Saved](https://mobbin.com/screens/b955740b-559a-4cca-b9a9-4efe21b9f6d2), [Crouton · All Recipes](https://mobbin.com/screens/fa16592b-62a3-489b-8742-b49f34226ad6).
2. Fuente → [Julienne · See Original Link](https://mobbin.com/screens/9ead86ce-70f2-453e-a564-d77f70a3b660), [Amazon Alexa · View on dominio ↗](https://mobbin.com/screens/0a11c07c-c448-4d1c-b05a-9ce35fe28fd4).
