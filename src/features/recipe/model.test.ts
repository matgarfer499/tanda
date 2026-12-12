import { describe, expect, it } from "vitest";
import { sampleWeek } from "../../contract/fixtures/sample-week.ts";
import { Week } from "../../contract/week.ts";
import { methodUtensil, pickMethod } from "../../shared/method.ts";
import {
	clampServings,
	duration,
	ingredientAmount,
	ratedOn,
	stepDetail,
	timeLine,
	vesselOf,
} from "./model.ts";

const { recipes } = Week.parse(sampleWeek);
const lentejas = recipes["lentejas-con-verduras"];
const pollo = recipes["pollo-al-limon"];
const yogur = recipes["yogur-con-fruta"];
if (!lentejas || !pollo || !yogur) throw new Error("the sample week lost a recipe");
const olla = pickMethod(lentejas, undefined);
const ingredient = (id: string) => {
	const found = olla.ingredients.find((item) => item.id === id);
	if (!found) throw new Error(id);
	return found;
};

describe("ingredientAmount", () => {
	it("scales amount x servings / yields and rounds like a kitchen", () => {
		expect(ingredientAmount(ingredient("lentejas"), 6, 4)).toBe("480 g");
		expect(ingredientAmount(ingredient("ajo"), 6, 4)).toBe("3");
		expect(ingredientAmount(ingredient("aceite"), 6, 4)).toBe("45 ml");
		expect(ingredientAmount(ingredient("lentejas"), 1, 4)).toBe("80 g");
	});
	it("scales a household measure in halves and says al gusto for plain salt", () => {
		expect(ingredientAmount(ingredient("pimenton"), 6, 4)).toBe("3 cdta");
		expect(ingredientAmount(ingredient("vinagre"), 6, 4)).toBe("1,5 cda");
		expect(ingredientAmount(ingredient("vinagre"), 1, 4)).toBe("0,5 cda");
		expect(ingredientAmount(ingredient("sal"), 6, 4)).toBe("al gusto");
	});
});

describe("ratedOn", () => {
	it("reads a date as the weekday and the day", () => {
		expect(ratedOn("2026-12-09")).toBe("mié 9 dic");
	});
});

describe("labels", () => {
	it("says the time, or that it is assembled", () => {
		expect(timeLine(olla)).toBe("55 min, 20 de trabajo");
		expect(timeLine(pickMethod(yogur, undefined))).toBe("Se monta en 3 min");
	});
	it("writes durations with an en dash and one unit", () => {
		expect(duration(480, 600)).toBe("8–10 min");
		expect(duration(20)).toBe("20 s");
		expect(duration(1800, 2100)).toBe("30–35 min");
	});
	it("describes a step by its heat and timers", () => {
		const [sofrito] = olla.steps;
		if (!sofrito) throw new Error("no step");
		expect(stepDetail(sofrito)).toBe("Fuego medio-bajo, 8–10 min + 1 min");
		const freidora = pickMethod(pollo, "freidora-de-aire").steps[2];
		if (!freidora) throw new Error("no step");
		expect(stepDetail(freidora)).toContain("12–14 min");
	});
	it("names the vessel only when the equipment says which", () => {
		expect(vesselOf("Olla de 4 l")).toBe("pot");
		expect(vesselOf("Cazo de 2 l con tapa")).toBe("pot");
		expect(vesselOf("Sartén de 28 cm")).toBe("pan");
		expect(vesselOf("Bandeja de horno")).toBe("oven");
		expect(vesselOf("Freidora de aire")).toBe("air-fryer");
		expect(vesselOf("4 tuppers")).toBeUndefined();
	});
});

describe("choices", () => {
	it("clamps servings to 1 to 12", () => {
		expect(clampServings(0)).toBe(1);
		expect(clampServings(30)).toBe(12);
		expect(clampServings(6)).toBe(6);
	});
	it("takes the URL's method, then the remembered one, then the first", () => {
		expect(pickMethod(pollo, "freidora-de-aire").id).toBe("freidora-de-aire");
		expect(pickMethod(pollo, "freidora-de-aire", "horno").id).toBe("freidora-de-aire");
		expect(pickMethod(pollo, undefined, "horno").id).toBe("horno");
		expect(pickMethod(pollo, "nope", "gone").id).toBe("sarten");
		expect(pickMethod(pollo, undefined).id).toBe("sarten");
	});
	it("draws a method by its appliance: the pan on the hob when it has one, a bowl for no cooking", () => {
		expect(pollo.methods.map(methodUtensil)).toEqual(["pan", "air-fryer", "oven"]);
		expect(methodUtensil(olla)).toBe("pot");
		expect(yogur.methods.map(methodUtensil)).toEqual(["bowl"]);
	});
});
