export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-alt font-semibold"
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
