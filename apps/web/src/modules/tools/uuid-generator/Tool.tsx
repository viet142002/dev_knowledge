import { useState } from "react";
import { BUTTON_PRIMARY, Field } from "../../../ui";
import { Workspace } from "../Workspace";
import { clampCount, formatUuid, generateUuids, MAX_UUIDS, MIN_UUIDS } from "./logic";

const PLAIN = { uppercase: false, noDashes: false };

// Kept unformatted, so that changing an option does not replace the values.
function generate(count: string): { ids: string[]; error?: string } {
  try {
    return { ids: generateUuids(Number(count), PLAIN) };
  } catch {
    return { ids: [], error: "Random UUIDs are not available here. Open the page over HTTPS." };
  }
}

export default function UuidGeneratorTool() {
  const [count, setCount] = useState("1");
  const [options, setOptions] = useState(PLAIN);
  const [{ ids, error }, setMade] = useState(() => generate("1"));
  const result = ids.map((id) => formatUuid(id, options)).join("\n");

  const checkbox = (key: keyof typeof PLAIN, label: string) => (
    <label className="flex items-center gap-2 text-sm max-sm:min-h-11">
      <input type="checkbox" checked={options[key]} onChange={(event) => setOptions({ ...options, [key]: event.target.checked })} />
      {label}
    </label>
  );

  return (
    <Workspace
      toolId="uuid-generator"
      tall
      toolbar={
        <>
          <button type="button" onClick={() => setMade(generate(count))} className={BUTTON_PRIMARY}>
            Regenerate
          </button>
          {checkbox("uppercase", "Uppercase")}
          {checkbox("noDashes", "No dashes")}
        </>
      }
      input={
        <Field label="Count">
          {(control) => (
            <input
              {...control}
              type="number"
              min={MIN_UUIDS}
              max={MAX_UUIDS}
              value={count}
              onChange={(event) => {
                setCount(event.target.value);
                setMade(generate(event.target.value));
              }}
              onBlur={() => setCount(String(clampCount(Number(count))))}
            />
          )}
        </Field>
      }
      output={<Field label="UUIDs">{(control) => <textarea {...control} rows={10} readOnly value={result} />}</Field>}
      outputText={result}
      error={error}
      // Keyed by the batch: a new node is announced even when the words are the same.
      status={ids.length ? <span key={ids[0]}>{ids.length === 1 ? "1 UUID" : `${ids.length} UUIDs`} generated</span> : undefined}
      onRun={() => setMade(generate(count))}
      onClear={() => setMade({ ids: [] })}
      onReset={() => {
        setCount("1");
        setOptions(PLAIN);
        setMade(generate("1"));
      }}
    />
  );
}
