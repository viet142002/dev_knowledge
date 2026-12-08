import { useState } from "react";
import { Field, SELECT } from "../../../ui";
import { decodeBase64, encodeBase64 } from "../encoding";
import { capped } from "../inputLimit";
import { Workspace } from "../Workspace";

type Mode = "encode" | "decode";

function convert(text: string, mode: Mode, urlSafe: boolean): { result: string; error?: string } {
  if (mode === "encode") return { result: encodeBase64(text, urlSafe) };
  try {
    return { result: decodeBase64(text) };
  } catch (error) {
    return { result: "", error: (error as Error).message };
  }
}

export default function Base64Tool() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("encode");
  const [urlSafe, setUrlSafe] = useState(false);
  const { result, error } = capped(text, () => convert(text, mode, urlSafe));

  return (
    <Workspace
      toolId="base64"
      toolbar={
        <>
          <Field label="Mode">
            {(control) => (
              <select {...control} className={SELECT} value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
                <option value="encode">Encode</option>
                <option value="decode">Decode</option>
              </select>
            )}
          </Field>
          {mode === "encode" && (
            <label className="flex items-center gap-2 text-sm max-sm:min-h-11">
              <input type="checkbox" checked={urlSafe} onChange={(event) => setUrlSafe(event.target.checked)} />
              URL-safe
            </label>
          )}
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
        setMode("encode");
        setUrlSafe(false);
      }}
    />
  );
}
