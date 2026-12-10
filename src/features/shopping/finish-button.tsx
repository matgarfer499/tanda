import { type CSSProperties, createContext, useContext, useEffect, useState } from "react";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import { Roll } from "@/shared/ui/roll";

const WORDS = "Finalizar compra";
/** How many lines are ticked. It comes by context, not props: see `Label`. */
const Ticked = createContext(0);

/**
 * The label: the words come in letter by letter once, when the button appears (the kit's own
 * letter effect, which the kit only plays when a label changes), and from then on only the count
 * rolls. The kit's GlassSwap replays its whole effect whenever the label's text or an element's
 * props change; the label and the icon are therefore prop-less elements that read the count
 * from context, so the kit sees the same label on every tick.
 */
function Label() {
	const count = useContext(Ticked);
	return (
		<span>
			<span aria-hidden="true">
				{Array.from(WORDS, (char, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: the letters never reorder
					<span key={index} data-glass-letter="" style={{ "--glass-c": index } as CSSProperties}>
						{char}
					</span>
				))}
				{" ("}
				<Roll className="inline-block tabular-nums" text={String(count)} value={count} />)
			</span>
			<span className="sr-only">{`${WORDS} (${count})`}</span>
		</span>
	);
}

/** The check draws itself once, as the button arrives; a tick afterwards leaves it alone. */
function CheckIcon() {
	const [play, setPlay] = useState(false);
	useEffect(() => setPlay(true), []);
	return <Icon name="check" size={22} play={play} />;
}

/** The docked "Finalizar compra (n)": closing the purchase takes the ticked lines off the list. */
export function FinishButton({ count, onClick }: { count: number; onClick: () => void }) {
	return (
		<Ticked.Provider value={count}>
			<GlassButton
				material="tinted"
				size="xl"
				className="w-full bg-accent text-on-accent"
				icon={<CheckIcon />}
				iconPosition="start"
				onClick={onClick}
			>
				<Label />
			</GlassButton>
		</Ticked.Provider>
	);
}
