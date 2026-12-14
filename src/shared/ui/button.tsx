import { createLink } from "@tanstack/react-router";
import { Button } from "konsta/react";
import type { ComponentProps } from "react";
import { Icon } from "@/shared/icons";

/**
 * Konsta's tonal button in the page's own grey: what a button is unless it is the screen's one
 * action. `<Button tonal colors={NEUTRAL}>`.
 */
export const NEUTRAL = { tonalBgIos: "bg-fill active:bg-ink/20", tonalTextIos: "text-ink" };

/** A Konsta button that is a link of the router, with its typed `to`, `params` and `search`. */
export const ButtonLink = createLink((props: ComponentProps<typeof Button>) => (
	// Konsta calls everything it draws as a button a button; this one goes somewhere.
	<Button role="link" {...props} />
));

/** The way to Ajustes, on every screen that can be the only one in sight (Today, its empty states, an error). */
export function SettingsLink({ className = "" }: { className?: string }) {
	return (
		<ButtonLink
			tonal
			rounded
			inline
			colors={NEUTRAL}
			className={`h-11 gap-2 px-5 ${className}`}
			to="/ajustes"
			aria-label="Ajustes"
		>
			<Icon name="settings" size={18} />
			Ajustes
		</ButtonLink>
	);
}
