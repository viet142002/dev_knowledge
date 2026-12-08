import { useEffect, useReducer, useState } from "react";
import { Field } from "../../../ui";
import { encodeBase64 } from "../encoding";
import { Workspace } from "../Workspace";
import { decodeJwt } from "./logic";

const WARNINGS = { expired: "This token has expired", "not-yet-valid": "This token is not valid yet" } as const;
// Made up and unsigned; expires in 2096.
const EXAMPLE = `${encodeBase64('{"alg":"HS256","typ":"JWT"}', true)}.${encodeBase64('{"sub":"example","exp":4000000000}', true)}.signature`;
const pretty = (value: unknown) => JSON.stringify(value, null, 2);

export default function JwtDecoderTool() {
  // The token stays in component state only: never stored, never sent, never put in the URL.
  const [text, setText] = useState("");
  // Expiry and relative times are worked out while rendering, so render again as time passes.
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);
  const result = text.trim() ? decodeJwt(text) : null;
  const token = result?.ok ? result : null;
  const header = token ? pretty(token.header) : "";
  const payload = token ? pretty(token.payload) : "";
  const claimed = (name: "exp" | "nbf") => token !== null && Object.hasOwn(Object(token.payload), name);
  const warnings: string[] = [];
  if (token?.status === "expired" || token?.status === "not-yet-valid") warnings.push(WARNINGS[token.status]);
  for (const name of ["exp", "nbf"] as const) {
    if (claimed(name) && !token!.claims.some((claim) => claim.name === name)) {
      warnings.push(`${name} is not a readable time, so expiry was not checked`);
    }
  }

  return (
    <Workspace
      toolId="jwt-decoder"
      toolbar={
        <>
          <p className="text-sm text-muted">Signature is not verified</p>
          {/* No live role: the Workspace alert below already announces these. */}
          {warnings.map((warning) => (
            <p key={warning} className="rounded border border-danger px-2 py-1 text-sm font-semibold text-danger">
              {warning}
            </p>
          ))}
        </>
      }
      input={
        <Field label="Token">
          {(control) => (
            <textarea {...control} rows={10} spellCheck={false} placeholder="Paste a JWT here" value={text} onChange={(event) => setText(event.target.value)} />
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
      copyLabel="Copy payload"
      error={
        result && !result.ok
          ? result.error
          : warnings.map((warning) => (
              <span key={warning} className="sr-only">
                {warning}
              </span>
            ))
      }
      status={token && !claimed("exp") ? "No expiry claim" : undefined}
      onExample={() => setText(EXAMPLE)}
      onClear={() => setText("")}
    />
  );
}
