"use client";
import Link from "next/link";
export default function ErrorPanel({
  reset,
  error,
}: {
  reset: () => void;
  error: Error & { digest?: string };
}) {
  return (
    <section className="card stack">
      <p className="eyebrow">WORKSPACE UNAVAILABLE</p>
      <h1>Couldn’t load this view</h1>
      <p>
        Check the workspace connection, database permissions and schema. No
        sample data was substituted.
      </p>
      {error.digest && <small>Support reference: {error.digest}</small>}
      <div className="row">
        <button className="button" onClick={reset}>
          Try again
        </button>
        <Link className="text-link" href="/">
          Back to dashboard
        </Link>
      </div>
    </section>
  );
}
