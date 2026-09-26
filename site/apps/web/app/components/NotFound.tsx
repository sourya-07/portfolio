import { Link } from "react-router";

export function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="work-page">
      <div className="overlay-in">
        <h1 className="h-xl">This page does not exist.</h1>
        <p className="not-found-back">
          <Link className="pill pill-ink" to="/">
            Back home <span className="dot"></span>
          </Link>
        </p>
      </div>
    </main>
  );
}
