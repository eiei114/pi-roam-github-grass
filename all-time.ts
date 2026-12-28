// The all-time rank's one reader for the whole Pi: once a day, stored with the ranks of the last month, so that the
// sidebar can say where it is going.
import {
	arr,
	type Ctx,
	EpochMs,
	epochNow,
	type FacetHost,
	int,
	method,
	nul,
	obj,
	type PiRoamPrincipal,
	sleep,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { readAllTime } from "./commit-history.ts";
import { AllTime, Seen } from "./contract.ts";
import { githubGrassPlugin } from "./plugin.ts";
import { Reader } from "./reader.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const KEPT = 31;

const Read = githubGrassPlugin.document("all-time", {
	schema: obj({
		login: str(),
		readAt: EpochMs,
		seen: union([Seen, nul()]),
		/** The rank of each day's last read, the oldest first. */
		history: arr(obj({ at: EpochMs, rank: int() })),
	}),
	version: 1,
	initial: () => ({ login: "", readAt: 0 as EpochMs, seen: null, history: [] }),
	persist: true,
	// One small value: a checkpoint each time keeps it a single row.
	checkpointWhen: () => true,
});

export const AllTimeReader = githubGrassPlugin.local("all-time-reader", {
	version: 1,
	params: {},
	members: {
		allTime: AllTime,
		/** Reads now, unless it did in the last hour. */
		refresh: method(),
	},
});

export function serveAllTime(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(AllTimeReader, (_params, self) => {
		const reader = self.get(Reader, {});
		const read = self.document(Read);
		/** Answers whether the site had the person's ranks. */
		const readNow = async (login: string, ctx: Ctx<PiRoamPrincipal>): Promise<boolean> => {
			const seen = await readAllTime(login, ctx.abortSignal);
			if (seen === undefined || ctx.abortSignal?.aborted) return false;
			const now = epochNow();
			const dayOf = (at: number) => Math.floor(at / DAY);
			await self.tx(async (tx) => {
				const draft = await tx.draft(read);
				const before = draft.login === login ? draft.history.filter(({ at }) => dayOf(at) < dayOf(now)) : [];
				draft.history = [...before, { at: now, rank: seen.rank }].slice(-KEPT);
				draft.login = login;
				draft.readAt = now;
				draft.seen = seen;
			}, ctx);
			return true;
		};
		/** How long the ranks read of `login` stay good for `kept`. */
		const left = (login: string, kept: number): number =>
			read.value.login === login ? read.value.readAt + kept - epochNow() : 0;
		self.onLive(async (ctx) => {
			while (!ctx.abortSignal?.aborted) {
				const shown = reader.shown.value;
				if (shown.kind !== "ready") {
					await sleep(MINUTE / 4, ctx);
					continue;
				}
				const { login } = shown.year;
				const rest = left(login, DAY);
				if (rest > 0) await sleep(Math.min(HOUR, rest), ctx);
				else if (!(await readNow(login, ctx))) await sleep(HOUR, ctx);
			}
		});
		return {
			allTime: self.derive([read], ([{ login, seen, history }]) => {
				const [first] = history;
				const last = history.at(-1);
				if (seen === null || first === undefined || last === undefined) return null;
				return { ...seen, login, gained: first.rank - last.rank, days: Math.round((last.at - first.at) / DAY) };
			}),
			refresh: async (ctx) => {
				const shown = reader.shown.value;
				if (shown.kind === "ready" && left(shown.year.login, HOUR) <= 0) await readNow(shown.year.login, ctx);
				return null;
			},
		};
	});
}
