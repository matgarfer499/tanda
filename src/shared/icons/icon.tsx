import { type ForwardRefExoticComponent, type RefAttributes, useEffect, useRef } from "react";
import { ArchiveIcon } from "./lucide/archive.tsx";
import { BanIcon } from "./lucide/ban.tsx";
import { BellIcon } from "./lucide/bell.tsx";
import { BoxIcon } from "./lucide/box.tsx";
import { CalendarDaysIcon } from "./lucide/calendar-days.tsx";
import { CartIcon } from "./lucide/cart.tsx";
import { CheckIcon } from "./lucide/check.tsx";
import { ChevronDownIcon } from "./lucide/chevron-down.tsx";
import { ChevronLeftIcon } from "./lucide/chevron-left.tsx";
import { ChevronRightIcon } from "./lucide/chevron-right.tsx";
import { ClockIcon } from "./lucide/clock.tsx";
import { EyeIcon } from "./lucide/eye.tsx";
import { FrownIcon } from "./lucide/frown.tsx";
import { HeartIcon } from "./lucide/heart.tsx";
import { HomeIcon } from "./lucide/home.tsx";
import { PauseIcon } from "./lucide/pause.tsx";
import { PlayIcon } from "./lucide/play.tsx";
import { PlusIcon } from "./lucide/plus.tsx";
import { RefreshCWIcon } from "./lucide/refresh-cw.tsx";
import { SettingsIcon } from "./lucide/settings.tsx";
import { SmileIcon } from "./lucide/smile.tsx";
import { TimerIcon } from "./lucide/timer.tsx";
import { UsersIcon } from "./lucide/users.tsx";
import { XIcon } from "./lucide/x.tsx";
import {
	BulbIcon,
	CameraIcon,
	ChefHatIcon,
	ImagesIcon,
	MinusIcon,
	type OwnIconHandle,
	SwapIcon,
	TrashIcon,
	UtensilsIcon,
	WifiOffIcon,
} from "./own.tsx";

type IconComponent = ForwardRefExoticComponent<
	{
		size?: number;
		className?: string | undefined;
		"aria-hidden"?: "true" | undefined;
	} & RefAttributes<OwnIconHandle>
>;

const ICONS = {
	home: HomeIcon,
	calendar: CalendarDaysIcon,
	cart: CartIcon,
	pantry: ArchiveIcon,
	settings: SettingsIcon,
	clock: ClockIcon,
	box: BoxIcon,
	swap: SwapIcon,
	play: PlayIcon,
	pause: PauseIcon,
	check: CheckIcon,
	plus: PlusIcon,
	minus: MinusIcon,
	back: ChevronLeftIcon,
	next: ChevronRightIcon,
	down: ChevronDownIcon,
	close: XIcon,
	eye: EyeIcon,
	bulb: BulbIcon,
	"chef-hat": ChefHatIcon,
	camera: CameraIcon,
	images: ImagesIcon,
	loved: HeartIcon,
	liked: SmileIcon,
	disliked: FrownIcon,
	"never-again": BanIcon,
	"eat-out": UtensilsIcon,
	bell: BellIcon,
	offline: WifiOffIcon,
	refresh: RefreshCWIcon,
	trash: TrashIcon,
	timer: TimerIcon,
	users: UsersIcon,
} satisfies Record<string, IconComponent>;

export type IconName = keyof typeof ICONS;

/** How long an animation gets before the icon is put back to rest (the longest runs about 1 s). */
const REST_AFTER_MS = 1200;

/**
 * An animated UI icon. It plays once each time `play` changes (never on mount, never under
 * `prefers-reduced-motion`); it ignores hover, which on a phone would stick.
 */
export function Icon({
	name,
	size = 24,
	play,
	className,
}: {
	name: IconName;
	size?: number;
	play?: unknown;
	className?: string;
}) {
	const ref = useRef<OwnIconHandle>(null);
	const last = useRef(play);

	useEffect(() => {
		if (Object.is(last.current, play)) return;
		last.current = play;
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		ref.current?.startAnimation();
		const rest = setTimeout(() => ref.current?.stopAnimation(), REST_AFTER_MS);
		return () => clearTimeout(rest);
	}, [play]);

	const Glyph: IconComponent = ICONS[name];
	return (
		<Glyph
			ref={ref}
			size={size}
			className={className ? `inline-flex shrink-0 ${className}` : "inline-flex shrink-0"}
			aria-hidden="true"
		/>
	);
}
