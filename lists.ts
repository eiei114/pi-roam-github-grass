// Whom to count: GitHub has no ranking of its own, so the people come from two public lists by country. Both ask for a
// number of followers, and their counts are weeks or months old: only the names are used, and a count until GitHub's.
import type { Place } from "./countries.ts";
import type { Person } from "./ladder.ts";

const TOP_USERS = "https://raw.githubusercontent.com/gayanvoice/top-github-users/main";
const COMMITTERS = "https://committers.top/rank_only";

/** Outside the person's country, the list's count worth asking GitHub about. */
export const WORTH = 10_000;
const LOGIN = /^[a-z\d][a-z\d_-]*$/i;

export type Listed = Omit<Person, "countedAt">;

/** The countries that have a list; `undefined` where they can't be read. */
export async function readPlaces(signal: AbortSignal | undefined): Promise<readonly Place[] | undefined> {
	const config = await get(`${TOP_USERS}/config.json`, signal);
	const places = (config as { readonly locations?: unknown } | undefined)?.locations;
	return Array.isArray(places) && places.length > 0 ? (places as readonly Place[]) : undefined;
}

/** The people of `home`, and with `world` those worth counting elsewhere; `undefined` where no list can be read. */
export async function readLists(
	places: readonly Place[],
	home: string,
	world: boolean,
	signal: AbortSignal | undefined,
): Promise<readonly Listed[] | undefined> {
	const people = new Map<string, Listed>();
	const wanted = places.filter(({ country }) => world || country.trim() === home);
	let read = wanted.length === 0;
	for (const place of wanted) {
		const country = place.country.trim();
		const listed = await get(`${TOP_USERS}/cache/${encodeURIComponent(fileOf(place.country))}.json`, signal);
		if (!Array.isArray(listed)) continue;
		read = true;
		for (const { login, publicContributions, privateContributions } of listed as readonly Record<string, unknown>[]) {
			const count = Number(publicContributions) + Number(privateContributions);
			if (typeof login !== "string" || !LOGIN.test(login) || !Number.isSafeInteger(count)) continue;
			// Someone in two countries' lists stays in the person's own.
			if (country === home || (count >= WORTH && people.get(login)?.country !== home))
				people.set(login, { login, country, count });
		}
	}
	const more = home === "" ? undefined : await get(`${COMMITTERS}/${fileOf(home)}.json`, signal);
	for (const [name, logins] of Object.entries(more ?? {})) {
		if (!name.startsWith("user") || !Array.isArray(logins)) continue;
		read = true;
		for (const login of logins)
			if (typeof login === "string" && LOGIN.test(login) && people.get(login)?.country !== home)
				people.set(login, { login, country: home, count: people.get(login)?.count ?? 0 });
	}
	return read ? [...people.values()] : undefined;
}

const fileOf = (country: string): string => country.replaceAll(" ", "_");

async function get(url: string, signal: AbortSignal | undefined): Promise<object | undefined> {
	try {
		const timeout = AbortSignal.timeout(60_000);
		const answer = await fetch(url, { signal: signal === undefined ? timeout : AbortSignal.any([signal, timeout]) });
		return answer.ok ? ((await answer.json()) as object) : undefined;
	} catch {
		return undefined;
	}
}
