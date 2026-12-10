/** A synthetic week for tests, prototypes and local development. No real person's data. */
import type { WeekInput } from "../week.ts";

type MethodInput = WeekInput["recipes"][string]["methods"][number];

const chickenIngredients: MethodInput["ingredients"] = [
	{
		id: "pollo",
		food: "Pechuga de pollo",
		food_id: "pechuga-de-pollo",
		amount: { value: 600, unit: "g" },
		prep: "En filetes de 1,5 cm, secos con papel",
		group: "El pollo",
	},
	{
		id: "arroz",
		food: "Arroz blanco",
		food_id: "arroz-blanco",
		amount: { value: 280, unit: "g" },
		prep: "Lavado hasta que el agua salga casi clara",
		group: "El arroz",
	},
	{
		id: "calabacin",
		food: "Calabacín",
		food_id: "calabacin",
		amount: { value: 480, unit: "g" },
		prep: "En medias lunas de 1 cm",
		group: "Las verduras",
	},
	{
		id: "aceite",
		food: "Aceite de oliva",
		food_id: "aceite-de-oliva",
		amount: { value: 40, unit: "ml" },
	},
	{
		id: "limon",
		food: "Limón",
		food_id: "limon",
		amount: { value: 1, unit: "unit" },
		prep: "Ralladura y zumo",
	},
	{
		id: "tomillo",
		food: "Tomillo seco",
		food_id: "tomillo-seco",
		amount: null,
		household: { value: 1, unit: "cdta" },
	},
	{ id: "sal", food: "Sal", food_id: "sal", amount: null },
];

const riceSteps: MethodInput["steps"] = [
	{
		id: "hervir-arroz",
		utensil: "pot",
		utensil_name: "Cazo de 2 l",
		title: "Hervir el arroz",
		section: "El arroz",
		text: "Pon el arroz en el cazo con el doble de su volumen de agua y una pizca de sal, y llévalo a hervor.",
		uses: [{ ingredient: "arroz" }, { ingredient: "sal" }],
		heat: "high",
		timers: [{ id: "hervor", label: "Hervor", seconds: 240, max_seconds: 360 }],
		cue: "Burbujas en toda la superficie, no solo en los bordes.",
	},
	{
		id: "cocer-arroz",
		utensil: "pot",
		utensil_name: "Cazo de 2 l",
		title: "Cocer tapado",
		section: "El arroz",
		text: "Tapa, baja el fuego al mínimo y cuece sin destapar.",
		heat: "low",
		timers: [{ id: "arroz", label: "Arroz", seconds: 720 }],
		cue: "Al inclinar el cazo no queda agua en el fondo.",
		tip: "Si huele a tostado, apaga ya.",
	},
];

type MealInput = WeekInput["days"][number]["meals"][number];
type DishInput = MealInput["dishes"][number];

/** A dish taken from a batch cooked on an earlier day. */
const fromBatch = (recipe: string, cooked_on: string): DishInput => ({
	recipe,
	servings: 1,
	cook_today: false,
	cooked_on,
});
const madeToday = (recipe: string): DishInput => ({ recipe, servings: 1, cook_today: true });

function meal(date: string, name: string, dish: DishInput, tupper = false): MealInput {
	return {
		id: `${date}-${name.toLowerCase()}`,
		meal: name,
		tupper,
		eat_out: false,
		people: 1,
		dishes: [dish],
	};
}
const breakfast = (date: string) => meal(date, "Desayuno", madeToday("yogur-con-fruta"));

/** Monday to Sunday. Office days (Monday, Wednesday, Thursday) take lunch as a tupper. */
export const sampleWeek: WeekInput = {
	schema: 1,
	week_id: "2026-01-05",
	generated_at: "2026-01-03T18:00:00Z",
	targets: { kcal: 2400, protein_g: 150 },
	days: [
		{
			date: "2026-01-05",
			office: true,
			totals: { kcal: 2380, protein_g: 152 },
			meals: [
				breakfast("2026-01-05"),
				meal("2026-01-05", "Comida", fromBatch("pollo-al-limon", "2026-01-04"), true),
				meal("2026-01-05", "Cena", madeToday("tortilla-de-calabacin")),
			],
		},
		{
			date: "2026-01-06",
			office: false,
			totals: { kcal: 2410, protein_g: 149 },
			meals: [
				breakfast("2026-01-06"),
				meal("2026-01-06", "Comida", fromBatch("pollo-al-limon", "2026-01-04")),
				meal("2026-01-06", "Cena", madeToday("salmon-con-patatas")),
			],
		},
		{
			date: "2026-01-07",
			office: true,
			totals: { kcal: 2395, protein_g: 151 },
			notes: ["Esta noche cocinas las lentejas para cuatro comidas."],
			meals: [
				breakfast("2026-01-07"),
				meal("2026-01-07", "Comida", fromBatch("pollo-al-limon", "2026-01-04"), true),
				meal("2026-01-07", "Cena", madeToday("lentejas-con-verduras")),
			],
		},
		{
			date: "2026-01-08",
			office: true,
			totals: { kcal: 2420, protein_g: 148 },
			meals: [
				breakfast("2026-01-08"),
				meal("2026-01-08", "Comida", fromBatch("lentejas-con-verduras", "2026-01-07"), true),
				meal("2026-01-08", "Cena", fromBatch("salmon-con-patatas", "2026-01-06")),
			],
		},
		{
			date: "2026-01-09",
			office: false,
			totals: { kcal: 2360, protein_g: 150 },
			meals: [
				breakfast("2026-01-09"),
				meal("2026-01-09", "Comida", fromBatch("lentejas-con-verduras", "2026-01-07")),
				meal("2026-01-09", "Cena", madeToday("ensalada-de-garbanzos")),
			],
		},
		{
			date: "2026-01-10",
			office: false,
			totals: { kcal: 2450, protein_g: 140 },
			meals: [
				breakfast("2026-01-10"),
				{
					id: "2026-01-10-comida",
					meal: "Comida",
					tupper: false,
					eat_out: true,
					people: 2,
					dishes: [],
					note: "Fuera: pide pescado a la plancha con ensalada.",
				},
				meal("2026-01-10", "Cena", fromBatch("lentejas-con-verduras", "2026-01-07")),
			],
		},
		{
			date: "2026-01-11",
			office: false,
			totals: { kcal: 2390, protein_g: 153 },
			notes: ["Hoy toca cocinar la tanda de la semana que viene."],
			meals: [
				breakfast("2026-01-11"),
				meal("2026-01-11", "Comida", madeToday("tortilla-de-calabacin")),
				meal("2026-01-11", "Cena", madeToday("ensalada-de-garbanzos")),
			],
		},
	],
	recipes: {
		"yogur-con-fruta": {
			title: "Yogur con fruta y nueces",
			yields: 1,
			image: null,
			storage: null,
			methods: [
				{
					id: "montar",
					label: "Sin cocinar",
					appliance: "none",
					minutes_active: 3,
					minutes_total: 3,
					ingredients: [
						{
							id: "yogur",
							food: "Yogur natural",
							food_id: "yogur-natural",
							amount: { value: 250, unit: "g" },
						},
						{
							id: "platano",
							food: "Plátano",
							food_id: "platano",
							amount: { value: 1, unit: "unit" },
							prep: "En rodajas",
						},
						{ id: "nueces", food: "Nueces", food_id: "nueces", amount: { value: 20, unit: "g" } },
					],
					nutrition_per_serving: { kcal: 390, protein_g: 16 },
					steps: [
						{
							id: "montar",
							utensil: "bowl",
							text: "Sirve el yogur en un bol y reparte por encima el plátano y las nueces.",
							uses: [{ ingredient: "yogur" }, { ingredient: "platano" }, { ingredient: "nueces" }],
						},
					],
				},
			],
		},
		"pollo-al-limon": {
			title: "Pollo al limón con arroz y calabacín",
			base: ["pollo", "arroz"],
			yields: 4,
			why: "Secar el pollo y no moverlo hasta que se despega da costra dorada sin secar el interior.",
			adapted: "Menos aceite que la receta original y el arroz pesado en crudo por ración.",
			references: [
				{
					name: "Cocina de ejemplo",
					title: "Pollo al limón",
					author: "Autora Inventada",
					url: "https://example.com/pollo-al-limon",
					took: "El limón al final y fuera del fuego.",
				},
			],
			image: null,
			storage: {
				keep: "fridge-or-freeze",
				apart: [],
				reheat: "Microondas, tapado, removiendo a mitad, hasta que humee por todo.",
				finish: "Un chorro de limón al comer.",
				fridge_days: null,
			},
			methods: [
				{
					id: "sarten",
					label: "Sartén",
					appliance: "stovetop",
					minutes_active: 30,
					minutes_total: 45,
					equipment: ["Sartén de 28 cm", "Cazo de 2 l con tapa", "4 tuppers"],
					ingredients: chickenIngredients,
					nutrition_per_serving: { kcal: 610, protein_g: 46, carbs_g: 62, fat_g: 17 },
					steps: [
						...riceSteps,
						{
							id: "dorar-pollo",
							utensil: "pan",
							title: "Dorar el pollo",
							section: "El pollo",
							text: "Sala los filetes, espolvorea el tomillo y ponlos separados en la sartén con la mitad del aceite. No los muevas.",
							uses: [
								{ ingredient: "pollo" },
								{ ingredient: "aceite", fraction: 0.5 },
								{ ingredient: "tomillo" },
								{ ingredient: "sal" },
							],
							heat: "medium-high",
							timers: [{ id: "pollo", label: "Pollo", seconds: 240, max_seconds: 300 }],
							cue: "La base se despega sola al empujar con la espátula.",
							tip: "Si no caben sin tocarse, hazlo en dos tandas.",
						},
						{
							id: "saltear-calabacin",
							utensil: "pan",
							title: "Saltear el calabacín",
							section: "Las verduras",
							text: "En la misma sartén, sin limpiarla, saltea el calabacín con el resto del aceite. Fuera del fuego, añade la ralladura y el zumo de limón.",
							uses: [
								{ ingredient: "calabacin" },
								{ ingredient: "aceite", fraction: 0.5 },
								{ ingredient: "limon" },
							],
							heat: "high",
							timers: [{ id: "calabacin", label: "Calabacín", seconds: 300 }],
							cue: "Bordes dorados y el centro todavía firme.",
						},
					],
				},
				{
					id: "freidora-de-aire",
					label: "Freidora de aire",
					appliance: "air-fryer",
					minutes_active: 20,
					minutes_total: 40,
					equipment: ["Freidora de aire", "Cazo de 2 l con tapa", "4 tuppers"],
					// Less oil than the pan method, so this variant has its own nutrition.
					ingredients: chickenIngredients.map((ingredient) =>
						ingredient.id === "aceite"
							? { ...ingredient, amount: { value: 15, unit: "ml" } }
							: ingredient,
					),
					nutrition_per_serving: { kcal: 560, protein_g: 46, carbs_g: 62, fat_g: 11 },
					steps: [
						...riceSteps,
						{
							id: "freidora",
							utensil: "air-fryer",
							title: "Pollo y calabacín a la freidora",
							text: "Mezcla el pollo y el calabacín con el aceite, el tomillo y sal. Reparte en la cesta en una sola capa y dale la vuelta a mitad. Al sacar, añade la ralladura y el zumo de limón.",
							uses: [
								{ ingredient: "pollo" },
								{ ingredient: "calabacin" },
								{ ingredient: "aceite" },
								{ ingredient: "tomillo" },
								{ ingredient: "sal" },
								{ ingredient: "limon" },
							],
							appliance: "air-fryer",
							temp_c: 200,
							timers: [{ id: "freidora", label: "Freidora", seconds: 720, max_seconds: 840 }],
							cue: "Pollo dorado por los bordes y jugo claro al cortar el filete más grueso.",
						},
					],
				},
			],
		},
		"tortilla-de-calabacin": {
			title: "Tortilla de calabacín",
			base: ["huevo"],
			yields: 1,
			references: [{ name: "Recetario inventado" }],
			image: null,
			storage: null,
			methods: [
				{
					id: "sarten",
					label: "Sartén",
					appliance: "stovetop",
					minutes_active: 15,
					minutes_total: 15,
					ingredients: [
						{ id: "huevo", food: "Huevo", food_id: "huevo", amount: { value: 3, unit: "unit" } },
						{
							id: "calabacin",
							food: "Calabacín",
							food_id: "calabacin",
							amount: { value: 150, unit: "g" },
							prep: "En láminas finas",
						},
						{ id: "sal", food: "Sal", food_id: "sal", amount: null },
					],
					nutrition_per_serving: { kcal: 290, protein_g: 21 },
					steps: [
						{
							id: "cuajar",
							utensil: "pan",
							text: "Pocha el calabacín con sal, añade el huevo batido y cuaja a fuego medio por los dos lados.",
							uses: [{ ingredient: "calabacin" }, { ingredient: "huevo" }, { ingredient: "sal" }],
							heat: "medium",
							timers: [{ id: "cuajar", label: "Tortilla", seconds: 180 }],
							cue: "Los bordes se separan de la sartén al moverla.",
						},
					],
				},
			],
		},
		"lentejas-con-verduras": {
			title: "Lentejas estofadas con verduras",
			base: ["lentejas"],
			yields: 4,
			why: "El sofrito lento da el fondo de sabor; el vinagre al final, fuera del fuego, lo despierta.",
			adapted: "Sin chorizo: el pimentón y el laurel hacen su papel.",
			references: [
				{
					name: "Cocina de ejemplo",
					title: "Lentejas de diario",
					author: "Autor Inventado",
					url: "https://example.com/lentejas",
					took: "El sofrito antes del agua y el vinagre al final.",
				},
			],
			image: null,
			storage: {
				keep: "fridge-or-freeze",
				reheat: "Cazo a fuego medio con un chorrito de agua, removiendo, hasta que hierva.",
				finish: "Unas gotas de vinagre al servir.",
				fridge_days: null,
			},
			methods: [
				{
					id: "olla",
					label: "Olla",
					appliance: "stovetop",
					minutes_active: 20,
					minutes_total: 55,
					equipment: ["Olla de 4 l", "4 tuppers"],
					ingredients: [
						{
							id: "lentejas",
							food: "Lentejas pardinas",
							food_id: "lentejas-pardinas",
							amount: { value: 320, unit: "g" },
							prep: "Lavadas y escurridas",
						},
						{
							id: "cebolla",
							food: "Cebolla",
							food_id: "cebolla",
							amount: { value: 150, unit: "g" },
							prep: "En dados de 1 cm",
						},
						{
							id: "zanahoria",
							food: "Zanahoria",
							food_id: "zanahoria",
							amount: { value: 200, unit: "g" },
							prep: "En rodajas de medio centímetro",
						},
						{
							id: "pimiento",
							food: "Pimiento verde",
							food_id: "pimiento-verde",
							amount: { value: 120, unit: "g" },
							prep: "En dados de 1 cm",
						},
						{
							id: "ajo",
							food: "Ajo",
							food_id: "ajo",
							amount: { value: 2, unit: "unit" },
							prep: "Laminado",
						},
						{
							id: "aceite",
							food: "Aceite de oliva",
							food_id: "aceite-de-oliva",
							amount: { value: 30, unit: "ml" },
						},
						{
							id: "pimenton",
							food: "Pimentón dulce",
							food_id: "pimenton-dulce",
							amount: null,
							household: { value: 2, unit: "cdta" },
						},
						{ id: "laurel", food: "Laurel", food_id: "laurel", amount: { value: 2, unit: "unit" } },
						{
							id: "vinagre",
							food: "Vinagre de Jerez",
							food_id: "vinagre-de-jerez",
							amount: null,
							household: { value: 1, unit: "cda" },
						},
						{ id: "sal", food: "Sal", food_id: "sal", amount: null },
					],
					nutrition_per_serving: { kcal: 420, protein_g: 24, carbs_g: 58, fat_g: 9 },
					steps: [
						{
							id: "sofrito",
							utensil: "pot",
							title: "Hacer el sofrito",
							text: "Calienta el aceite en la olla y pocha la cebolla, el pimiento y la zanahoria con sal, removiendo de vez en cuando. Cuando la cebolla esté transparente, añade el ajo.",
							uses: [
								{ ingredient: "aceite" },
								{ ingredient: "cebolla" },
								{ ingredient: "pimiento" },
								{ ingredient: "zanahoria", fraction: 0.5 },
								{ ingredient: "ajo" },
								{ ingredient: "sal" },
							],
							heat: "medium-low",
							timers: [
								{ id: "sofrito", label: "Sofrito", seconds: 480, max_seconds: 600 },
								{ id: "ajo", label: "Ajo", seconds: 60 },
							],
							cue: "La cebolla está transparente y blanda, sin dorarse, y el ajo huele sin tomar color.",
							tip: "Si la cebolla se dora por los bordes, baja el fuego y añade una cucharada de agua.",
						},
						{
							id: "pimenton",
							utensil: "pot",
							title: "Añadir el pimentón",
							text: "Aparta la olla del fuego, añade el pimentón y remueve.",
							uses: [{ ingredient: "pimenton" }],
							heat: "off",
							timers: [{ id: "pimenton", label: "Pimentón", seconds: 20 }],
							cue: "El aceite se tiñe de rojo y huele a pimentón, no a quemado.",
							tip: "El pimentón se quema en segundos y amarga: siempre fuera del fuego.",
						},
						{
							id: "cocer",
							utensil: "pot",
							title: "Cocer las lentejas",
							text: "Añade las lentejas, el resto de la zanahoria, el laurel y agua fría hasta cubrir tres dedos. Lleva a hervor suave y cuece con la tapa entreabierta.",
							uses: [
								{ ingredient: "lentejas" },
								{ ingredient: "zanahoria", fraction: 0.5 },
								{ ingredient: "laurel" },
							],
							heat: "low",
							timers: [{ id: "lentejas", label: "Lentejas", seconds: 1800, max_seconds: 2100 }],
							cue: "Una lenteja se aplasta entre los dedos sin resistencia y conserva la piel.",
							tip: "Si se quedan sin caldo, añade agua caliente, nunca fría.",
						},
						{
							id: "terminar",
							utensil: "pot",
							title: "Salar y terminar",
							text: "Sala, apaga el fuego y añade el vinagre. Deja reposar antes de repartir en los tuppers.",
							uses: [{ ingredient: "sal" }, { ingredient: "vinagre" }],
							heat: "off",
							timers: [{ id: "reposo", label: "Reposo", seconds: 600 }],
							cue: "El caldo ha espesado y cubre el dorso de la cuchara.",
						},
					],
				},
			],
		},
		"salmon-con-patatas": {
			title: "Salmón con patatas y judías verdes",
			base: ["salmón", "patata"],
			yields: 2,
			references: [{ name: "Recetario inventado", title: "Salmón al horno" }],
			image: null,
			storage: {
				keep: "fridge",
				reheat: "Microondas a media potencia, tapado.",
				fridge_days: null,
			},
			methods: [
				{
					id: "horno",
					label: "Horno",
					appliance: "oven",
					minutes_active: 10,
					minutes_total: 35,
					equipment: ["Bandeja de horno"],
					ingredients: [
						{
							id: "salmon",
							food: "Lomo de salmón",
							food_id: "lomo-de-salmon",
							amount: { value: 300, unit: "g" },
						},
						{
							id: "patata",
							food: "Patata",
							food_id: "patata",
							amount: { value: 400, unit: "g" },
							prep: "En gajos de 2 cm",
						},
						{
							id: "judias",
							food: "Judías verdes",
							food_id: "judias-verdes",
							amount: { value: 250, unit: "g" },
							prep: "Sin puntas",
						},
						{
							id: "aceite",
							food: "Aceite de oliva",
							food_id: "aceite-de-oliva",
							amount: { value: 20, unit: "ml" },
						},
						{ id: "sal", food: "Sal", food_id: "sal", amount: null },
					],
					nutrition_per_serving: { kcal: 560, protein_g: 36, carbs_g: 38, fat_g: 28 },
					steps: [
						{
							id: "patatas",
							utensil: "oven",
							title: "Asar las patatas",
							text: "Mezcla las patatas con el aceite y sal y ásalas en la bandeja, en una sola capa.",
							uses: [{ ingredient: "patata" }, { ingredient: "aceite" }, { ingredient: "sal" }],
							appliance: "oven",
							temp_c: 200,
							timers: [{ id: "patatas", label: "Patatas", seconds: 900 }],
							cue: "Bordes dorados y un cuchillo entra sin esfuerzo.",
						},
						{
							id: "salmon",
							utensil: "oven",
							title: "Añadir el salmón y las judías",
							text: "Haz hueco en la bandeja, añade el salmón con la piel hacia abajo y las judías, y vuelve al horno.",
							uses: [{ ingredient: "salmon" }, { ingredient: "judias" }],
							appliance: "oven",
							temp_c: 200,
							timers: [{ id: "salmon", label: "Salmón", seconds: 600, max_seconds: 720 }],
							cue: "El salmón se separa en lascas al presionar y el centro sigue jugoso.",
						},
					],
				},
			],
		},
		"ensalada-de-garbanzos": {
			title: "Ensalada de garbanzos con atún",
			base: ["garbanzos"],
			yields: 1,
			image: null,
			storage: null,
			methods: [
				{
					id: "montar",
					label: "Sin cocinar",
					appliance: "none",
					minutes_active: 10,
					minutes_total: 10,
					ingredients: [
						{
							id: "garbanzos",
							food: "Garbanzos cocidos (bote)",
							food_id: "garbanzos-cocidos",
							amount: { value: 200, unit: "g" },
							prep: "Enjuagados y escurridos",
						},
						{
							id: "atun",
							food: "Atún al natural",
							food_id: "atun-al-natural",
							amount: { value: 80, unit: "g" },
							prep: "Escurrido",
						},
						{
							id: "tomate",
							food: "Tomate",
							food_id: "tomate",
							amount: { value: 150, unit: "g" },
							prep: "En dados",
						},
						{
							id: "aceite",
							food: "Aceite de oliva",
							food_id: "aceite-de-oliva",
							amount: { value: 10, unit: "ml" },
						},
						{ id: "sal", food: "Sal", food_id: "sal", amount: null },
					],
					nutrition_per_serving: { kcal: 480, protein_g: 34 },
					steps: [
						{
							id: "mezclar",
							utensil: "bowl",
							text: "Mezcla los garbanzos, el atún y el tomate en un bol y aliña con el aceite y sal.",
							uses: [
								{ ingredient: "garbanzos" },
								{ ingredient: "atun" },
								{ ingredient: "tomate" },
								{ ingredient: "aceite" },
								{ ingredient: "sal" },
							],
						},
					],
				},
			],
		},
	},
	shopping: [
		...(
			[
				[
					"Fruta y verdura",
					"Calabacín",
					"calabacin",
					{ value: 300, unit: "g" },
					["tortilla-de-calabacin"],
				],
				[
					"Fruta y verdura",
					"Cebolla",
					"cebolla",
					{ value: 150, unit: "g" },
					["lentejas-con-verduras"],
				],
				[
					"Fruta y verdura",
					"Zanahoria",
					"zanahoria",
					{ value: 200, unit: "g" },
					["lentejas-con-verduras"],
				],
				[
					"Fruta y verdura",
					"Pimiento verde",
					"pimiento-verde",
					{ value: 120, unit: "g" },
					["lentejas-con-verduras"],
				],
				["Fruta y verdura", "Patata", "patata", { value: 400, unit: "g" }, ["salmon-con-patatas"]],
				[
					"Fruta y verdura",
					"Judías verdes",
					"judias-verdes",
					{ value: 250, unit: "g" },
					["salmon-con-patatas"],
				],
				[
					"Fruta y verdura",
					"Tomate",
					"tomate",
					{ value: 300, unit: "g" },
					["ensalada-de-garbanzos"],
				],
				["Fruta y verdura", "Plátano", "platano", { value: 7, unit: "unit" }, ["yogur-con-fruta"]],
				[
					"Pescadería",
					"Lomo de salmón",
					"lomo-de-salmon",
					{ value: 300, unit: "g" },
					["salmon-con-patatas"],
				],
				["Huevos y lácteos", "Huevos (docena)", "huevo", undefined, ["tortilla-de-calabacin"]],
				[
					"Huevos y lácteos",
					"Yogur natural (pack de 8)",
					"yogur-natural",
					undefined,
					["yogur-con-fruta"],
				],
				[
					"Despensa",
					"Lentejas pardinas",
					"lentejas-pardinas",
					{ value: 320, unit: "g" },
					["lentejas-con-verduras"],
				],
				[
					"Despensa",
					"Garbanzos cocidos (bote)",
					"garbanzos-cocidos",
					{ value: 400, unit: "g" },
					["ensalada-de-garbanzos"],
				],
				[
					"Despensa",
					"Atún al natural (pack de 3)",
					"atun-al-natural",
					undefined,
					["ensalada-de-garbanzos"],
				],
				["Despensa", "Nueces", "nueces", { value: 140, unit: "g" }, ["yogur-con-fruta"]],
			] as const
		).map(([section, line, food_id, amount, recipes]) => ({
			id: `super-${line
				.toLowerCase()
				.normalize("NFD")
				.replace(/[\u0300-\u036f]/g, "")
				.replace(/[^a-z0-9]+/g, "-")
				.replace(/^-|-$/g, "")}`,
			chain: "Supermercado",
			section,
			line,
			food_id,
			...(amount ? { amount } : { packs: 1 }),
			recipes: [...recipes],
		})),
	],
};
