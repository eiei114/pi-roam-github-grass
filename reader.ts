// The graph's one reader for the whole Pi: every 15 minutes, after a push from this machine, and when asked.
import { bool, type FacetHost, method, type PiRoamPrincipal, sleep } from "@earendil-works/pi-roam/v1";
import { Shown } from "./contract.ts";
import { githubGrassPlugin } from "./plugin.ts";
import { watchPushes } from "./pushes.ts";
import { readGrass } from "./read.ts";

const REFRESH_MS = 15 * 60_000;
const RETRY_MS = 60_000;

export const Reader = githubGrassPlugin.local("reader", {
	version: 1,
	params: {},
	members: {
		shown: Shown,
		/** Reads now; answers whether GitHub did. */
		refresh: method(undefined, bool()),
	},
});

export function serveReader(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Reader, (_params, self) => {
		const last = self.writable<Shown>({ kind: "loading" });
		const read = async (signal: AbortSignal | undefined): Promise<boolean> => {
			const answer = await readGrass(signal);
			if (signal?.aborted) return false;
			// A graph read before stays while GitHub can't be reached.
			if (answer.kind === "ready" || last.value.kind !== "ready") last.set(answer);
			return answer.kind === "ready";
		};
		self.onLive(async (ctx) => {
			while (!ctx.abortSignal?.aborted) await sleep((await read(ctx.abortSignal)) ? REFRESH_MS : RETRY_MS, ctx);
		});
		self.open(
			async () => {
				const ended = new AbortController();
				return { ended, pushes: await watchPushes(() => void read(ended.signal)) };
			},
			({ ended, pushes }) => {
				ended.abort();
				pushes.close();
			},
		);
		return { shown: self.derive([last], ([shown]) => shown), refresh: (ctx) => read(ctx.abortSignal) };
	});
}
