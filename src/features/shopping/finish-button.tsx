import { Button } from "konsta/react";
import { type CSSProperties, useEffect, useState } from "react";
import { Icon } from "@/shared/icons";
import { Roll } from "@/shared/ui/roll";
import "./shopping.css";

const WORDS = "Finalizar compra";

/** The check draws itself once, as the button arrives; a tick afterwards leaves it alone. */
function CheckIcon() {
	const [play, setPlay] = useState(false);
	useEffect(() => setPlay(true), []);
	return <Icon name="check" size={22} play={play} />;
}

/**
 * The docked "Finalizar compra (n)": closing the purchase takes the ticked lines off the list.
 * Its words come in letter by letter once, when it appears; from then on only the count rolls.
 * It is solid: the tab bar under it is the screen's one frosted layer.
 */
export function FinishButton({ count, onClick }: { count: number; onClick: () => void }) {
	return (
		<Button
			large
			rounded
			component="button"
			type="button"
			className="gap-2 shadow-lg"
			onClick={onClick}
		>
			<CheckIcon />
			<span aria-hidden="true">
				{Array.from(WORDS, (char, index) => (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: the letters never reorder
						key={index}
						className="finish-letter"
						style={{ "--letter": index } as CSSProperties}
					>
						{char}
					</span>
				))}
				{" ("}
				<Roll className="inline-block tabular-nums" text={String(count)} value={count} />)
			</span>
			{/* The name, whole: the count above holds two numbers while it rolls. */}
			<span className="sr-only">{`${WORDS} (${count})`}</span>
		</Button>
	);
}
