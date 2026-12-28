// Draws its children right above the sidebar's foot (or the phone drawer's), which doesn't scroll. The coding app has no
// place for that: a plugin can only replace the whole foot, and would then miss what Pi Roam adds to it later. So
// this finds the foot by its mark; without one the children stay where they are placed.
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./graph.module.css";

export function AtFoot({ children }: { readonly children: ReactNode }) {
	const here = useRef<HTMLSpanElement>(null);
	const [place, setPlace] = useState<HTMLElement>();
	useLayoutEffect(() => {
		const foot = here.current
			?.closest("[data-coding-sidebar], [data-coding-drawer-kept]")
			?.querySelector("[data-coding-rail-foot]");
		if (foot === null || foot === undefined) return;
		const made = document.createElement("div");
		foot.before(made);
		setPlace(made);
		return () => {
			made.remove();
			setPlace(undefined);
		};
	}, []);
	return (
		<>
			<span hidden ref={here} />
			{place === undefined
				? children
				: createPortal(
						<div className={styles.atFoot} data-github-grass-foot="">
							{children}
						</div>,
						place,
					)}
		</>
	);
}
