import { Toggle } from "konsta/react";

/**
 * A switch with its words beside it: the whole line is the target and the control. Konsta's
 * toggle is the drawing (its own input is a hidden checkbox that says "checkbox", so it is
 * switched off and out of the way); `group` lets its thumb stretch while the line is pressed.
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
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			disabled={disabled}
			onClick={() => onChange(!checked)}
			className={`group flex min-h-11 w-full items-center justify-between gap-4 text-left disabled:opacity-50 ${className}`}
		>
			<span>{label}</span>
			<Toggle
				component="span"
				aria-hidden="true"
				className="pointer-events-none shrink-0"
				checked={checked}
				disabled
				readOnly
			/>
		</button>
	);
}
