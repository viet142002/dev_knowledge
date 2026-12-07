import { useState } from "react";
import { Field } from "../../../ui";
import { Workspace } from "../Workspace";
import { decodeJwt } from "./logic";

const WARNINGS = { expired: "This token has expired", "not-yet-valid": "This token is not valid yet" } as const;
const pretty = (value: unknown) => JSON.stringify(value, null, 2);

export default function JwtDecoderTool() {
  // The token stays in component state only: never stored, never sent, never put in the URL.
  const [text, setText] = useState("");
  const result = text.trim() ? decodeJwt(text) : null;
  const token = result?.ok ? result : null;
  const header = token ? pretty(token.header) : "";
  const payload = token ? pretty(token.payload) : "";
  const warning = token && (token.status === "expired" || token.status === "not-yet-valid") ? WARNINGS[token.status] : null;

  return (
    <Workspace
      toolId="jwt-decoder"
      toolbar={<p className="text-sm text-muted">Signature is not verified</p>}
      input={
        <Field label="Token">
          {(control) => (
            <textarea {...control} rows={10} spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />
          )}
        </Field>
      }
      output={
        <div className="space-y-4">
          <Field label="Header">{(control) => <textarea {...control} rows={4} readOnly value={header} />}</Field>
          <Field label="Payload">{(control) => <textarea {...control} rows={10} readOnly value={payload} />}</Field>
          {token && token.claims.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Time claims</caption>
                <thead>
                  <tr>
                    <th className="pr-3">Claim</th>
                    <th className="pr-3">Time (UTC)</th>
                    <th>Relative</th>
                  </tr>
                </thead>
                <tbody>
                  {token.claims.map(({ name, iso, relative }) => (
                    <tr key={name}>
                      <td className="pr-3 font-mono">{name}</td>
                      <td className="pr-3 font-mono">{iso}</td>
                      <td>{relative}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      }
      outputText={payload}
      error={result && !result.ok ? result.error : warning}
      onClear={() => setText("")}
      onReset={() => setText("")}
    />
  );
}
