// A row below the graph: a rank, at its end what goes with it, and more in a popover above it.
import { Popover, usePopup } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import styles from "./graph.module.css";

export function Row({
	name,
	start,
	end,
	data,
	children,
}: {
	/** The popover's name. */
	readonly name: string;
	readonly start: ReactNode;
	readonly end?: ReactNode;
	readonly data: Readonly<Record<`data-${string}`, string>>;
	readonly children: ReactNode;
}) {
	const popup = usePopup();
	return (
		<Popover.Root popup={popup}>
			<Popover.Trigger render={<button className={styles.rank} type="button" {...data} />}>
				<strong>{start}</strong>
				{end === undefined ? null : <span>{end}</span>}
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner align="start" side="top" sideOffset={4}>
					<Popover.Popup aria-label={name} className={styles.popup}>
						{children}
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}
