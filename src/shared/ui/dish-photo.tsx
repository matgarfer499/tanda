import { useState } from "react";
import type { Recipe } from "@/contract/week";
import { shown, type UploadedImage, usePhoto, useUploadedImage } from "@/shared/data/photos";

type Picture = { kind: "plain"; src: string } | { kind: "uploaded"; image: UploadedImage } | null;

/**
 * What to draw for a dish, in order: the cook's own photo, the picture the publisher uploaded
 * (unless it cannot be fetched), the published `image.url`, nothing (the tinted initial).
 */
function useDishPicture(recipeId: string, recipe: Recipe | undefined): Picture {
	const own = usePhoto(recipeId);
	const uploaded = useUploadedImage(recipeId, own);
	if (own) return { kind: "plain", src: own };
	if (uploaded && !uploaded.failed) return { kind: "uploaded", image: uploaded };
	const url = recipe?.image?.url;
	return url ? { kind: "plain", src: url } : null;
}

/**
 * An image address for the dish, or null. For a publisher's upload it is the tiny preview, which
 * stays the same while the whole picture arrives (so a `key` on it does not restart): enough for
 * a blurred backdrop. To draw the picture itself use `DishPhoto`.
 */
export function useDishImage(recipeId: string, recipe: Recipe | undefined): string | null {
	const picture = useDishPicture(recipeId, recipe);
	if (!picture) return null;
	return picture.kind === "plain" ? picture.src : (picture.image.preview ?? picture.image.src);
}

/** A stable hue per dish, for the tile and the backdrop of a dish with no picture. */
function dishHue(recipeId: string): number {
	let hash = 0;
	for (const char of recipeId) hash = (hash * 31 + char.charCodeAt(0)) % 360;
	return hash;
}

type DishPhotoProps = { recipeId: string; recipe: Recipe | undefined; className?: string };

/**
 * The publisher's picture: its tiny preview (soft as it is: a blur filter would be drawn again
 * on every scrolled frame) from the first paint, and the whole
 * picture fading in over it once it has loaded. A picture that was on screen before appears at
 * once. The fade is a CSS transition, so reduced motion (which zeroes them) swaps without it.
 */
function Uploaded({ image, className }: { image: UploadedImage; className: string }) {
	const { key, src, preview } = image;
	const [loaded, setLoaded] = useState<string | null>(null);
	const ready = src !== null && (loaded === src || shown.has(key));
	const done = (img: HTMLImageElement | null) => {
		if (img?.complete && img.naturalWidth > 0 && src) {
			shown.add(key);
			setLoaded(src);
		}
	};
	return (
		<span className={`relative block overflow-hidden ${className}`}>
			{preview ? (
				<img
					src={preview}
					alt=""
					className="absolute inset-0 size-full object-cover"
					draggable={false}
				/>
			) : null}
			{src ? (
				<img
					ref={done}
					src={src}
					alt=""
					onLoad={(event) => done(event.currentTarget)}
					className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out ${ready ? "opacity-100" : "opacity-0"}`}
					draggable={false}
				/>
			) : null}
		</span>
	);
}

/**
 * The dish's picture filling its box (give the box a size and a radius), or a tinted tile with
 * the dish's initial when there is none. Decorative: the dish's name is always next to it.
 */
export function DishPhoto({ recipeId, recipe, className = "" }: DishPhotoProps) {
	const picture = useDishPicture(recipeId, recipe);
	if (picture?.kind === "uploaded" && (picture.image.preview || picture.image.src)) {
		return <Uploaded image={picture.image} className={className} />;
	}
	if (picture?.kind === "plain") {
		return (
			<img src={picture.src} alt="" className={`object-cover ${className}`} draggable={false} />
		);
	}
	return (
		<span
			aria-hidden="true"
			className={`grid place-items-center font-bold text-white/90 ${className}`}
			style={{
				background: `linear-gradient(140deg, hsl(${dishHue(recipeId)} 55% 62%), hsl(${dishHue(recipeId) + 40} 50% 42%))`,
			}}
		>
			{recipe?.title.charAt(0) ?? ""}
		</span>
	);
}

/**
 * The colours of the dish, out of focus, behind the whole screen: what the glass is glass over.
 * Fixed and behind everything; hidden when the system asks for less transparency.
 */
export function Ambient({ recipeId, recipe }: { recipeId: string; recipe: Recipe | undefined }) {
	const src = useDishImage(recipeId, recipe);
	const hue = dishHue(recipeId);
	return (
		<div
			aria-hidden="true"
			className="pointer-events-none fixed -inset-16 -z-10 bg-center bg-cover opacity-(--ambient-opacity) blur-3xl saturate-150 transition-[background-image] duration-700"
			style={{
				backgroundImage: src
					? `url("${src}")`
					: `radial-gradient(at 20% 15%, hsl(${hue} 70% 72%), transparent 60%), radial-gradient(at 85% 40%, hsl(${hue + 50} 65% 62%), transparent 55%), radial-gradient(at 40% 95%, hsl(${hue - 40} 55% 48%), transparent 60%)`,
			}}
		/>
	);
}
