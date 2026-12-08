import { useState } from "react";
import { BUTTON, Field, SELECT, SELECTED } from "../../../ui";
import { capped } from "../inputLimit";
import { Workspace } from "../Workspace";
import { decodeUrl, encodeUrl, type UrlMode } from "./logic";

type Direction = "encode" | "decode";

function convert(text: string, mode: UrlMode, direction: Direction): { result: string; error?: string } {
  try {
    return { result: (direction === "encode" ? encodeUrl : decodeUrl)(text, mode) };
  } catch (error) {
    return { result: "", error: (error as Error).message };
  }
}

export default function UrlCodecTool() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<UrlMode>("component");
  const [direction, setDirection] = useState<Direction>("encode");
  const { result, error } = capped(text, () => convert(text, mode, direction));

  return (
    <Workspace
      toolId="url-codec"
      toolbar={
        <>
          {(["encode", "decode"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={direction === value}
              onClick={() => setDirection(value)}
              className={direction === value ? `${BUTTON} ${SELECTED}` : BUTTON}
            >
              {value === "encode" ? "Encode" : "Decode"}
            </button>
          ))}
          <Field label="Mode">
            {(control) => (
              <select {...control} className={SELECT} value={mode} onChange={(event) => setMode(event.target.value as UrlMode)}>
                <option value="component">Component</option>
                <option value="full">Full URL</option>
              </select>
            )}
          </Field>
        </>
      }
      input={
        <Field label="Text">
          {(control) => (
            <textarea {...control} rows={10} spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />
          )}
        </Field>
      }
      output={
        <Field label="Result">{(control) => <textarea {...control} rows={10} readOnly value={result} />}</Field>
      }
      outputText={result}
      error={error}
      onClear={() => setText("")}
      onReset={() => {
        setText("");
        setMode("component");
        setDirection("encode");
      }}
    />
  );
}
