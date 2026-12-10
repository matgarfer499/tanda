import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/shared/icons";

/**
 * An animated icon that plays when the button or link around it is pressed. It listens to the
 * host itself, so the glass button holding it sees the same element every render (a changed
 * `icon` would make the glass swap it for a new one, and nothing would play).
 */
export function PressIcon({ name, size = 22 }: { name: IconName; size?: number }) {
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
			<Icon name={name} size={size} play={presses} />
		</span>
	);
}
