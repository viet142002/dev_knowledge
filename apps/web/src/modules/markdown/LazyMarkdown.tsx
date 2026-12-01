import { Component, lazy, Suspense, type ComponentProps } from "react";
import { BUTTON } from "../../ui";
import type MarkdownRenderer from "./Markdown";

type Props = ComponentProps<typeof MarkdownRenderer>;

// Downloaded only where something is rendered.
const load = () => lazy(() => import("./Markdown"));
let Markdown = load();

/**
 * Keeps a failure of the renderer (a chunk that no longer downloads, nesting deep enough to overflow
 * the stack) from reaching the page's error screen, which would throw away an open editor.
 */
class Boundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onHeadings?.([]);
  }

  componentDidUpdate(previous: Props) {
    if (this.state.failed && previous.content !== this.props.content) this.setState({ failed: false });
  }

  retry = () => {
    // A lazy component remembers a failed download, so it takes a new one to try again.
    Markdown = load();
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) {
      return (
        <Suspense fallback={<p>Loading…</p>}>
          <Markdown {...this.props} />
        </Suspense>
      );
    }
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          This text could not be formatted, so it is shown as written.
        </p>
        <button type="button" onClick={this.retry} className={BUTTON}>
          Try again
        </button>
        <div className="break-words whitespace-pre-wrap">{this.props.content}</div>
      </div>
    );
  }
}

export function LazyMarkdown(props: Props) {
  return <Boundary {...props} />;
}
