import { useEffect, useState } from "react";
import { Field, SELECT } from "../../../ui";
import { Segmented } from "../Segmented";
import { Workspace } from "../Workspace";
import { HASH_ALGORITHMS, hashText, type HashAlgorithm } from "./logic";

// The text is copied and hashed again on every keystroke.
const MAX_CHARS = 5_000_000;

type Format = "hex" | "base64";
const FORMATS = [
  { value: "hex", label: "Hex" },
  { value: "base64", label: "Base64" },
] as const;
interface Done {
  text: string;
  algorithm: HashAlgorithm;
  hash?: { hex: string; base64: string };
}

export default function HashGeneratorTool() {
  const [text, setText] = useState("");
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>("SHA-256");
  const [format, setFormat] = useState<Format>("hex");
  const [done, setDone] = useState<Done | null>(null);
  const tooLong = text.length > MAX_CHARS;

  useEffect(() => {
    if (!text || tooLong) return;
    let current = true;
    const finish = (hash?: Done["hash"]) => {
      if (current) setDone({ text, algorithm, hash });
    };
    hashText(text, algorithm).then(finish, () => finish());
    return () => {
      current = false;
    };
  }, [text, algorithm, tooLong]);

  // A hash of earlier input is never shown or copied.
  const fresh = text && !tooLong && done?.text === text && done.algorithm === algorithm ? done : null;
  const result = fresh?.hash?.[format] ?? "";
  const error = tooLong
    ? "Text is too large to hash (limit: 5,000,000 characters)"
    : fresh && !fresh.hash
      ? "Hashing is not available here. Open the page over HTTPS."
      : null;

  return (
    <Workspace
      toolId="hash-generator"
      tall
      toolbar={
        <>
          <Field label="Algorithm">
            {(control) => (
              <select
                {...control}
                className={SELECT}
                value={algorithm}
                onChange={(event) => setAlgorithm(event.target.value as HashAlgorithm)}
              >
                {HASH_ALGORITHMS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Segmented label="Output format" value={format} options={FORMATS} onChange={setFormat} />
        </>
      }
      input={
        <Field label="Text">
          {(control) => (
            <textarea {...control} rows={10} spellCheck={false} placeholder="Text to hash" value={text} onChange={(event) => setText(event.target.value)} />
          )}
        </Field>
      }
      output={<Field label="Hash">{(control) => <textarea {...control} rows={10} readOnly value={result} />}</Field>}
      outputText={result}
      error={error}
      onExample={() => setText("Hello, DevSpace")}
      onClear={() => setText("")}
      onReset={() => {
        setText("");
        setAlgorithm("SHA-256");
        setFormat("hex");
      }}
    />
  );
}
