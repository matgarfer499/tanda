/** What a finished timer does besides saying "listo": a buzz and a short sound made in code. */

let context: AudioContext | undefined;

/**
 * Browsers only let a page make sound after a tap on it. Call this from the tap that starts a
 * timer; the alarm, much later, then plays.
 */
export function unlockAudio(): void {
	try {
		context ??= new AudioContext();
		// Rejects where there is no audio device: the buzz and the screen still tell.
		if (context.state === "suspended") context.resume().catch(() => {});
	} catch {
		// No WebAudio: the buzz and the screen still tell.
	}
}

/** Three short beeps. */
function beeps(audio: AudioContext) {
	const start = audio.currentTime + 0.02;
	for (const [index, pitch] of [880, 880, 1175].entries()) {
		const at = start + index * 0.22;
		const tone = audio.createOscillator();
		const gain = audio.createGain();
		tone.type = "sine";
		tone.frequency.value = pitch;
		gain.gain.setValueAtTime(0, at);
		gain.gain.linearRampToValueAtTime(0.25, at + 0.02);
		gain.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
		tone.connect(gain).connect(audio.destination);
		tone.start(at);
		tone.stop(at + 0.2);
	}
}

export function ring(): void {
	navigator.vibrate?.([220, 120, 220, 120, 420]);
	const audio = context;
	if (!audio) return;
	if (audio.state === "running") {
		beeps(audio);
		return;
	}
	// The phone suspends the sound while the app is in the background: a timer that ran out
	// meanwhile asks for it back, and stays silent only where the browser will not give it.
	audio.resume().then(
		() => beeps(audio),
		() => {},
	);
}
