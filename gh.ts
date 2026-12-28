// One GraphQL query by the GitHub CLI. `gh` also exits with an error for an answer that has some of its data, so what
// it printed comes first.
import { execFile } from "node:child_process";

export type Asked =
	| { readonly kind: "answered"; readonly answer: unknown }
	/** `busy`: GitHub asks for a pause. `heavy`: the query took GitHub too long. */
	| { readonly kind: "noGh" | "signedOut" | "busy" | "heavy" | "unreachable" };

export function askGitHub(query: string, signal: AbortSignal | undefined, program = "gh"): Promise<Asked> {
	return new Promise((resolve) => {
		execFile(
			program,
			["api", "graphql", "-f", `query=${query}`],
			{ signal, timeout: 30_000, env: { ...process.env, GH_PROMPT_DISABLED: "1", NO_COLOR: "1" } },
			(error, printed, said) => {
				const answer = answerOf(printed);
				if (answer !== undefined) return resolve({ kind: "answered", answer });
				resolve({ kind: whyOf(error?.code, `${printed}${said}`) });
			},
		);
	});
}

function answerOf(printed: string): unknown {
	try {
		const answer = JSON.parse(printed) as { readonly data?: unknown } | null;
		return typeof answer === "object" && answer?.data ? answer : undefined;
	} catch {
		return undefined;
	}
}

export function whyOf(code: unknown, said: string): Exclude<Asked["kind"], "answered"> {
	if (code === "ENOENT") return "noGh";
	// `gh` exits with 4 when it has no login.
	if (code === 4) return "signedOut";
	if (/rate limit|HTTP (403|429)/i.test(said)) return "busy";
	if (/HTTP 50[24]/.test(said)) return "heavy";
	return "unreachable";
}
