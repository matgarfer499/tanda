import { List, ListInput } from "konsta/react";
import type { AriaAttributes, ComponentProps } from "react";

/**
 * One Konsta input (or select, with `type="select"` and its options as children) in a rounded
 * box of its own. Konsta hands the input no attributes but its own, so the `aria-*` ones (the
 * name of a field with no label in sight, what describes it) and the return key's word are set
 * on it here.
 */
export function Field({
	className = "",
	enterKeyHint,
	...props
}: Omit<ComponentProps<typeof ListInput>, "ref" | keyof AriaAttributes> & AriaAttributes) {
	const aria = Object.entries(props).filter(([key]) => key.startsWith("aria-"));
	const rest = Object.fromEntries(
		Object.entries(props).filter(([key]) => !key.startsWith("aria-")),
	);
	return (
		<List inset strong colors={{ strongBgIos: "bg-fill" }} className={`m-0! ${className}`}>
			<ListInput
				{...rest}
				ref={(item: HTMLElement | null) => {
					const input = item?.querySelector("input, select, textarea");
					for (const [key, value] of aria) input?.setAttribute(key, String(value));
					if (enterKeyHint) input?.setAttribute("enterkeyhint", enterKeyHint);
				}}
			/>
		</List>
	);
}
