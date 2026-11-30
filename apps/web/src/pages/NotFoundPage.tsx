import { Link } from "react-router";
import { PlaceholderPage } from "./PlaceholderPage";

export function NotFoundPage() {
  return (
    <>
      <PlaceholderPage title="Page not found" message="This page does not exist." />
      <Link to="/" className="mt-4 inline-block underline">
        Back to home
      </Link>
    </>
  );
}
