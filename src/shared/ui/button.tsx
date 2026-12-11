import { createLink } from "@tanstack/react-router";
import { Button } from "konsta/react";
import type { ComponentProps } from "react";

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
