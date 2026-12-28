// The graph in the sidebar: as many of the latest weeks as fit its width, and a line saying the year's total, or the
// day under the pointer.
import { IconButton, Tooltip } from "@earendil-works/elanor-react";
import { RefreshIcon, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { memo, type PointerEvent, useMemo, useState } from "react";
import { AllTimeRow } from "./all-time-row.tsx";
import { AtFoot } from "./at-foot.tsx";
import { type Day, Grass, Refresh, type Year } from "./contract.ts";
import styles from "./graph.module.css";
import { messages } from "./messages.ts";
import { Standings } from "./ranks.tsx";

const NUMBER = new Intl.NumberFormat("en-US");
/** A day's own date, whatever the reader's time zone. */
const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", weekday: "short", timeZone: "UTC" });

/** Nothing while it loads, and for people who aren't the Pi's owner. */
export function GrassSection() {
	const { t } = useMessages(messages);
	const hold = useHeld(Grass, {}, ["shown"]);
	if (hold.kind !== "ready") return null;
	const { shown } = hold.held.data;
	switch (shown.kind) {
		case "loading":
			return null;
		case "failed":
			return (
				<AtFoot>
					<p className={styles.note}>{t(shown.why)}</p>
				</AtFoot>
			);
		case "ready":
			return (
				<AtFoot>
					<Graph year={shown.year} />
					<Standings year={shown.year} />
					<AllTimeRow />
				</AtFoot>
			);
	}
}

export function Graph({ year }: { readonly year: Year }) {
	const { t } = useMessages(messages);
	const [day, setDay] = useState<Day>();
	const total = t("year", NUMBER.format(year.total));
	return (
		<div className={styles.graph} data-github-grass="">
			<div className={styles.head}>
				<span className={styles.line}>
					{day === undefined ? total : t("day", DATE.format(new Date(day.date)), NUMBER.format(day.count))}
				</span>
				<RefreshButton />
			</div>
			<a
				aria-label={`GitHub @${year.login}: ${total}`}
				className={styles.profile}
				href={`https://github.com/${year.login}`}
				onPointerLeave={() => setDay(undefined)}
				rel="noreferrer"
				target="_blank"
			>
				<Weeks onDay={setDay} weeks={year.weeks} />
			</a>
		</div>
	);
}

/** Reads everything again; its icon turns meanwhile. A refusal is its tooltip and its name until the next press. */
function RefreshButton() {
	const { t } = useMessages(messages);
	const hold = useHeld(Refresh, {}, []);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(held);
	const [missed, setMissed] = useState(false);
	if (held === undefined) return null;
	const label = action.error ?? t(missed ? "unreachable" : "refresh");
	const press = async () => {
		const answer = await action.run((ctx) => held.plain.now(ctx));
		if (answer.kind !== "busy") setMissed(answer.kind === "done" && !answer.value);
	};
	return (
		<Tooltip.Root>
			<Tooltip.Trigger
				render={
					<IconButton
						aria-busy={action.pending}
						aria-label={label}
						className={styles.refresh}
						data-github-refresh=""
						density="compact"
						hierarchy="tertiary"
						onClick={() => void press()}
						semantic={missed || action.error !== undefined ? "negative" : "neutral"}
					/>
				}
			>
				<RefreshIcon />
			</Tooltip.Trigger>
			<Tooltip.Portal>
				<Tooltip.Positioner side="top">
					<Tooltip.Popup>{label}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}

/** The newest week first: the grid runs from right to left and hides what doesn't fit its first row. */
const Weeks = memo(function Weeks({
	weeks,
	onDay,
}: {
	readonly weeks: Year["weeks"];
	readonly onDay: (day: Day | undefined) => void;
}) {
	const days = useMemo(() => new Map(weeks.flat().map((day) => [day.date, day])), [weeks]);
	const point = (event: PointerEvent<HTMLElement>) => {
		const { date } = (event.target as HTMLElement).dataset;
		// Between two days the last one stays.
		if (date !== undefined) onDay(days.get(date));
	};
	return (
		<span aria-hidden="true" className={styles.weeks} onPointerOver={point}>
			{weeks.toReversed().map((week) => (
				<span className={styles.week} key={week[0]?.date}>
					{week.map(({ date, level }) => (
						<span className={styles.day} data-date={date} data-level={level} key={date} />
					))}
				</span>
			))}
		</span>
	);
});
