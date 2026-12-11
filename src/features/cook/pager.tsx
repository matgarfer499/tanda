import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import {
	type ReactNode,
	startTransition,
	useDeferredValue,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

/** A swipe moves one page at most: the page is the unit, as in a book. */
const SWIPE_VELOCITY = 0.18;
const SWIPE_SHARE = 0.3;

/**
 * Pages side by side that the finger moves 1:1. On release the page the gesture was heading for
 * is chosen from where it would stop (distance plus a share of its velocity) and a spring, seeded
 * with the finger's own velocity, carries it there; a short drag springs back. Past either end
 * the pages resist, and a touch on the moving pages catches them: nothing locks while it settles.
 * Vertical scrolling inside a page stays the browser's (`touch-action: pan-y`).
 */
export function Pager({
	index,
	ids,
	onChange,
	label,
	page,
}: {
	index: number;
	/** One stable id per page. */
	ids: string[];
	onChange: (index: number) => void;
	label: (index: number) => string;
	/** What page `i` holds. `near` is false for pages far from the one on show: leave them light. */
	page: (i: number, near: boolean) => ReactNode;
}) {
	const count = ids.length;
	// Which pages are drawn in full follows a beat behind, in slices: the page arrived at was
	// already whole, and filling in its neighbour must not hold up the frame the slide starts on.
	const around = useDeferredValue(index);
	const reduce = useReducedMotion();
	const box = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	const x = useMotionValue(0);
	/** The page a release has already sent the spring to: its change of `index` must not restart it. */
	const heading = useRef<number | null>(null);
	const dragged = useRef(false);
	const placed = useRef(false);

	useLayoutEffect(() => {
		const element = box.current;
		if (!element) return;
		const measure = () => setWidth(element.clientWidth);
		measure();
		const watch = new ResizeObserver(measure);
		watch.observe(element);
		return () => watch.disconnect();
	}, []);

	const settle = (target: number, velocity: number) => {
		// A jump of several pages (a timer's chip) starts one page short, so it still reads as a slide.
		const from = x.get();
		if (Math.abs(from - target) > width * 1.5) x.jump(target + Math.sign(from - target) * width);
		return animate(
			x,
			target,
			reduce
				? { duration: 0.01 }
				: { type: "spring", duration: 0.42, bounce: velocity ? 0.18 : 0.08, velocity },
		);
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: `settle` is a closure over these same values
	useEffect(() => {
		if (!width) return;
		const target = -index * width;
		if (!placed.current) {
			placed.current = true;
			x.jump(target);
			return;
		}
		if (heading.current === index) {
			heading.current = null;
			return;
		}
		const controls = settle(target, 0);
		return () => controls.stop();
	}, [index, width]);

	return (
		<div className="relative min-h-0 flex-1 overflow-hidden" ref={box}>
			<motion.div
				className="flex h-full"
				drag="x"
				dragConstraints={{ left: -(count - 1) * width, right: 0 }}
				dragElastic={0.2}
				dragMomentum={false}
				onClickCapture={(event) => {
					// A drag that ends on a control must not press it.
					if (dragged.current) {
						event.stopPropagation();
						event.preventDefault();
					}
				}}
				onDragEnd={(_event, { offset, velocity }) => {
					const projected = offset.x + velocity.x * SWIPE_VELOCITY;
					const step = Math.abs(projected) > width * SWIPE_SHARE ? (projected < 0 ? 1 : -1) : 0;
					const next = Math.min(count - 1, Math.max(0, index + step));
					if (next === index) settle(-index * width, velocity.x);
					else {
						// The slide starts now, with the finger's speed; the page's own content (a render
						// of the whole step) follows as a transition, rendered in slices between frames.
						heading.current = next;
						settle(-next * width, velocity.x);
						setTimeout(() => startTransition(() => onChange(next)));
					}
				}}
				onDragStart={() => {
					dragged.current = true;
				}}
				onPointerDownCapture={() => {
					dragged.current = false;
				}}
				style={{ x }}
			>
				{ids.map((id, i) => (
					<section
						aria-hidden={i === index ? undefined : true}
						aria-label={label(i)}
						aria-roledescription="página"
						className="h-full w-full shrink-0 overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,transparent,#000_0.9rem)]"
						inert={i !== index}
						key={id}
						style={{
							opacity: reduce && i !== index ? 0 : 1,
							transition: reduce ? "opacity 0.2s" : undefined,
						}}
					>
						{page(i, Math.abs(i - index) <= 1 || Math.abs(i - around) <= 1)}
					</section>
				))}
			</motion.div>
		</div>
	);
}
