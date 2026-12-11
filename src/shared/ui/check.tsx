import { Checkbox } from "konsta/react";

/**
 * Konsta's round check, as a drawing. Its own input is `display: none`, which no keyboard or
 * screen reader reaches, so the row that holds this mark is the control:
 * `<Button role="checkbox" aria-checked={checked}>` with the mark and the words inside.
 */
export function CheckMark({ checked, className = "" }: { checked: boolean; className?: string }) {
	return (
		<Checkbox
			component="span"
			aria-hidden="true"
			checked={checked}
			readOnly
			className={`pointer-events-none shrink-0 ${className}`}
		/>
	);
}
