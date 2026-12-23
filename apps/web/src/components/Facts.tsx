import { Fragment, type ReactNode } from "react";

/** One muted line of facts. A fact never breaks in the middle, and the dot stays with the fact before it. */
export function Facts({
  items,
  className = "",
}: {
  items: readonly (ReactNode | false | null | undefined)[];
  className?: string;
}) {
  const facts = items.filter((item) => item !== false && item !== null && item !== undefined);
  return (
    <p className={`text-muted ${className}`}>
      {facts.map((fact, index) => (
        <Fragment key={index}>
          <span className="whitespace-nowrap">
            {fact}
            {index < facts.length - 1 ? " ·" : null}
          </span>
          {index < facts.length - 1 ? " " : null}
        </Fragment>
      ))}
    </p>
  );
}
