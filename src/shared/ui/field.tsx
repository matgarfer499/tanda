import { List, ListInput } from "konsta/react";
import type { ComponentProps } from "react";

/**
 * One Konsta input (or select, with `type="select"` and its options as children) in a rounded
 * box of its own. Konsta hands the input no attributes but its own, so a field with no label in
 * sight is named here, for screen readers, with `aria-label`.
 */
export function Field({
	"aria-label": name,
	className = "",
	...props
}: Omit<ComponentProps<typeof ListInput>, "ref"> & { "aria-label"?: string }) {
	return (
		<List inset strong colors={{ strongBgIos: "bg-fill" }} className={`m-0! ${className}`}>
			<ListInput
				{...props}
				ref={(item: HTMLElement | null) => {
					if (name)
						item?.querySelector("input, select, textarea")?.setAttribute("aria-label", name);
				}}
			/>
		</List>
	);
}
