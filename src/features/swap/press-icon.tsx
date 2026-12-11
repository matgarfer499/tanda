import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/shared/icons";

/**
 * An animated icon that plays the moment the button or link around it is pressed: it listens
 * to the host's pointer-down itself, so the host needs no wiring.
 */
export function PressIcon({ name }: { name: IconName }) {
	const ref = useRef<HTMLSpanElement>(null);
	const [presses, setPresses] = useState(0);
	useEffect(() => {
		const host = ref.current?.closest("button, a");
		if (!host) return;
		const press = () => setPresses((count) => count + 1);
		host.addEventListener("pointerdown", press);
		return () => host.removeEventListener("pointerdown", press);
	}, []);
	return (
		<span ref={ref} className="inline-flex">
			<Icon name={name} size={22} play={presses} />
		</span>
	);
}
