import { useState } from "react";
import { BUTTON, Field, SELECT } from "../../../ui";
import { Workspace } from "../Workspace";
import { describeInstant, formatInZone, localZone, parseDateTime, parseEpoch, timeZones, type EpochUnit } from "./logic";

export default function TimestampTool() {
  const [zones] = useState(timeZones);
  const [epoch, setEpoch] = useState("");
  const [dateTime, setDateTime] = useState("");
  const [unit, setUnit] = useState<EpochUnit>("auto");
  const [zone, setZone] = useState(localZone);

  const from = epoch.trim() ? parseEpoch(epoch, unit) : undefined;
  const to = dateTime.trim() ? parseDateTime(dateTime, zone) : undefined;
  let asDate = "";
  if (from?.ok) {
    const { iso, utc, zoned } = describeInstant(from.value, zone);
    asDate = `ISO 8601: ${iso}\nUTC: ${utc}\n${zone}: ${zoned}`;
  }
  const asEpoch = to?.ok ? `Seconds: ${Math.floor(to.value / 1000)}\nMilliseconds: ${to.value}` : "";
  const error = [
    from && !from.ok && `Timestamp: ${from.error}`,
    to && !to.ok && `Date: ${to.error}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const clear = () => {
    setEpoch("");
    setDateTime("");
  };

  return (
    <Workspace
      toolId="timestamp"
      toolbar={
        <button
          type="button"
          onClick={() => {
            const now = Date.now();
            setEpoch(String(unit === "ms" ? now : Math.floor(now / 1000)));
            setDateTime(formatInZone(now, zone));
          }}
          className={BUTTON}
        >
          Now
        </button>
      }
      input={
        <div className="space-y-6">
          <section className="grid items-start gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Epoch to date</h2>
              <Field label="Timestamp">
                {(control) => (
                  <input {...control} type="text" spellCheck={false} value={epoch} onChange={(event) => setEpoch(event.target.value)} />
                )}
              </Field>
              <Field label="Unit">
                {(control) => (
                  <select {...control} className={SELECT} value={unit} onChange={(event) => setUnit(event.target.value as EpochUnit)}>
                    <option value="auto">Auto</option>
                    <option value="s">Seconds</option>
                    <option value="ms">Milliseconds</option>
                  </select>
                )}
              </Field>
              <Field label="Time zone">
                {(control) => (
                  <select {...control} className={SELECT} value={zone} onChange={(event) => setZone(event.target.value)}>
                    {zones.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <div className="lg:pt-10">
              <Field label="As date">{(control) => <textarea {...control} rows={5} readOnly value={asDate} />}</Field>
            </div>
          </section>
          <section className="grid items-start gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Date to epoch</h2>
              <Field label="Date and time">
                {(control) => (
                  <input
                    {...control}
                    type="text"
                    placeholder="YYYY-MM-DD HH:mm:ss"
                    spellCheck={false}
                    value={dateTime}
                    onChange={(event) => setDateTime(event.target.value)}
                  />
                )}
              </Field>
              <p className="text-sm text-muted">Read in the time zone chosen above.</p>
            </div>
            <div className="lg:pt-10">
              <Field label="As epoch">{(control) => <textarea {...control} rows={3} readOnly value={asEpoch} />}</Field>
            </div>
          </section>
        </div>
      }
      stacked
      output={null}
      outputText={[asDate, asEpoch].filter(Boolean).join("\n\n")}
      error={error}
      onClear={clear}
      onReset={() => {
        clear();
        setUnit("auto");
        setZone(localZone());
      }}
    />
  );
}
