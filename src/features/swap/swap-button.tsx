import { GlassButton } from "@/shared/liquid-glass";
import { PressIcon } from "./press-icon";

/** The round button that opens the swap sheet; its arrows slide past each other on press. */
export function SwapButton({ onClick, label }: { onClick: () => void; label: string }) {
	return (
		<GlassButton
			aria-label={label}
			icon={<PressIcon name="swap" />}
			onClick={onClick}
			className="relative z-20 size-12! shrink-0 px-0!"
		/>
	);
}
