/** Stand-in for the shadcn `cn` helper the lucide-animated files import. */
export const cn = (...classes: (string | false | null | undefined)[]) =>
	classes.filter(Boolean).join(" ");
