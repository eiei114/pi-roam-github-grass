// A few people's contributions of the last year, from GitHub.
import { type Asked, askGitHub } from "./gh.ts";

export type Counts =
	| { readonly kind: "counted"; readonly counts: ReadonlyMap<string, number>; readonly gone: readonly string[] }
	| Exclude<Asked, { kind: "answered" }>;

type Answer = {
	readonly data: Readonly<
		Record<
			string,
			{
				readonly contributionsCollection: {
					readonly contributionCalendar: { readonly totalContributions: number };
				} | null;
			} | null
		>
	>;
	readonly errors?: readonly { readonly type?: string; readonly path?: readonly unknown[] }[];
};

export async function countsOf(
	logins: readonly string[],
	signal: AbortSignal | undefined,
	ask: typeof askGitHub = askGitHub,
): Promise<Counts> {
	const users = logins.map(
		(login, at) =>
			`u${at}: user(login: ${JSON.stringify(login)}) { contributionsCollection { contributionCalendar { totalContributions } } }`,
	);
	const asked = await ask(`query { ${users.join(" ")} }`, signal);
	if (asked.kind !== "answered") return asked;
	const { data, errors = [] } = asked.answer as Answer;
	const missing = new Set(errors.filter(({ type }) => type === "NOT_FOUND").map(({ path }) => path?.[0]));
	const counts = new Map<string, number>();
	const gone: string[] = [];
	for (const [at, login] of logins.entries()) {
		const count = data[`u${at}`]?.contributionsCollection?.contributionCalendar.totalContributions;
		if (count !== undefined) counts.set(login, count);
		else if (missing.has(`u${at}`)) gone.push(login);
	}
	// Nobody counted, nobody gone: GitHub gave up on the query.
	return counts.size + gone.length === 0 ? { kind: "heavy" } : { kind: "counted", counts, gone };
}
