import { useState } from "react";
import { BUTTON, BUTTON_PRIMARY, Field, SELECT } from "../../../ui";
import { Workspace } from "../Workspace";
import { formatJson, minifyJson, validateJson, type JsonError } from "./logic";

type Action = "format" | "minify" | "validate";
type Indent = "2" | "4" | "tab";

const EXAMPLE = '{"name":"DevSpace","tags":["json","tools"],"active":true}';

const DONE: Record<Action, string> = { format: "Formatted", minify: "Minified", validate: "Valid JSON" };

const ACTIONS: { action: Action; label: string }[] = [
  { action: "format", label: "Format" },
  { action: "minify", label: "Minify" },
  { action: "validate", label: "Validate" },
];

function convert(text: string, action: Action, indent: Indent) {
  if (action === "minify") return minifyJson(text);
  if (action === "validate") return validateJson(text);
  return formatJson(text, indent === "tab" ? "tab" : indent === "4" ? 4 : 2);
}

function ErrorText({ error: { message, line, column, snippet } }: { error: JsonError }) {
  if (line === 0) return message;
  // A minified document is one huge line, so only the part around the error is shown.
  const start = Math.max(0, column - 41);
  const shown = snippet.slice(start, start + 80);
  const caret = `${shown.slice(0, column - 1 - start).replace(/[^\t]/g, " ")}^`;
  return (
    <>
      Line {line}, column {column}: {message}
      <span aria-hidden="true" className="block overflow-x-auto font-mono whitespace-pre">{`${shown}\n${caret}`}</span>
    </>
  );
}

export default function JsonFormatterTool() {
  const [text, setText] = useState("");
  const [indent, setIndent] = useState<Indent>("2");
  const [action, setAction] = useState<Action | null>(null);
  const done = action && text.trim() ? convert(text, action, indent) : null;
  // Validate only reports, in the status line.
  const result = done?.ok && action !== "validate" ? done.output : "";

  const edit = (value: string) => {
    setText(value);
    setAction(null);
  };

  return (
    <Workspace
      toolId="json-formatter"
      tall
      toolbar={
        <>
          {ACTIONS.map(({ action: value, label }) => (
            <button key={value} type="button" onClick={() => setAction(value)} className={value === "format" ? BUTTON_PRIMARY : BUTTON}>
              {label}
            </button>
          ))}
          <Field label="Indent">
            {(control) => (
              <select {...control} className={SELECT} value={indent} onChange={(event) => setIndent(event.target.value as Indent)}>
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
                <option value="tab">Tab</option>
              </select>
            )}
          </Field>
        </>
      }
      input={
        <Field label="JSON">
          {(control) => (
            <textarea {...control} rows={10} spellCheck={false} placeholder="Paste JSON here" value={text} onChange={(event) => edit(event.target.value)} />
          )}
        </Field>
      }
      output={
        <Field label="Result">{(control) => <textarea {...control} rows={10} readOnly value={result} />}</Field>
      }
      outputText={result}
      error={done && !done.ok ? <ErrorText error={done.error} /> : null}
      status={action && done?.ok ? DONE[action] : undefined}
      onRun={() => setAction("format")}
      onExample={() => edit(EXAMPLE)}
      onClear={() => edit("")}
      onReset={() => {
        edit("");
        setIndent("2");
      }}
    />
  );
}
