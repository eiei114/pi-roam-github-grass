// The all-time rank's row below the ranking: the rank, and where it is going once there is a week or so to compare with.
// Its popover has the rank of each kind of contribution and what the month under way will add.
import { useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { pageOf } from "./commit-history.ts";
import { type AllTime, AllTimeRank } from "./contract.ts";
import styles from "./graph.module.css";
import { messages } from "./messages.ts";
import { Row } from "./row.tsx";

const NUMBER = new Intl.NumberFormat("en-US");
const number = (count: number): string => NUMBER.format(count);
const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });

export function AllTimeRow() {
	const hold = useHeld(AllTimeRank, {}, ["allTime"]);
	const allTime = hold.kind === "ready" ? hold.held.data.allTime : null;
	return allTime === null ? null : <AllTimePlace allTime={allTime} />;
}

export function AllTimePlace({ allTime }: { readonly allTime: NonNullable<AllTime> }) {
	const { t } = useMessages(messages);
	const { login, rank, count, metrics, month, monthCount, gained, days } = allTime;
	const from = new Date(month);
	const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1));
	return (
		<Row
			data={{ "data-github-all-time": "" }}
			end={
				gained === 0 || days === 0
					? t("inAll", number(count))
					: t(gained > 0 ? "up" : "down", number(Math.abs(gained)), number(days))
			}
			name={t("allTime")}
			start={t("rankAllTime", number(rank))}
		>
			<ul className={styles.metrics}>
				<li className={styles.me}>
					<span>{t("together")}</span>
					<span>{number(count)}</span>
					<span>#{number(rank)}</span>
				</li>
				{metrics.map((each) => (
					<li key={each.metric}>
						<span>{t(each.metric)}</span>
						<span>{number(each.count)}</span>
						<span>#{number(each.rank)}</span>
					</li>
				))}
			</ul>
			{month === "" ? null : (
				<dl className={styles.chase}>
					<dt>{t("soFar", MONTH.format(from))}</dt>
					<dd>
						+{number(monthCount)}
						<small>{t("countsFrom", MONTH.format(next))}</small>
					</dd>
				</dl>
			)}
			<p className={styles.among}>
				<a href={pageOf(login)} rel="noreferrer" target="_blank">
					{t("lookedUp", "commit-history.com")}
				</a>
			</p>
		</Row>
	);
}
