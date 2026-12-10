import type { ReactNode } from "react";
/** Mirrors the `Utensil` of the contract, which does not export one yet: switch to it when it does. */
export type Utensil = "pot" | "pan" | "oven" | "air-fryer" | "microwave" | "thermomix" | "bowl";

import "./vessel.css";

/** Heat on the hob: 0 is no heat, 5 is full. */
export type HeatLevel = 0 | 1 | 2 | 3 | 4 | 5;

const WISPS = ["M38 20c-3-3 3-5 0-9", "M48 18c-3-3 3-6 0-10", "M58 20c-3-3 3-5 0-9"];

function Steam({ wisps = WISPS }: { wisps?: string[] }) {
	return (
		<g className="vessel-steam">
			{wisps.map((d) => (
				<path key={d} className="vessel-wisp" d={d} />
			))}
		</g>
	);
}

/** Three flames under a pot or pan; which ones burn and how tall follows `data-level`. */
const Fire = () => (
	<g>
		{[36, 48, 60].map((x) => (
			<g key={x} className="vessel-flame">
				<path className="vessel-flicker" d={`M${x} 71c-6-4-4-9 0-15 4 6 6 11 0 15z`} />
			</g>
		))}
	</g>
);

/** Each drawing takes `still` (no steam, fire or loops: list thumbnails) and gives back its parts. */
const DRAWINGS: Record<Utensil, (still: boolean) => ReactNode> = {
	pot: (still) => (
		<>
			{!still && <Steam />}
			<path d="M26 30h44v14a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8z" />
			<path d="M19 37h7M70 37h7" />
			<g className="vessel-lid">
				<path d="M22 30h52M44 25.5h8" />
			</g>
			{!still && <Fire />}
		</>
	),
	pan: (still) => (
		<>
			{!still && <Steam />}
			<path d="M22 40h44v3a9 9 0 0 1-9 9H31a9 9 0 0 1-9-9z" />
			<path d="M66 42h24" />
			{!still && <Fire />}
		</>
	),
	oven: (still) => (
		<>
			<rect x="20" y="8" width="56" height="58" rx="9" />
			<path d="M20 23h56M29 15.5h.01M37 15.5h.01M61 15.5h8" />
			<rect className="vessel-glow" x="29" y="31" width="38" height="26" rx="5" />
			{!still && (
				<g className="vessel-pulse">
					<rect x="29" y="31" width="38" height="26" rx="5" />
				</g>
			)}
			<path d="M33 48h30" />
		</>
	),
	"air-fryer": (still) => (
		<>
			{!still && <Steam />}
			<rect x="28" y="24" width="40" height="44" rx="12" />
			<path d="M28 46h40M42 57h12" />
			<g className={still ? undefined : "vessel-fan"}>
				<circle cx="48" cy="35" r="6.5" />
				<path d="M48 28.5v13M41.5 35h13" />
			</g>
		</>
	),
	microwave: (still) => (
		<>
			<rect x="14" y="16" width="68" height="42" rx="7" />
			<path d="M22 58v4M74 58v4" />
			<rect x="20" y="22" width="38" height="30" rx="4" />
			{!still && (
				<g className="vessel-pulse">
					<rect x="21" y="23" width="36" height="28" rx="3" />
				</g>
			)}
			<path d="M64 22v30" />
			<circle cx="73" cy="31" r="4" />
			<path d="M68.5 41h9M68.5 46h9" />
			<ellipse className={still ? undefined : "vessel-turntable"} cx="39" cy="48" rx="15" ry="3" />
			<path d="M32 42h14a7 5 0 0 1-14 0z" />
			{!still && (
				<g>
					{[28, 34].map((y) => (
						<path key={y} className="vessel-wave" d={`M30 ${y}q2.5-2.5 5 0t5 0t5 0`} />
					))}
				</g>
			)}
		</>
	),
	thermomix: (still) => (
		<>
			{!still && <Steam wisps={["M37 12c-2-2 2-4 0-7", "M59 12c-2-2 2-4 0-7"]} />}
			<rect x="22" y="52" width="52" height="14" rx="5" />
			<circle cx="62" cy="59" r="3.2" />
			<path d="M30 59h14" />
			<path d="M32 22l1 30h30l1-30" />
			<path d="M30 22v-3a2 2 0 0 1 2-2h32a2 2 0 0 1 2 2v3z" />
			<path d="M42 17v-3h12v3" />
			<path d="M31.5 28h-5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6" />
			<g className={still ? undefined : "vessel-blades"}>
				<path d="M38 46l10 2.5 10-4.5" />
			</g>
		</>
	),
	bowl: () => (
		<>
			<path d="M20 34h56a28 24 0 0 1-56 0z" />
			<path d="M40 60h16" />
		</>
	),
};

/**
 * A kitchen vessel drawn in line, alive: flames follow the hob `level`, steam rises, the oven
 * glows, the air-fryer fan, Thermomix blades and microwave plate turn, all only while `hot`.
 * `size` is the width; `still` drops steam, fire and every loop for small thumbnails. Decorative.
 */
export function Vessel({
	utensil,
	level = 0,
	hot = false,
	size = 96,
	still = false,
	className,
}: {
	utensil: Utensil;
	level?: HeatLevel;
	hot?: boolean;
	size?: number;
	still?: boolean;
	className?: string;
}) {
	const hob = utensil === "pot" || utensil === "pan";
	return (
		<svg
			aria-hidden="true"
			className={className ? `vessel-svg ${className}` : "vessel-svg"}
			data-hot={hot && !still ? "" : undefined}
			data-level={hob ? level : 0}
			fill="none"
			height={size * 0.75}
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth={size < 64 ? 3.6 : 2.4}
			viewBox="0 0 96 72"
			width={size}
			xmlns="http://www.w3.org/2000/svg"
		>
			{DRAWINGS[utensil](still)}
		</svg>
	);
}
