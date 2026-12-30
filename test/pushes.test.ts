// A push touches a file, and the graph is read after it: once per delay from the last of several.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { watchPushes } from "../pushes.ts";

const root = mkdtempSync(join(tmpdir(), "grass-"));
after(() => rmSync(root, { recursive: true, force: true }));

/** The hook as the README gives it, its folder ours. */
const COMMAND =
	/hook\.github-grass\.command '(.*)'$/m.exec(readFileSync(new URL("../README.md", import.meta.url), "utf8"))?.[1] ??
	"";

function git(folder: string, state: string, ...args: readonly string[]): void {
	const env = {
		...process.env,
		XDG_STATE_HOME: state,
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
	};
	const config = ["user.name=a", "user.email=a@b", "hook.grass.event=pre-push", `hook.grass.command=${COMMAND}`];
	execFileSync("git", [...config.flatMap((each) => ["-c", each]), ...args], { cwd: folder, env, stdio: "ignore" });
}

const [major = 0, minor = 0] = (/(\d+)\.(\d+)/.exec(execFileSync("git", ["--version"], { encoding: "utf8" })) ?? [])
	.slice(1)
	.map(Number);
const skip = major > 2 || (major === 2 && minor >= 54) ? false : "git before 2.54 has no hooks in its configuration";

it("reads after a push, by the hook the README gives", { skip }, async (t) => {
	assert.match(COMMAND, /touch/);
	const state = join(root, "state");
	let read = 0;
	const watching = await watchPushes(() => read++, join(state, "pi-github-grass"), [50, 200]);
	// Closed after a failure too: an open watcher keeps the process.
	t.after(() => watching.close());
	// macOS can tell of the folder's own making late, which counts as a push.
	await sleep(600);
	read = 0;
	const folder = join(root, "repo");
	git(root, state, "init", "--bare", "far.git");
	git(root, state, "init", "repo");
	git(folder, state, "commit", "--allow-empty", "-m", "one");
	await sleep(300);
	assert.equal(read, 0, "a commit is no push");
	writeFileSync(join(folder, ".git/hooks/pre-push"), "#!/bin/sh\ntouch own-hook\n", { mode: 0o755 });
	git(folder, state, "push", "../far.git", "HEAD:main");
	for (const end = Date.now() + 5_000; read < 2 && Date.now() < end; ) await sleep(20);
	await sleep(300);
	assert.equal(read, 2);
	assert.ok(existsSync(join(folder, "own-hook")), "the repository's own hook runs too");
});

it("never stops a push, not even without its folder", { skip }, () => {
	const state = join(root, "no-such-folder");
	const folder = join(root, "repo");
	git(folder, state, "commit", "--allow-empty", "-m", "two");
	git(folder, state, "push", "../far.git", "HEAD:main");
	const heads = [folder, join(root, "far.git")].map((at) =>
		execFileSync("git", ["rev-parse", at === folder ? "HEAD" : "main"], { cwd: at, encoding: "utf8" }),
	);
	assert.equal(heads[0], heads[1]);
});
