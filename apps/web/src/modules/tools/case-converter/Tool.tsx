import { useState } from "react";
import { Field, SELECT } from "../../../ui";
import { capped } from "../inputLimit";
import { Workspace } from "../Workspace";
import { CASE_STYLES, convertCase, type CaseStyle } from "./logic";

const DEFAULT_STYLE: CaseStyle = "camel";

export default function CaseConverterTool() {
  const [text, setText] = useState("");
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const { result, error } = capped(text, () => ({ result: convertCase(text, style) }));

  return (
    <Workspace
      toolId="case-converter"
      tall
      toolbar={
        <Field label="Style">
          {(control) => (
            <select {...control} className={SELECT} value={style} onChange={(event) => setStyle(event.target.value as CaseStyle)}>
              {CASE_STYLES.map(({ style: value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      }
      input={
        <Field label="Text">
          {(control) => (
            <textarea {...control} rows={10} spellCheck={false} placeholder="Text to convert" value={text} onChange={(event) => setText(event.target.value)} />
          )}
        </Field>
      }
      output={
        <Field label="Result">{(control) => <textarea {...control} rows={10} readOnly value={result} />}</Field>
      }
      outputText={result}
      error={error}
      onExample={() => setText("user profile id")}
      onClear={() => setText("")}
      onReset={() => {
        setText("");
        setStyle(DEFAULT_STYLE);
      }}
    />
  );
}
