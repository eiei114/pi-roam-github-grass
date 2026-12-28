// What the page holds: the graph and the ranking, for the Pi's owners only (the count includes the private contributions
// of the account `gh` is signed in to).
import {
	arr,
	bool,
	int,
	lit,
	method,
	nul,
	obj,
	oneOf,
	Server,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { githubGrassPlugin } from "./plugin.ts";

/** A day: `level` is GitHub's own shade of it, 0 (none) to 4. */
export const Day = obj({ date: str(), count: int(), level: int() });
export type Day = Static<typeof Day>;

/** The last year, its weeks from Sunday, oldest first; `location` as the profile says it. */
export const Year = obj({ login: str(), location: str(), total: int(), weeks: arr(arr(Day)) });
export type Year = Static<typeof Year>;

export const Why = oneOf("noGh", "signedOut", "unreachable");
export type Why = Static<typeof Why>;

export const Shown = union([
	obj({ kind: lit("loading") }),
	obj({ kind: lit("failed"), why: Why }),
	obj({ kind: lit("ready"), year: Year }),
]);
export type Shown = Static<typeof Shown>;

export const Grass = githubGrassPlugin.remote("grass", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: { shown: Shown },
});

export const Rival = obj({ login: str(), count: int(), rank: int() });
export type Rival = Static<typeof Rival>;

/** Where the person stands among the `of` counted people of `place` (a country; `""`: the world). */
export const Ladder = obj({
	place: str(),
	rank: int(),
	of: int(),
	/** The next ones, the nearest first. */
	above: arr(Rival),
	below: arr(Rival),
});
export type Ladder = Static<typeof Ladder>;

/**
 * The ladders whose people are all counted, and how far the count is for the first place that is left (`""`: the world;
 * `null`: none is).
 */
export const Standing = obj({
	ladders: arr(Ladder),
	counting: union([obj({ place: str(), done: int(), all: int() }), nul()]),
});
export type Standing = Static<typeof Standing>;

/** The country of the first ladder: `chosen`, or else the one `found` in the profile's location (`""`: neither). */
export const Country = obj({ chosen: str(), found: str(), countries: arr(str()) });
export type Country = Static<typeof Country>;

export const Ranks = githubGrassPlugin.remote("ranks", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: { standing: Standing, country: Country },
	methods: {
		/** Chooses one of the `countries`, or `""` for the profile's own; answers whether its people could be read. */
		choose: method(obj({ country: str({ max: 100 }) }), bool()),
	},
});

export const Metric = oneOf("private", "prs", "commits", "issues", "reviews", "repos");
export type Metric = Static<typeof Metric>;

/**
 * The all-time counts and ranks commit-history.com has of someone; `rank` and `count` are of all metrics together. They
 * leave out the month under way: `monthCount` since `month`, its first day.
 */
const SEEN = {
	rank: int(),
	count: int(),
	metrics: arr(obj({ metric: Metric, rank: int(), count: int() })),
	month: str(),
	monthCount: int(),
};
export const Seen = obj(SEEN);
export type Seen = Static<typeof Seen>;

/** With the ranks `gained` over the last `days` (fewer than none: lost); `null` until it is read. */
export const AllTime = union([obj({ ...SEEN, login: str(), gained: int(), days: int() }), nul()]);
export type AllTime = Static<typeof AllTime>;

export const AllTimeRank = githubGrassPlugin.remote("all-time-rank", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: { allTime: AllTime },
});

/** The refresh button's. */
export const Refresh = githubGrassPlugin.remote("refresh", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		/** Reads everything shown again; answers whether GitHub gave the graph. The people around count a little later. */
		now: method(undefined, bool()),
	},
});
