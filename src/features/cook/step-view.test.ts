import { describe, expect, it } from "vitest";
import { sampleWeek } from "../../contract/fixtures/sample-week.ts";
import { Week } from "../../contract/week.ts";
import {
	fractionHint,
	heatLevel,
	heatWords,
	isHot,
	stepRows,
	stepTitle,
	utensilName,
} from "./step-view.ts";

const week = Week.parse(sampleWeek);
const lentils = week.recipes["lentejas-con-verduras"];
const method = lentils?.methods[0];
if (!lentils || !method) throw new Error("the sample week lost its lentils");
const [sofrito, pimenton] = method.steps;
if (!sofrito || !pimenton) throw new Error("the sample lentils lost their steps");
const step = (recipe: string, method: string, index: number) => {
	const found = week.recipes[recipe]?.methods.find((m) => m.id === method)?.steps[index];
	if (!found) throw new Error(`no step ${recipe}/${method}/${index}`);
	return found;
};

describe("amounts of a step", () => {
	it("prints ingredient × fraction × servings / yields", () => {
		const rows = stepRows(sofrito, method.ingredients, 6, lentils.yields);
		const byFood = Object.fromEntries(rows.map((row) => [row.food, row]));
		expect(byFood["Aceite de oliva"]?.amount).toBe("45 ml");
		expect(byFood.Cebolla?.amount).toBe("225 g");
		// 200 g of carrot, half of it in this step, 6 of 4 servings.
		expect(byFood.Zanahoria).toMatchObject({ amount: "150 g", hint: "la mitad" });
		expect(byFood.Ajo?.amount).toBe("3");
		expect(byFood.Cebolla?.hint).toBeUndefined();
	});

	it("lists what a mise en place step readies, each whole, scaled to the servings", () => {
		const rows = stepRows(
			step("pollo-al-limon", "horno", 0),
			week.recipes["pollo-al-limon"]?.methods[2]?.ingredients ?? [],
			2,
			4,
		);
		expect(rows.map((row) => [row.food, row.amount, row.hint])).toEqual([
			["Pechuga de pollo", "300\u00a0g", undefined],
			["Calabacín", "240\u00a0g", undefined],
			["Limón", "½", undefined],
		]);
	});

	it("gives free seasoning its scaled kitchen measure, or al gusto", () => {
		expect(stepRows(pimenton, method.ingredients, 6, 4)[0]?.amount).toBe("3 cdta");
		expect(stepRows(pimenton, method.ingredients, 4, 4)[0]?.amount).toBe("2 cdta");
		const salt = stepRows(sofrito, method.ingredients, 6, 4).find((row) => row.food === "Sal");
		expect(salt?.amount).toBe("al gusto");
		// The same figure as the ingredient list: halves, never "0,8 cdta".
		expect(stepRows(pimenton, method.ingredients, 3, 4)[0]?.amount).toBe("1,5 cdta");
	});

	it("names the share an ingredient is split into", () => {
		expect(fractionHint(0.5)).toBe("la mitad");
		expect(fractionHint(0.33)).toBe("un tercio");
		expect(fractionHint(0.67)).toBe("dos tercios");
		expect(fractionHint(0.4)).toBe("dos quintos");
		expect(fractionHint(0.1)).toBe("el 10 %");
		expect(fractionHint(1)).toBeUndefined();
	});
});

describe("heat in words", () => {
	it("follows the hob level", () => {
		expect(heatWords(sofrito)).toBe("Fuego medio-bajo");
		expect(heatLevel(sofrito)).toBe(2);
		expect(heatWords(pimenton)).toBe("Fuera del fuego");
		expect(heatLevel(pimenton)).toBe(0);
	});

	it("gives the oven and the air fryer their temperature", () => {
		expect(heatWords(step("salmon-con-patatas", "horno", 1))).toBe("Horno a 200 °C");
		expect(heatWords(step("pollo-al-limon", "freidora-de-aire", 2))).toBe("Freidora a 200 °C");
		expect(heatLevel(step("salmon-con-patatas", "horno", 1))).toBe(0);
	});

	it("says no fire for a dish that is only assembled", () => {
		expect(heatWords(step("yogur-con-fruta", "montar", 0))).toBe("Sin fuego");
	});

	it("is hot with heat, a temperature or a running timer, and not otherwise", () => {
		expect(isHot(sofrito, false)).toBe(true);
		expect(isHot(pimenton, false)).toBe(false);
		expect(isHot(pimenton, true)).toBe(true);
		expect(isHot(step("salmon-con-patatas", "horno", 1), false)).toBe(true);
	});
});

describe("names", () => {
	it("falls back from title to section to montar", () => {
		expect(stepTitle(sofrito)).toBe("Hacer el sofrito");
		expect(stepTitle({ ...sofrito, title: undefined, section: "El arroz" })).toBe("El arroz");
		expect(stepTitle({ ...sofrito, title: undefined })).toBe("Montar");
	});

	it("uses the cook's name for the utensil, else a Spanish one", () => {
		expect(utensilName({ ...sofrito, utensil_name: "Cazo de 2 l" })).toBe("Cazo de 2 l");
		expect(utensilName(sofrito)).toBe("Olla");
		expect(utensilName({ ...sofrito, utensil: "thermomix" })).toBe("Thermomix");
	});
});
