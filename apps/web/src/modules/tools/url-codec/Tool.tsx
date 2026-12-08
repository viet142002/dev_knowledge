import { useState } from "react";
import { Field, SELECT } from "../../../ui";
import { capped } from "../inputLimit";
import { Segmented } from "../Segmented";
import { Workspace } from "../Workspace";
import { decodeUrl, encodeUrl, type UrlMode } from "./logic";

type Direction = "encode" | "decode";
const DIRECTIONS = [
  { value: "encode", label: "Encode" },
  { value: "decode", label: "Decode" },
] as const;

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
      tall
      toolbar={
        <>
          <Segmented label="Direction" value={direction} options={DIRECTIONS} onChange={setDirection} />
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
            <textarea {...control} rows={10} spellCheck={false} placeholder={direction === "encode" ? "Text to encode" : "Text to decode"} value={text} onChange={(event) => setText(event.target.value)} />
          )}
        </Field>
      }
      output={
        <Field label="Result">{(control) => <textarea {...control} rows={10} readOnly value={result} />}</Field>
      }
      outputText={result}
      error={error}
      onExample={() => setText(direction === "encode" ? "name=Dev Space&lang=vi" : "Dev%20Space")}
      onClear={() => setText("")}
      onReset={() => {
        setText("");
        setMode("component");
        setDirection("encode");
      }}
    />
  );
}
