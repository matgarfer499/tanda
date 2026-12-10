/** What each folding section of the recipe holds. */
import { Link } from "@tanstack/react-router";
import type { Method, Recipe } from "@/contract/week";
import { Icon, Vessel } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import type { DishSearch } from "@/shared/ui/search";
import { plural } from "@/shared/ui/words";
import {
	grams,
	groupIngredients,
	HEAT_LEVEL,
	ingredientAmount,
	KEEP,
	stepDetail,
	vesselOf,
} from "./model";
import { Roll } from "./roll";

const NBSP = " ";

const Facts = ({ label, children }: { label: string; children: string }) => (
	<p>
		<span className="font-semibold text-ink">{label}</span> {children}
	</p>
);

/** The dish: why it is here, how long it takes, what it needs, how it keeps, where it came from. */
export function Plato({ recipe, method }: { recipe: Recipe; method: Method }) {
	const { storage } = recipe;
	return (
		<div className="flex flex-col gap-3 text-ink2">
			{recipe.why ? <p className="text-ink">{recipe.why}</p> : null}
			{recipe.adapted ? <Facts label="Adaptada:">{recipe.adapted}</Facts> : null}
			<p>
				{method.appliance === "none"
					? `Se monta en ${method.minutes_total}${NBSP}min, sin cocinar.`
					: `${method.minutes_total}${NBSP}min en total, ${method.minutes_active} de ellos de trabajo.`}{" "}
				La receta está escrita para {plural(recipe.yields, "ración", "raciones")}.
			</p>
			{method.equipment.length ? (
				<ul aria-label="Material" className="flex flex-wrap gap-2">
					{method.equipment.map((name) => {
						const vessel = vesselOf(name);
						return (
							<li
								key={name}
								className="flex min-h-9 items-center gap-2 rounded-full bg-fill py-1 pr-3.5 pl-3 font-semibold text-ink text-sm"
							>
								{vessel ? (
									<Vessel utensil={vessel} still size={34} />
								) : (
									<Icon name="box" size={18} />
								)}
								{name}
							</li>
						);
					})}
				</ul>
			) : null}
			{storage ? (
				<div className="flex flex-col gap-1">
					<Facts label="Se guarda:">{KEEP[storage.keep]}</Facts>
					{storage.fridge_days === null ? null : (
						<p>Aguanta {plural(storage.fridge_days, "día", "días")} en la nevera.</p>
					)}
					{storage.reheat ? <Facts label="Para recalentar:">{storage.reheat}</Facts> : null}
					{storage.finish ? <Facts label="Al servir:">{storage.finish}</Facts> : null}
					{storage.apart.length ? (
						<Facts label="Aparte, en su bote:">{storage.apart.join(", ")}</Facts>
					) : null}
				</div>
			) : null}
			{recipe.references.length ? (
				<div className="flex flex-col gap-1">
					<p className="font-semibold text-ink">De dónde sale</p>
					<ul className="flex flex-col gap-2">
						{recipe.references.map((ref) => (
							<li key={ref.name}>
								{ref.url ? (
									<a
										href={ref.url}
										target="_blank"
										rel="noreferrer"
										className="flex min-h-11 items-center font-semibold text-accent-ink underline underline-offset-2"
									>
										{ref.name}
									</a>
								) : (
									<span className="font-semibold text-ink">{ref.name}</span>
								)}
								{[ref.title, ref.author].filter(Boolean).length ? (
									<span className="block">
										{[ref.title, ref.author].filter(Boolean).join(", ")}
									</span>
								) : null}
								{ref.took ? <span className="block text-sm">Tomé: {ref.took}</span> : null}
							</li>
						))}
					</ul>
				</div>
			) : null}
		</div>
	);
}

/** The publisher's numbers for one serving, as given: they do not follow the servings. */
export function Nutricion({ method }: { method: Method }) {
	const n = method.nutrition_per_serving;
	const stats = [
		[String(n.kcal), "kcal"],
		[grams(n.protein_g), "proteína"],
		...(n.carbs_g === undefined ? [] : [[grams(n.carbs_g), "hidratos"]]),
		...(n.fat_g === undefined ? [] : [[grams(n.fat_g), "grasa"]]),
	] as [string, string][];
	return (
		<ul
			aria-label="Nutrición por ración"
			className="grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-2"
		>
			{stats.map(([value, label]) => (
				<li key={label} className="rounded-2xl bg-fill px-2 py-3 text-center">
					<b className="block font-bold text-ink text-lg tabular-nums">{value}</b>
					<span className="text-ink2 text-xs">{label}</span>
				</li>
			))}
		</ul>
	);
}

/** Every amount follows the servings; a change rolls in the direction it went. */
export function Ingredientes({
	recipe,
	method,
	servings,
	dir,
}: {
	recipe: Recipe;
	method: Method;
	servings: number;
	dir: 1 | -1;
}) {
	return (
		<div className="flex flex-col gap-3">
			{groupIngredients(method.ingredients).map((group) => (
				<div key={group.title ?? "-"}>
					{group.title ? (
						<p className="pb-1 font-semibold text-ink2 text-sm">{group.title}</p>
					) : null}
					<ul aria-label={group.title ?? "Ingredientes"} className="divide-y divide-line">
						{group.items.map((item) => (
							<li key={item.id} className="flex items-baseline justify-between gap-4 py-2.5">
								<span className="min-w-0 text-ink">
									{item.food}
									{item.prep ? (
										<small className="block text-ink2 text-sm">{item.prep}</small>
									) : null}
								</span>
								<b className="shrink-0 font-bold text-ink tabular-nums">
									<Roll text={ingredientAmount(item, servings, recipe.yields)} dir={dir} />
								</b>
							</li>
						))}
					</ul>
				</div>
			))}
		</div>
	);
}

/** The outline of the method: each row opens cook mode at that step. */
export function Pasos({
	recipeId,
	method,
	search,
}: {
	recipeId: string;
	method: Method;
	search: DishSearch;
}) {
	return (
		<ol className="flex flex-col gap-2">
			{method.steps.map((step, index) => {
				const level = step.heat ? HEAT_LEVEL[step.heat] : 0;
				return (
					<li key={step.id}>
						<GlassButton
							asChild
							material="tinted"
							className="h-auto! min-h-16 w-full justify-start! rounded-2xl bg-fill py-2 pr-3 pl-2 font-normal! text-ink whitespace-normal!"
						>
							<Link
								to="/cocina/$recipeId"
								params={{ recipeId }}
								search={{ ...search, step: index }}
							>
								<span className="flex w-full items-center gap-2 text-left">
									<Vessel
										utensil={step.utensil}
										level={level}
										still
										size={44}
										className="h-[33px]! w-11! shrink-0 text-ink2"
									/>
									<span className="min-w-0 flex-1">
										<b className="block font-bold">{step.title ?? "Montar"}</b>
										<small className="block text-ink2 text-sm">{stepDetail(step)}</small>
									</span>
									<Icon name="next" size={20} className="text-ink2" />
								</span>
							</Link>
						</GlassButton>
					</li>
				);
			})}
		</ol>
	);
}
