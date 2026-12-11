import { Toggle } from "konsta/react";

/**
 * Konsta's toggle with its words beside it: the whole line is the target. Konsta's input is a
 * plain checkbox and takes no attributes, so the role that makes a screen reader say "switch" is
 * set on it here.
 */
export function Switch({
	label,
	checked,
	disabled = false,
	onChange,
	className = "",
}: {
	label: string;
	checked: boolean;
	disabled?: boolean;
	onChange: (checked: boolean) => void;
	className?: string;
}) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: Konsta's Toggle renders the input inside
		<label
			className={`flex min-h-11 w-full items-center justify-between gap-4 ${disabled ? "opacity-50" : ""} ${className}`}
		>
			<span>{label}</span>
			<Toggle
				component="span"
				className="shrink-0"
				checked={checked}
				disabled={disabled}
				onChange={(event: { target: HTMLInputElement }) => onChange(event.target.checked)}
				ref={(toggle: HTMLElement | null) => {
					toggle?.querySelector("input")?.setAttribute("role", "switch");
				}}
			/>
		</label>
	);
}
