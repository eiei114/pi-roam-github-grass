// The contribution calendar as the GitHub CLI answers it, for the account it is signed in to.
import type { Shown, Year } from "./contract.ts";
import { askGitHub } from "./gh.ts";

const QUERY = `query { viewer { login location contributionsCollection { contributionCalendar {
	totalContributions weeks { contributionDays { date contributionCount contributionLevel } }
} } } }`;

const LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];

type Answer = {
	readonly data: {
		readonly viewer: {
			readonly login: string;
			readonly location: string | null;
			readonly contributionsCollection: {
				readonly contributionCalendar: {
					readonly totalContributions: number;
					readonly weeks: readonly {
						readonly contributionDays: readonly {
							readonly date: string;
							readonly contributionCount: number;
							readonly contributionLevel: string;
						}[];
					}[];
				};
			};
		};
	};
};

/** Throws where it is another shape. */
export function yearOf(answer: unknown): Year {
	const { viewer } = (answer as Answer).data;
	const { totalContributions, weeks } = viewer.contributionsCollection.contributionCalendar;
	return {
		login: viewer.login,
		location: viewer.location ?? "",
		total: totalContributions,
		weeks: weeks.map(({ contributionDays }) =>
			contributionDays.map(({ date, contributionCount, contributionLevel }) => ({
				date,
				count: contributionCount,
				level: Math.max(0, LEVELS.indexOf(contributionLevel)),
			})),
		),
	};
}

/** Never rejects: what went wrong is in the answer. */
export async function readGrass(
	signal: AbortSignal | undefined,
	program?: string,
): Promise<Exclude<Shown, { kind: "loading" }>> {
	const asked = await askGitHub(QUERY, signal, program);
	if (asked.kind === "noGh" || asked.kind === "signedOut") return { kind: "failed", why: asked.kind };
	if (asked.kind !== "answered") return { kind: "failed", why: "unreachable" };
	try {
		return { kind: "ready", year: yearOf(asked.answer) };
	} catch {
		return { kind: "failed", why: "unreachable" };
	}
}
