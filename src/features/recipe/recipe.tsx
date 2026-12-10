import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { type CSSProperties, useState } from "react";
import { useTanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { GlassButton, GlassTabs } from "@/shared/liquid-glass";
import {
	GlassAccordion,
	GlassAccordionContent,
	GlassAccordionItem,
	GlassAccordionTrigger,
} from "@/shared/liquid-glass/glass-accordion";
import { Ambient, DishPhoto, useDishImage } from "@/shared/ui/dish-photo";
import { Screen } from "@/shared/ui/screen";
import type { DishSearch } from "@/shared/ui/search";
import { AfterEating } from "./after-eating";
import { clampServings, MAX_SERVINGS, MIN_SERVINGS, pickMethod, timeLine } from "./model";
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
			<GlassButton asChild size="lg" material="tinted" className="mt-3 bg-accent text-on-accent">
				<Link to="/">Volver a Hoy</Link>
			</GlassButton>
		</Screen>
	);
}

const rise = (n: number) => ({ "--i": n }) as CSSProperties;

/**
 * The folding sections' header: no underline (the kit underlines on hover), a soft highlight
 * only for a mouse (recipe.css). The accordion itself runs with `bounce={false}`: its bounce
 * sinks a closing tile below nothing, so the tile ends shorter than its own title.
 */
const FOLD = "recipe-fold -mx-2 px-2 no-underline! hover:no-underline!";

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
	const method = pickMethod(recipe, search.method);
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
						<GlassButton
							material="tinted"
							pull={false}
							aria-label="Una ración menos"
							disabled={servings <= MIN_SERVINGS}
							onClick={() => setServings(servings - 1)}
							icon={<Icon name="minus" size={20} play={servings} />}
							className="size-11! bg-fill px-0! text-ink"
						/>
						<output
							aria-label="Raciones elegidas"
							className="min-w-9 text-center font-bold text-2xl text-ink tabular-nums"
						>
							<Roll text={String(servings)} dir={dir} />
						</output>
						<GlassButton
							material="tinted"
							pull={false}
							aria-label="Una ración más"
							disabled={servings >= MAX_SERVINGS}
							onClick={() => setServings(servings + 1)}
							icon={<Icon name="plus" size={20} play={servings} />}
							className="size-11! bg-fill px-0! text-ink"
						/>
					</fieldset>
					{recipe.methods.length > 1 ? (
						<GlassTabs
							aria-label="Método"
							size="lg"
							value={method.id}
							onValueChange={(id) => choose({ method: id })}
							options={recipe.methods.map((m) => ({ value: m.id, label: m.label }))}
							className="w-full [&_[role=radio]]:h-11 [&_[role=radio]]:flex-1"
						/>
					) : null}
				</div>

				<section className="recipe-rise" style={rise(2)} aria-labelledby="the-recipe">
					<h2 id="the-recipe" className="sr-only">
						La receta
					</h2>
					<GlassAccordion
						variant="tiles"
						bounce={false}
						multiple
						defaultValue={["ingredientes"]}
						className="w-full"
					>
						<GlassAccordionItem value="plato">
							<GlassAccordionTrigger className={FOLD}>El plato</GlassAccordionTrigger>
							<GlassAccordionContent>
								<Plato recipe={recipe} method={method} />
							</GlassAccordionContent>
						</GlassAccordionItem>
						<GlassAccordionItem value="nutricion">
							<GlassAccordionTrigger className={FOLD}>Nutrición por ración</GlassAccordionTrigger>
							<GlassAccordionContent>
								<Nutricion method={method} />
							</GlassAccordionContent>
						</GlassAccordionItem>
						<GlassAccordionItem value="ingredientes">
							<GlassAccordionTrigger className={FOLD}>Ingredientes</GlassAccordionTrigger>
							<GlassAccordionContent>
								<Ingredientes recipe={recipe} method={method} servings={servings} dir={dir} />
							</GlassAccordionContent>
						</GlassAccordionItem>
						<GlassAccordionItem value="pasos">
							<GlassAccordionTrigger className={FOLD}>Pasos</GlassAccordionTrigger>
							<GlassAccordionContent>
								<Pasos recipeId={recipeId} method={method} search={search} />
							</GlassAccordionContent>
						</GlassAccordionItem>
					</GlassAccordion>
				</section>

				<div className="recipe-rise mt-2" style={rise(3)}>
					<AfterEating recipeId={recipeId} meal={meal?.id} tanda={tanda} />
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
					<GlassButton
						material="tinted"
						size="lg"
						pull={false}
						aria-label="Volver"
						onClick={() => (canGoBack ? router.history.back() : void navigate({ to: "/" }))}
						icon={<Icon name="back" size={22} />}
						className="size-12! bg-fill px-0! text-ink"
					/>
					<GlassButton
						asChild
						material="tinted"
						size="lg"
						icon={<Icon name="play" size={20} />}
						iconPosition="start"
						className="h-12! min-w-0 flex-1 bg-accent font-bold! text-lg text-on-accent"
					>
						<Link to="/cocina/$recipeId" params={{ recipeId }} search={fromTheStart}>
							Empezar a cocinar
						</Link>
					</GlassButton>
				</div>
			</nav>
		</main>
	);
}

export function RecipeScreen({ recipeId, search }: { recipeId: string; search: DishSearch }) {
	const { week } = useTanda(search.week);
	return week.recipes[recipeId] ? <RecipeView recipeId={recipeId} search={search} /> : <NotFound />;
}
