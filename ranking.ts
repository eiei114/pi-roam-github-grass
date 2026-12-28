// The ranking's one counter for the whole Pi. GitHub allows about a minute of its own work per minute and account, and
// a count is much work: this asks for a few people at a time and rests twice as long as GitHub took, so the person's own
// `gh` keeps its room. What it counted is stored, and a restart goes on from there.
import {
	bool,
	type Ctx,
	EpochMs,
	epochNow,
	type FacetHost,
	int,
	invalid,
	method,
	obj,
	type PiRoamPrincipal,
	query,
	sleep,
	str,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { Country, Standing, type Year } from "./contract.ts";
import { homeOf } from "./countries.ts";
import { countsOf } from "./counts.ts";
import { dueOf, ladderOf, matters, type Person } from "./ladder.ts";
import { readLists, readPlaces, WORTH } from "./lists.ts";
import { githubGrassPlugin } from "./plugin.ts";
import { Reader } from "./reader.ts";

const TOGETHER = 2;
const MINUTE = 60_000;
/** After GitHub asked for a pause. */
const PAUSE_MS = 20 * MINUTE;
const LISTS_MS = 7 * 24 * 60 * MINUTE;

const People = githubGrassPlugin.table("people", {
	version: 1,
	columns: { login: str(), country: str(), count: int(), countedAt: EpochMs },
	key: ["login"],
});

const Listing = githubGrassPlugin.document("listing", {
	// `location`: what `home` was found by, a profile's location or a choice (`wishOf`); `readAt`: the world's lists.
	schema: obj({ home: str(), location: str(), readAt: EpochMs }),
	version: 1,
	initial: () => ({ home: "", location: "", readAt: 0 as EpochMs }),
	persist: true,
	// One small value: a checkpoint each time keeps it a single row.
	checkpointWhen: () => true,
});

const Choice = githubGrassPlugin.document("country", {
	schema: Country,
	version: 1,
	initial: () => ({ chosen: "", found: "", countries: [] }),
	persist: true,
	checkpointWhen: () => true,
});

const wishOf = (location: string, chosen: string): string => (chosen === "" ? location : `country: ${chosen}`);

export const Ranking = githubGrassPlugin.local("ranking", {
	version: 1,
	params: {},
	members: {
		standing: Standing,
		country: Country,
		/** As `Ranks` has it. */
		choose: method(obj({ country: str() }), bool()),
		/** Has the people the ladders show counted next. */
		refresh: method(),
	},
});

export function serveRanking(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Ranking, (_params, self) => {
		const reader = self.get(Reader, {});
		const table = self.table(People);
		const listing = self.document(Listing);
		const choice = self.document(Choice);
		const standing = self.writable<Standing>({ ladders: [], counting: null });
		const people = new Map<string, Person>();
		const loaded = Promise.withResolvers<void>();
		/** The people to count next, whenever they were counted. */
		const asked = new Set<string>();
		/** Those GitHub took too long for together. */
		const alone = new Set<string>();
		/** The places whose ranking shows. */
		const places = new Set<string>();
		let listsDue = 0;
		/** Ends the rest of a ranking with nobody due; `undefined` while it counts or rests from that. */
		let idle: AbortController | undefined;

		const store = async (rows: readonly Person[], gone: readonly string[], ctx: Ctx<PiRoamPrincipal>) => {
			await self.tx((tx) => {
				for (const row of rows) tx.put(table, { ...row, countedAt: row.countedAt as EpochMs });
				for (const login of gone) tx.delete(table, { login });
			}, ctx);
			for (const row of rows) {
				people.set(row.login, row);
				if (row.countedAt > 0) asked.delete(row.login);
			}
			for (const login of gone) {
				people.delete(login);
				asked.delete(login);
			}
		};

		/** Reads the lists for a new country, and all of them weekly; answers `false` where they can't be read. */
		const list = async ({ location }: Year, ctx: Ctx<PiRoamPrincipal>): Promise<boolean> => {
			const { chosen, countries } = choice.value;
			const wish = wishOf(location, chosen);
			const now = epochNow();
			const world = listing.value.readAt + LISTS_MS <= now;
			if (!world && listing.value.location === wish && countries.length > 0) return true;
			const all = await readPlaces(ctx.abortSignal);
			if (all === undefined) return false;
			const found = homeOf(location, all);
			const home = chosen === "" ? found : chosen;
			const listed = await readLists(all, home, world, ctx.abortSignal);
			if (listed === undefined || ctx.abortSignal?.aborted) return false;
			const before = listing.value.home;
			const rows = listed.map((each) => {
				const known = people.get(each.login);
				return known === undefined || known.countedAt === 0
					? { ...each, countedAt: 0 }
					: { ...known, country: each.country };
			});
			const kept = new Set(rows.map(({ login }) => login));
			// The country before was counted whole: only its people who matter for the world stay.
			const gone = [...people.values()].filter(
				({ login, country, count }) => before !== home && country === before && count < WORTH && !kept.has(login),
			);
			await store(
				rows,
				gone.map(({ login }) => login),
				ctx,
			);
			await self.tx(async (tx) => {
				const read = await tx.draft(listing);
				read.home = home;
				read.location = wish;
				if (world) read.readAt = now;
				const draft = await tx.draft(choice);
				draft.found = found;
				draft.countries = all.map(({ country }) => country.trim()).sort();
			}, ctx);
			return true;
		};

		const publish = (year: Year) => {
			const { home } = listing.value;
			const near = [...people.values()].filter((person) => matters(person, year) && person.login !== year.login);
			const shownAt = (home === "" ? [""] : [home, ""]).map((place) => {
				const here = place === "" ? near : near.filter(({ country }) => country === place);
				return { place, done: here.filter(({ countedAt }) => countedAt > 0).length, all: here.length };
			});
			// Newly listed people don't take a ranking away that shows.
			for (const { place, done, all } of shownAt) if (people.size > 0 && done === all) places.add(place);
			standing.set({
				ladders: shownAt
					.filter(({ place }) => places.has(place))
					.map(({ place }) => ladderOf(place, people.values(), year)),
				counting: people.size === 0 ? null : (shownAt.find(({ place }) => !places.has(place)) ?? null),
			});
		};

		self.onLive(async (ctx) => {
			for await (const row of table.rows(query(People), ctx)) people.set(row.login, row);
			loaded.resolve();

			/** Whether the last step asked GitHub, whose rest nothing ends. */
			let busy = false;

			/** One step; answers how long to rest after it. */
			const step = async (): Promise<number> => {
				busy = false;
				const shown = reader.shown.value;
				if (shown.kind !== "ready") return MINUTE / 4;
				const { year } = shown;
				const now = epochNow();
				if (listsDue <= now && !(await list(year, ctx))) listsDue = now + 60 * MINUTE;
				if (ctx.abortSignal?.aborted) return 0;
				const { home } = listing.value;
				const wanted = [...asked].flatMap((login) => people.get(login) ?? []);
				const due = [
					...wanted,
					...dueOf(people.values(), year, home, now).filter(({ login }) => !asked.has(login)),
				];
				const first = due[0];
				let rest = MINUTE;
				busy = first !== undefined;
				if (first !== undefined) {
					const together = alone.has(first.login)
						? [first]
						: due.filter(({ login }) => !alone.has(login)).slice(0, TOGETHER);
					const begun = epochNow();
					const answer = await countsOf(
						together.map(({ login }) => login),
						ctx.abortSignal,
					);
					if (ctx.abortSignal?.aborted) return 0;
					rest = Math.max(1000, 2 * (epochNow() - begun));
					if (answer.kind === "counted") {
						const { counts, gone } = answer;
						await store(
							together.flatMap((person) => {
								const count = counts.get(person.login);
								return count === undefined ? [] : [{ ...person, count, countedAt: now }];
							}),
							gone,
							ctx,
						);
						for (const { login } of together) {
							if (counts.has(login) || gone.includes(login)) alone.delete(login);
							else alone.add(login);
						}
					} else if (answer.kind === "heavy" && together.length > 1) {
						for (const { login } of together) alone.add(login);
					} else if (answer.kind === "heavy") {
						// An account GitHub can't count in time keeps the list's count.
						await store([{ ...first, countedAt: now }], [], ctx);
						alone.delete(first.login);
					} else rest = answer.kind === "busy" ? PAUSE_MS : 5 * MINUTE;
				}
				publish(year);
				return rest;
			};

			while (!ctx.abortSignal?.aborted) {
				const rest = await step();
				if (busy) await sleep(rest, ctx);
				else {
					idle = new AbortController();
					await sleep(rest, withAbortSignal(idle.signal, ctx)).catch(() => {});
					idle = undefined;
				}
			}
		});
		return {
			standing: self.derive([standing], ([now]) => now),
			country: self.derive([choice], ([now]) => now),
			choose: async ({ country }, ctx) => {
				if (country !== "" && !choice.value.countries.includes(country)) throw invalid("args", "no such country");
				await loaded.promise;
				await self.tx(async (tx) => {
					(await tx.draft(choice)).chosen = country;
				}, ctx);
				const shown = reader.shown.value;
				if (shown.kind !== "ready") return true;
				const read = await list(shown.year, ctx);
				publish(shown.year);
				listsDue = 0;
				idle?.abort();
				return read;
			},
			refresh: async () => {
				for (const { above, below } of standing.value.ladders)
					for (const { login } of [...above, ...below]) asked.add(login);
				idle?.abort();
				return null;
			},
		};
	});
}
