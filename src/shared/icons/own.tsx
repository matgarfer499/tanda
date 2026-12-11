/**
 * Icons lucide-animated lacks, drawn in its style: 24×24 viewBox, stroke 2, round caps and joins,
 * `currentColor`, the same `startAnimation` / `stopAnimation` handle and the same wrapper div.
 * Geometry is Lucide's (ISC); the Motion animations are ours.
 */
import { motion, useAnimation, type Variants } from "motion/react";
import {
	forwardRef,
	type HTMLAttributes,
	type ReactNode,
	useCallback,
	useImperativeHandle,
	useRef,
} from "react";
import { cn } from "./lucide/cn.ts";

export interface OwnIconHandle {
	startAnimation: () => void;
	stopAnimation: () => void;
}

interface OwnIconProps extends HTMLAttributes<HTMLDivElement> {
	size?: number;
}

/** `normal` is the resting pose, `animate` plays once. */
function createIcon(name: string, draw: (controls: ReturnType<typeof useAnimation>) => ReactNode) {
	// biome-ignore lint/correctness/noComponentHookFactories: called once per icon at module level
	const Component = forwardRef<OwnIconHandle, OwnIconProps>(
		({ onMouseEnter, onMouseLeave, className, size = 28, ...props }, ref) => {
			const controls = useAnimation();
			const controlled = useRef(false);

			useImperativeHandle(ref, () => {
				controlled.current = true;
				return {
					startAnimation: () => controls.start("animate"),
					stopAnimation: () => controls.start("normal"),
				};
			});

			const enter = useCallback(
				(e: React.MouseEvent<HTMLDivElement>) => {
					if (controlled.current) onMouseEnter?.(e);
					else controls.start("animate");
				},
				[controls, onMouseEnter],
			);
			const leave = useCallback(
				(e: React.MouseEvent<HTMLDivElement>) => {
					if (controlled.current) onMouseLeave?.(e);
					else controls.start("normal");
				},
				[controls, onMouseLeave],
			);

			return (
				// biome-ignore lint/a11y/noStaticElementInteractions: hover is the standalone fallback, as in lucide-animated
				<div className={cn(className)} onMouseEnter={enter} onMouseLeave={leave} {...props}>
					<svg
						aria-hidden="true"
						fill="none"
						height={size}
						stroke="currentColor"
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeWidth="2"
						viewBox="0 0 24 24"
						width={size}
						xmlns="http://www.w3.org/2000/svg"
					>
						{draw(controls)}
					</svg>
				</div>
			);
		},
	);
	Component.displayName = name;
	return Component;
}

const SPRING = { type: "spring", stiffness: 420, damping: 14 } as const;

/** Draws the path again from nothing. */
const DRAW: Variants = {
	normal: { pathLength: 1, opacity: 1 },
	animate: { pathLength: [0, 1], opacity: [0, 1], transition: { duration: 0.45 } },
};

/** The shape pops out and settles back. */
const POP: Variants = {
	normal: { scale: 1, rotate: 0 },
	animate: {
		scale: [1, 1.18, 1],
		rotate: [0, -8, 6, 0],
		transition: { duration: 0.5, ease: "easeInOut" },
	},
};

export const MinusIcon = createIcon("MinusIcon", (controls) => (
	<motion.path animate={controls} d="M5 12h14" initial="normal" variants={DRAW} />
));

export const SwapIcon = createIcon("SwapIcon", (controls) => (
	<>
		<motion.g
			animate={controls}
			initial="normal"
			variants={{
				normal: { x: 0 },
				animate: { x: [0, 3, 0], transition: { duration: 0.45, ease: "easeInOut" } },
			}}
		>
			<path d="M8 3 4 7l4 4" />
			<path d="M4 7h16" />
		</motion.g>
		<motion.g
			animate={controls}
			initial="normal"
			variants={{
				normal: { x: 0 },
				animate: { x: [0, -3, 0], transition: { duration: 0.45, ease: "easeInOut" } },
			}}
		>
			<path d="m16 21 4-4-4-4" />
			<path d="M20 17H4" />
		</motion.g>
	</>
));

export const BulbIcon = createIcon("BulbIcon", (controls) => (
	<>
		<motion.path
			animate={controls}
			d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"
			initial="normal"
			style={{ transformOrigin: "12px 10px" }}
			variants={POP}
		/>
		<path d="M9 18h6" />
		<path d="M10 22h4" />
	</>
));

export const ChefHatIcon = createIcon("ChefHatIcon", (controls) => (
	<>
		<motion.path
			animate={controls}
			d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"
			initial="normal"
			variants={{
				normal: { y: 0 },
				animate: { y: [0, -3, 0], transition: { ...SPRING, duration: 0.5 } },
			}}
		/>
		<path d="M6 17h12" />
	</>
));

export const CameraIcon = createIcon("CameraIcon", (controls) => (
	<>
		<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" />
		<motion.circle
			animate={controls}
			cx="12"
			cy="13"
			initial="normal"
			r="3"
			style={{ transformOrigin: "12px 13px" }}
			variants={{
				normal: { scale: 1 },
				animate: { scale: [1, 0.5, 1.15, 1], transition: { duration: 0.45 } },
			}}
		/>
	</>
));

/** The photo library: the front picture lifts off the pile. */
export const ImagesIcon = createIcon("ImagesIcon", (controls) => (
	<>
		<path d="M18 22H4a2 2 0 0 1-2-2V6" />
		<motion.g
			animate={controls}
			initial="normal"
			variants={{
				normal: { x: 0, y: 0 },
				animate: { x: [0, 1.5, 0], y: [0, -1.5, 0], transition: { duration: 0.45 } },
			}}
		>
			<path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18" />
			<circle cx="12" cy="8" r="2" />
			<rect width="16" height="16" x="6" y="2" rx="2" />
		</motion.g>
	</>
));

export const UtensilsIcon = createIcon("UtensilsIcon", (controls) => (
	<motion.g
		animate={controls}
		initial="normal"
		style={{ transformOrigin: "12px 22px" }}
		variants={{
			normal: { rotate: 0 },
			animate: { rotate: [0, -8, 8, -4, 0], transition: { duration: 0.55 } },
		}}
	>
		<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
		<path d="M7 2v20" />
		<path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
	</motion.g>
));

export const WifiOffIcon = createIcon("WifiOffIcon", (controls) => (
	<>
		<path d="M12 20h.01" />
		<path d="M8.5 16.429a5 5 0 0 1 7 0" />
		<path d="M5 12.859a10 10 0 0 1 5.17-2.69" />
		<path d="M19 12.859a10 10 0 0 0-2.007-1.523" />
		<path d="M2 8.82a15 15 0 0 1 4.177-2.643" />
		<path d="M22 8.82a15 15 0 0 0-11.288-3.764" />
		<motion.path animate={controls} d="m2 2 20 20" initial="normal" variants={DRAW} />
	</>
));

export const TrashIcon = createIcon("TrashIcon", (controls) => (
	<>
		<motion.g
			animate={controls}
			initial="normal"
			style={{ transformOrigin: "20px 6px" }}
			variants={{
				normal: { y: 0, rotate: 0 },
				animate: { y: [0, -2, 0], rotate: [0, -12, 0], transition: { duration: 0.5 } },
			}}
		>
			<path d="M3 6h18" />
			<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
		</motion.g>
		<path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
		<path d="M10 11v6" />
		<path d="M14 11v6" />
	</>
));
