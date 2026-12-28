// Pushes from this machine: a git hook in the person's own git configuration (README, "After a push") touches a file,
// and this reads the graph again once GitHub has had time to count.
import { watch } from "node:fs";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const FOLDER = join(process.env.XDG_STATE_HOME || join(homedir(), ".local/state"), "pi-github-grass");
/** The hook runs before the push, and GitHub counts some time after it. */
const DELAYS: readonly number[] = [30_000, 180_000];

export type Watching = { readonly close: () => void };

/** Calls `onPushed` after each of `delays` from the last push. Without its folder it watches nothing. */
export async function watchPushes(onPushed: () => void, folder = FOLDER, delays = DELAYS): Promise<Watching> {
	let timers: readonly NodeJS.Timeout[] = [];
	const forget = () => {
		for (const timer of timers) clearTimeout(timer);
	};
	try {
		await mkdir(folder, { recursive: true });
		const watcher = watch(folder, () => {
			forget();
			timers = delays.map((ms) => setTimeout(onPushed, ms));
		});
		watcher.on("error", () => watcher.close());
		return {
			close: () => {
				watcher.close();
				forget();
			},
		};
	} catch {
		return { close: forget };
	}
}
