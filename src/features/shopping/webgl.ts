let cached: boolean | undefined;

/**
 * Whether the kit can draw its Checkbox and Switch. They are canvases of WebGL2 and are
 * invisible without it, so a screen using them draws its own stand-in when this is false.
 */
export function hasWebGL2(): boolean {
	if (cached === undefined) {
		try {
			const gl = document.createElement("canvas").getContext("webgl2");
			cached = gl !== null;
			gl?.getExtension("WEBGL_lose_context")?.loseContext();
		} catch {
			cached = false;
		}
	}
	return cached;
}
