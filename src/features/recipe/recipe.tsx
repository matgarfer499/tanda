import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { Button } from "konsta/react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { type CSSProperties, type ReactNode, useId, useRef, useState } from "react";
import { useTanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { pickMethod, rememberedMethod, rememberMethod } from "@/shared/method";
import { ButtonLink, NEUTRAL } from "@/shared/ui/button";
import { Ambient, DishPhoto, useDishImage } from "@/shared/ui/dish-photo";
import { Screen } from "@/shared/ui/screen";
import type { DishSearch } from "@/shared/ui/search";
import { AfterEating } from "./after-eating";
import { MethodPicker } from "./method-picker";
import { clampServings, MAX_SERVINGS, MIN_SERVINGS, timeLine } from "./model";
import "./recipe.css";
import { Roll } from "./roll";
import { Ingredientes, Nutricion, Pasos, Plato } from "./sections";

/** The recipe is not in the week on show (an old link, or a week that was republished). */
function NotFound() {
	return (
		<Screen align="center" className="items-center gap-3 text-center">
			<h1 className="font-bold text-2xl">Esta receta no está en esta semana</h1>
			<p className="text-ink2">
				Puede que el coach haya cambiado el menú. Vuelve a Hoy para verlo.
			</p>
			<ButtonLink large rounded inline className="mt-3 px-6" to="/">
				Volver a Hoy
			</ButtonLink>
		</Screen>
	);
}

const rise = (n: number) => ({ "--i": n }) as CSSProperties;

/**
 * A section's content when the method changes: it snaps to its new size and fades in (recipe.css),
 * while the fold around it keeps its open or closed state.
 */
function Swap({ method, children }: { method: string; children: ReactNode }) {
	// The method the section opened with does not fade: the fold's own entrance carries it.
	const first = useRef(method);
	return (
		<div key={method} className={method === first.current ? undefined : "recipe-swap"}>
			{children}
		</div>
	);
}

/**
 * A folding section of the recipe. It opens and closes at once: no height is animated, and a
 * closed section is not in the page at all. What moves is the arrow, which turns over, and the
 * content as it opens, which fades in from a few px lower (recipe.css).
 */
function Fold({
	title,
	defaultOpen = false,
	children,
}: {
	title: string;
	defaultOpen?: boolean;
	children: ReactNode;
}) {
	const [open, setOpen] = useState(defaultOpen);
	const id = useId();
	return (
		<div data-fold="">
			<h3>
				<button
					type="button"
					aria-expanded={open}
					aria-controls={id}
					onClick={() => setOpen(!open)}
					className="press recipe-fold flex min-h-14 w-full items-center justify-between gap-4 px-5 text-left font-semibold text-ink focus-visible:outline-offset-[-3px]"
				>
					{title}
					<Icon
						name="down"
						size={20}
						className={`text-ink2 transition-transform duration-200 ease-out ${open ? "rotate-180" : ""}`}
					/>
				</button>
			</h3>
			<div id={id} data-fold-panel="" hidden={!open} className="overflow-clip">
				{open ? <div className="recipe-open px-5 pt-1 pb-5">{children}</div> : null}
			</div>
		</div>
	);
}

/** The dish's photo edge to edge under the status bar; it gives way as the page scrolls. */
function Hero({
	recipeId,
	recipe,
}: {
	recipeId: string;
	recipe: Parameters<typeof Ambient>[0]["recipe"];
}) {
	const src = useDishImage(recipeId, recipe);
	const calm = useReducedMotion();
	const { scrollY } = useScroll();
	const y = useTransform(scrollY, [0, 320], [0, 110]);
	const opacity = useTransform(scrollY, [0, 320], [1, 0.2]);
	return (
		<div className="relative h-[calc(19rem+env(safe-area-inset-top))] overflow-hidden rounded-b-[2rem] shadow-edge">
			{/* Taller than the frame, so the parallax never shows its top edge. */}
			<motion.div
				className="absolute inset-x-0 -top-28 bottom-0"
				data-testid="hero-photo"
				style={calm ? {} : { y, opacity }}
			>
				<DishPhoto
					key={src ?? "none"}
					recipeId={recipeId}
					recipe={recipe}
					className="recipe-fade size-full text-7xl"
				/>
			</motion.div>
		</div>
	);
}

function RecipeView({ recipeId, search }: { recipeId: string; search: DishSearch }) {
	const tanda = useTanda(search.week);
	const recipe = tanda.week.recipes[recipeId];
	if (!recipe) throw new Error("checked by the caller");
	const method = pickMethod(recipe, search.method, rememberedMethod(recipeId));
	const servings = clampServings(search.servings ?? recipe.yields);

	const navigate = useNavigate({ from: "/receta/$recipeId" });
	const router = useRouter();
	const canGoBack = useCanGoBack();
	const [dir, setDir] = useState<1 | -1>(1);
	/** The cook's choices live in the URL, so a reload and the link into cook mode keep them. */
	const choose = (patch: Partial<DishSearch>) =>
		void navigate({
			search: (prev) => ({ ...prev, ...patch }),
			replace: true,
			resetScroll: false,
		});
	const setServings = (n: number) => {
		setDir(n > servings ? 1 : -1);
		choose({ servings: n });
	};

	// Only a slot of this week that holds the dish can be marked cooked.
	const meal = tanda.days
		.flatMap((day) => day.meals)
		.find(
			(slot) => slot.id === search.meal && slot.dishes.some((dish) => dish.recipe === recipeId),
		);

	const src = useDishImage(recipeId, recipe);
	const credit = recipe.image && src === recipe.image.url ? recipe.image : null;
	const { step: _step, ...fromTheStart } = search;

	return (
		<main className="relative mx-auto w-full max-w-md overflow-x-clip pb-[calc(var(--bar)+env(safe-area-inset-bottom)+1.5rem)]">
			<Ambient recipeId={recipeId} recipe={recipe} />
			<Hero recipeId={recipeId} recipe={recipe} />

			<div className="flex flex-col gap-5 px-5 pt-5">
				<header className="recipe-rise flex flex-col gap-1.5" style={rise(0)}>
					<h1 className="font-bold text-3xl text-ink leading-tight">{recipe.title}</h1>
					<p className="flex items-center gap-2 text-ink2">
						<Icon name="clock" size={18} />
						{timeLine(method)}
					</p>
				</header>

				<div className="recipe-rise flex flex-col gap-3" style={rise(1)}>
					<fieldset className="m-0 flex min-w-0 items-center gap-3 border-0 p-0">
						<legend className="sr-only">Raciones</legend>
						<span className="flex flex-1 items-center gap-2 font-bold text-ink">
							<Icon name="box" size={20} />
							Raciones
						</span>
						<Button
							tonal
							rounded
							colors={NEUTRAL}
							aria-label="Una ración menos"
							disabled={servings <= MIN_SERVINGS}
							onClick={() => setServings(servings - 1)}
							className="size-11 shrink-0 px-0"
						>
							<Icon name="minus" size={20} play={servings} />
						</Button>
						<output
							aria-label="Raciones elegidas"
							className="min-w-9 text-center font-bold text-2xl text-ink tabular-nums"
						>
							<Roll text={String(servings)} dir={dir} />
						</output>
						<Button
							tonal
							rounded
							colors={NEUTRAL}
							aria-label="Una ración más"
							disabled={servings >= MAX_SERVINGS}
							onClick={() => setServings(servings + 1)}
							className="size-11 shrink-0 px-0"
						>
							<Icon name="plus" size={20} play={servings} />
						</Button>
					</fieldset>
					<MethodPicker
						methods={recipe.methods}
						chosen={method.id}
						onChoose={(id) => {
							rememberMethod(recipeId, id);
							choose({ method: id });
						}}
					/>
				</div>

				<section className="recipe-rise" style={rise(2)} aria-labelledby="the-recipe">
					<h2 id="the-recipe" className="sr-only">
						La receta
					</h2>
					<div className="card overflow-clip rounded-card divide-y divide-line">
						<Fold title="El plato">
							<Swap method={method.id}>
								<Plato recipe={recipe} method={method} />
							</Swap>
						</Fold>
						<Fold title="Nutrición por ración">
							<Swap method={method.id}>
								<Nutricion method={method} />
							</Swap>
						</Fold>
						<Fold title="Ingredientes" defaultOpen>
							<Swap method={method.id}>
								<Ingredientes recipe={recipe} method={method} servings={servings} dir={dir} />
							</Swap>
						</Fold>
						<Fold title="Pasos">
							<Swap method={method.id}>
								<Pasos
									recipeId={recipeId}
									method={method}
									search={{ ...search, method: method.id }}
								/>
							</Swap>
						</Fold>
					</div>
				</section>

				<div className="recipe-rise mt-2" style={rise(3)}>
					<AfterEating recipeId={recipeId} method={method.id} meal={meal?.id} tanda={tanda} />
				</div>

				{credit ? (
					<p className="text-ink2 text-xs">
						Foto:{" "}
						{credit.credit_url ? (
							<a
								href={credit.credit_url}
								target="_blank"
								rel="noreferrer"
								className="underline underline-offset-2"
							>
								{credit.credit}
							</a>
						) : (
							credit.credit
						)}
					</p>
				) : null}
			</div>

			{/* The thumb's place: back on the left, the one thing to do on the right. */}
			<nav
				aria-label="Acciones de la receta"
				className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
			>
				<div className="glass flex items-center gap-2 rounded-full p-2">
					<Button
						tonal
						rounded
						colors={NEUTRAL}
						aria-label="Volver"
						onClick={() => (canGoBack ? router.history.back() : void navigate({ to: "/" }))}
						className="size-12 shrink-0 px-0"
					>
						<Icon name="back" size={22} />
					</Button>
					<ButtonLink
						large
						rounded
						className="min-w-0 flex-1 gap-2"
						to="/cocina/$recipeId"
						params={{ recipeId }}
						search={{ ...fromTheStart, method: method.id }}
					>
						<Icon name="play" size={20} />
						Empezar a cocinar
					</ButtonLink>
				</div>
			</nav>
		</main>
	);
}

export function RecipeScreen({ recipeId, search }: { recipeId: string; search: DishSearch }) {
	const { week } = useTanda(search.week);
	return week.recipes[recipeId] ? <RecipeView recipeId={recipeId} search={search} /> : <NotFound />;
}
