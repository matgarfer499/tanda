/** A synthetic week for tests, prototypes and local development. No real person's data. */
import type { WeekInput } from "../week.ts";

type MethodInput = WeekInput["recipes"][string]["methods"][number];

const chickenIngredients: MethodInput["ingredients"] = [
	{
		id: "pollo",
		food: "Pechuga de pollo",
		amount: { value: 600, unit: "g" },
		prep: "En filetes de 1,5 cm, secos con papel",
		group: "El pollo",
	},
	{
		id: "arroz",
		food: "Arroz blanco",
		amount: { value: 280, unit: "g" },
		prep: "Lavado hasta que el agua salga casi clara",
		group: "El arroz",
	},
	{
		id: "calabacin",
		food: "Calabacín",
		amount: { value: 480, unit: "g" },
		prep: "En medias lunas de 1 cm",
		group: "Las verduras",
	},
	{ id: "aceite", food: "Aceite de oliva", amount: { value: 40, unit: "ml" } },
	{ id: "limon", food: "Limón", amount: { value: 1, unit: "unit" }, prep: "Ralladura y zumo" },
	{ id: "tomillo", food: "Tomillo seco", amount: null, household: { value: 1, unit: "cdta" } },
	{ id: "sal", food: "Sal", amount: null },
];

const riceSteps: MethodInput["steps"] = [
	{
		id: "hervir-arroz",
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
		title: "Cocer tapado",
		section: "El arroz",
		text: "Tapa, baja el fuego al mínimo y cuece sin destapar.",
		heat: "low",
		timers: [{ id: "arroz", label: "Arroz", seconds: 720 }],
		cue: "Al inclinar el cazo no queda agua en el fondo.",
		tip: "Si huele a tostado, apaga ya.",
	},
];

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
			notes: ["Saca las lentejas del congelador para mañana."],
			meals: [
				{
					id: "2026-01-05-comida",
					meal: "Comida",
					tupper: true,
					eat_out: false,
					people: 1,
					dishes: [
						{ recipe: "pollo-al-limon", servings: 1, cook_today: false, cooked_on: "2026-01-04" },
					],
				},
				{
					id: "2026-01-05-cena",
					meal: "Cena",
					tupper: false,
					eat_out: false,
					people: 1,
					dishes: [{ recipe: "tortilla-de-calabacin", servings: 1, cook_today: true }],
				},
			],
		},
		{
			date: "2026-01-06",
			office: false,
			totals: { kcal: 2410, protein_g: 149 },
			meals: [
				{
					id: "2026-01-06-desayuno",
					meal: "Desayuno",
					tupper: false,
					eat_out: false,
					people: 1,
					dishes: [{ recipe: "yogur-con-fruta", servings: 1, cook_today: true }],
				},
				{
					id: "2026-01-06-comida",
					meal: "Comida",
					tupper: false,
					eat_out: false,
					people: 1,
					dishes: [
						{ recipe: "pollo-al-limon", servings: 1, cook_today: false, cooked_on: "2026-01-04" },
					],
				},
				{
					id: "2026-01-06-cena",
					meal: "Cena",
					tupper: false,
					eat_out: true,
					people: 2,
					dishes: [],
					note: "Fuera: pide pescado a la plancha con ensalada.",
				},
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
						{ id: "yogur", food: "Yogur natural", amount: { value: 250, unit: "g" } },
						{
							id: "platano",
							food: "Plátano",
							amount: { value: 1, unit: "unit" },
							prep: "En rodajas",
						},
						{ id: "nueces", food: "Nueces", amount: { value: 20, unit: "g" } },
					],
					nutrition_per_serving: { kcal: 390, protein_g: 16 },
					steps: [
						{
							id: "montar",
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
						{ id: "huevo", food: "Huevo", amount: { value: 3, unit: "unit" } },
						{
							id: "calabacin",
							food: "Calabacín",
							amount: { value: 150, unit: "g" },
							prep: "En láminas finas",
						},
						{ id: "sal", food: "Sal", amount: null },
					],
					nutrition_per_serving: { kcal: 290, protein_g: 21 },
					steps: [
						{
							id: "cuajar",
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
	},
	shopping: [
		{
			id: "super-pechuga-de-pollo",
			chain: "Supermercado",
			section: "Carne",
			line: "Pechuga de pollo",
			amount: { value: 600, unit: "g" },
			packs: 1,
			recipes: ["pollo-al-limon"],
		},
		{
			id: "super-calabacin",
			chain: "Supermercado",
			section: "Fruta y verdura",
			line: "Calabacín",
			amount: { value: 630, unit: "g" },
			recipes: ["pollo-al-limon", "tortilla-de-calabacin"],
		},
		{
			id: "super-huevos",
			chain: "Supermercado",
			section: "Huevos y lácteos",
			line: "Huevos (docena)",
			packs: 1,
			recipes: ["tortilla-de-calabacin"],
		},
	],
};
