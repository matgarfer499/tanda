import type { ComponentProps } from "react";
import { tv, type VariantProps } from "tailwind-variants";

const screen = tv({
	base: "mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]",
	variants: {
		align: {
			start: "justify-start",
			center: "justify-center",
		},
	},
	defaultVariants: { align: "start" },
});

type ScreenProps = ComponentProps<"main"> & VariantProps<typeof screen>;

/** Page shell: phone-width column that respects the iOS safe areas. */
export function Screen({ align, className, ...props }: ScreenProps) {
	return <main className={screen({ align, className })} {...props} />;
}
