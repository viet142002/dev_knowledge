import { Component, lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from "react";
import { useParams } from "react-router";
import { usePageHeader } from "../../layout/pageHeader";
import { NotFoundPage } from "../../pages/NotFoundPage";
import { BUTTON, Loading } from "../../ui";
import { toolBySlug, type ToolEntry } from "./registry";
import { useToolPrefs } from "./useToolPrefs";

// One per tool: a new lazy() on every render would remount the tool and lose what was typed.
const components = new Map<string, LazyExoticComponent<ComponentType>>();

function componentFor({ slug, load }: ToolEntry) {
  let component = components.get(slug);
  if (!component) components.set(slug, (component = lazy(load)));
  return component;
}

/** Keeps a tool that fails (a chunk that no longer downloads, a crash) from taking the layout with it. */
class Boundary extends Component<{ entry: ToolEntry }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  retry = () => {
    // A lazy component remembers a failed download, so it takes a new one to try again.
    components.delete(this.props.entry.slug);
    this.setState({ failed: false });
  };

  render() {
    if (this.state.failed) {
      return (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-danger">
            This tool could not be loaded. Check your connection and try again.
          </p>
          <button type="button" onClick={this.retry} className={BUTTON}>
            Retry
          </button>
        </div>
      );
    }
    const Tool = componentFor(this.props.entry);
    return (
      <Suspense fallback={<Loading />}>
        <Tool />
      </Suspense>
    );
  }
}

export function ToolPage() {
  const { slug = "" } = useParams();
  const found = toolBySlug(slug);
  const entry = found?.status === "available" ? found : undefined;
  const { touch } = useToolPrefs();
  useEffect(() => {
    if (entry) touch(entry.id);
  }, [entry?.id]);

  const title = entry?.name ?? "Page not found";
  usePageHeader({
    crumbs: [
      { title: "Developer Tools", to: "/tools" },
      { title, to: `/tools/${slug}` },
    ],
    documentTitle: title,
  });

  return entry ? <Boundary key={entry.slug} entry={entry} /> : <NotFoundPage />;
}
