import { pageTitle } from "@/components/ui";

export default function PublicNotFound() {
  return (
    <>
      <h1 className={pageTitle}>Nothing public here.</h1>
      <p className="mt-3 max-w-prose text-muted">
        This profile or workout does not exist, or its owner keeps it private.
      </p>
    </>
  );
}
