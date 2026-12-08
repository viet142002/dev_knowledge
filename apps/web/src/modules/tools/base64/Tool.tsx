import { useState } from "react";
import { Field } from "../../../ui";
import { decodeBase64, encodeBase64 } from "../encoding";
import { capped } from "../inputLimit";
import { Segmented } from "../Segmented";
import { Workspace } from "../Workspace";

type Mode = "encode" | "decode";
const MODES = [
  { value: "encode", label: "Encode" },
  { value: "decode", label: "Decode" },
] as const;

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
      tall
      toolbar={
        <>
          <Segmented label="Direction" value={mode} options={MODES} onChange={setMode} />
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
            <textarea {...control} rows={10} spellCheck={false} placeholder={mode === "encode" ? "Text to encode" : "Base64 to decode"} value={text} onChange={(event) => setText(event.target.value)} />
          )}
        </Field>
      }
      output={
        <Field label="Result">{(control) => <textarea {...control} rows={10} readOnly value={result} />}</Field>
      }
      outputText={result}
      error={error}
      onExample={() => setText(mode === "encode" ? "Hello, DevSpace" : "SGVsbG8sIERldlNwYWNl")}
      onClear={() => setText("")}
      onReset={() => {
        setText("");
        setMode("encode");
        setUrlSafe(false);
      }}
    />
  );
}
