// The person's all-time counts and ranks, as their own page on commit-history.com has them. The site has no API: this
// reads the data its page starts with, and answers nothing where that looks different.
import type { Metric, Seen } from "./contract.ts";

/** Each metric by the site's names for its rank, its total and its count of the month under way. */
const METRICS: readonly (readonly [Metric, rank: string, total: string, month: string])[] = [
	["private", "private", "totalRestricted", "restricted"],
	["prs", "prs", "totalPullRequests", "pullRequests"],
	["commits", "public", "total", "commits"],
	["issues", "issues", "totalIssues", "issues"],
	["reviews", "reviews", "totalReviews", "reviews"],
	["repos", "repos", "totalRepos", "repos"],
];

export const pageOf = (login: string): string => `https://commit-history.com/${login}?metric=total`;

export function seenOf(page: string): Seen | undefined {
	const ranks = numbersOf(/\branks:[^{}]*\{([^{}]*)\}/.exec(page)?.[1]);
	const totals = numbersOf(/[,{](total:\d+,totalRestricted:[^{}]*?),inProgress:/.exec(page)?.[1]);
	const underWay = /\binProgress:[^{}]*\{date:"(\d{4}-\d\d-\d\d)"[^{}]*\{([^{}]*)\}/.exec(page);
	const month = numbersOf(underWay?.[2]);
	const rank = ranks.get("total");
	if (rank === undefined || totals.size === 0) return undefined;
	const metrics = METRICS.flatMap(([metric, ranked, total]) => {
		const [place, count] = [ranks.get(ranked), totals.get(total)];
		return place === undefined || count === undefined ? [] : [{ metric, rank: place, count }];
	});
	return {
		rank,
		count: metrics.reduce((all, { count }) => all + count, 0),
		metrics,
		month: underWay?.[1] ?? "",
		monthCount: METRICS.reduce((all, [, , , name]) => all + (month.get(name) ?? 0), 0),
	};
}

function numbersOf(fields: string | undefined): ReadonlyMap<string, number> {
	return new Map([...(fields ?? "").matchAll(/(\w+):(\d+)/g)].map(([, name = "", count]) => [name, Number(count)]));
}

export async function readAllTime(login: string, signal: AbortSignal | undefined): Promise<Seen | undefined> {
	try {
		const timeout = AbortSignal.timeout(60_000);
		const answer = await fetch(pageOf(login), {
			headers: { "user-agent": "pi-roam-github-grass (+https://github.com/eiei114/pi-roam-github-grass)" },
			signal: signal === undefined ? timeout : AbortSignal.any([signal, timeout]),
		});
		return answer.ok ? seenOf(await answer.text()) : undefined;
	} catch {
		return undefined;
	}
}
