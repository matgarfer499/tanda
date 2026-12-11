import { Button } from "konsta/react";
import { NEUTRAL } from "@/shared/ui/button";
import { PressIcon } from "./press-icon";

/** The round button that opens the swap sheet; its arrows slide past each other on press. */
export function SwapButton({
	onClick,
	label,
	className = "",
}: {
	onClick: () => void;
	label: string;
	className?: string;
}) {
	return (
		<Button
			tonal
			rounded
			colors={NEUTRAL}
			aria-label={label}
			onClick={onClick}
			className={`size-12 shrink-0 px-0 ${className}`}
		>
			<PressIcon name="swap" />
		</Button>
	);
}
