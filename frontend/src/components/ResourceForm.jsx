import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import api from "../api/client";
import { useOptions } from "./useOptions";
import { money, toLocalInput } from "../utils/format";

/** Normalise API record -> form state. */
export function toFormValues(fields, record = {}, defaults = {}) {
  const values = {};
  fields.forEach((f) => {
    let v = f.value && record.id
      ? f.value(record)
      : record[f.name] ?? (typeof defaults[f.name] === "function" ? defaults[f.name]() : defaults[f.name]);
    if (f.type === "datetime") v = toLocalInput(v);
    if (f.type === "checkbox") v = v ?? false;
    if (f.type === "fkmulti" || f.type === "permissions" || f.type === "lines") v = v ?? [];
    values[f.name] = v ?? "";
  });
  return values;
}

/** Form state -> API payload. Empty optional values become null. */
export function toPayload(fields, values) {
  const out = {};
  fields.forEach((f) => {
    if (f.readOnly) return;
    let v = values[f.name];
    if (f.type === "datetime" && v) v = new Date(v).toISOString();
    if (f.type === "password" && !v) return; // keep current password
    if (["number", "fk", "date", "datetime", "select"].includes(f.type) && v === "") v = null;
    if (f.type === "lines") v = (v || []).map((line) => {
      const clean = { ...line };
      f.columns.forEach((c) => c.readOnly && delete clean[c.name]);
      return clean;
    });
    out[f.name] = v;
  });
  return out;
}

function FkSelect({ field, value, onChange, disabled }) {
  const options = useOptions(field.endpoint, field.optionLabel);
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} disabled={disabled}>
      <option value="">{field.required ? "Select…" : "— None —"}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

function FkMulti({ field, value = [], onChange, disabled }) {
  const options = useOptions(field.endpoint, field.optionLabel);
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="chip-select">
      {options.map((o) => (
        <button type="button" key={o.value} disabled={disabled}
          className={`chip ${value.includes(o.value) ? "chip-on" : ""}`} onClick={() => toggle(o.value)}>
          {o.label}
        </button>
      ))}
      {!options.length && <span className="muted">No options</span>}
    </div>
  );
}

function PermissionMatrix({ value = [], onChange, disabled }) {
  const [catalog, setCatalog] = useState(null);
  useEffect(() => {
    api.get("/auth/permissions/").then(({ data }) => setCatalog(data));
  }, []);
  if (!catalog) return <div className="muted">Loading permissions…</div>;
  const toggle = (p) => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p]);
  return (
    <div className="perm-matrix">
      {Object.entries(catalog).map(([mod, info]) => (
        <fieldset key={mod} className="perm-group">
          <legend>{info.label}</legend>
          {Object.entries(info.permissions).map(([code, label]) => (
            <label key={code} className="check">
              <input type="checkbox" checked={value.includes(code)} onChange={() => toggle(code)} disabled={disabled} />
              <span><code>{code}</code><small>{label}</small></span>
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

function LineOptions({ column, value, onChange, disabled }) {
  const options = useOptions(column.endpoint, column.optionLabel);
  return (
    <select value={value ?? ""} disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value), options.find((o) => o.value === Number(e.target.value))?.row)}>
      <option value="">Select…</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function LinesEditor({ field, value = [], onChange, disabled }) {
  const update = (i, patch) => onChange(value.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const blank = Object.fromEntries(field.columns.map((c) => [c.name, c.default ?? ""]));
  const total = value.reduce((s, l) => s + (field.amount ? field.amount(l) : 0), 0);
  return (
    <div className="lines">
      <table className="lines-table">
        <thead>
          <tr>
            {field.columns.map((c) => <th key={c.name} style={{ width: c.width }}>{c.label}</th>)}
            {field.amount && <th className="num">Amount</th>}
            <th />
          </tr>
        </thead>
        <tbody>
          {value.map((line, i) => (
            <tr key={i}>
              {field.columns.map((c) => (
                <td key={c.name}>
                  {c.type === "fk" ? (
                    <LineOptions column={c} value={line[c.name]} disabled={disabled}
                      onChange={(v, row) => update(i, { [c.name]: v, ...(c.onPick && row ? c.onPick(row) : {}) })} />
                  ) : (
                    <input type={c.type || "text"} step={c.type === "number" ? "any" : undefined} value={line[c.name] ?? ""}
                      disabled={disabled} required onChange={(e) => update(i, { [c.name]: e.target.value })} />
                  )}
                </td>
              ))}
              {field.amount && <td className="num">{money(field.amount(line))}</td>}
              <td>
                {!disabled && (
                  <button type="button" className="icon-btn" aria-label="Remove line" onClick={() => onChange(value.filter((_, idx) => idx !== i))}>
                    <Trash2 size={15} />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
        {field.amount && (
          <tfoot>
            <tr>
              <td colSpan={field.columns.length} className="num"><strong>Subtotal</strong></td>
              <td className="num"><strong>{money(total)}</strong></td>
              <td />
            </tr>
          </tfoot>
        )}
      </table>
      {!disabled && (
        <button type="button" className="btn btn-sm" onClick={() => onChange([...value, { ...blank }])}>
          <Plus size={14} /> Add line
        </button>
      )}
    </div>
  );
}

export function Field({ field, value, onChange, error, disabled }) {
  const common = { id: `f-${field.name}`, disabled: disabled || field.readOnly, required: field.required };
  let input;
  switch (field.type) {
    case "textarea":
      input = <textarea {...common} rows={field.rows || 3} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "select":
      input = (
        <select {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          {!field.required && <option value="">— None —</option>}
          {field.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      );
      break;
    case "checkbox":
      input = (
        <label className="check">
          <input type="checkbox" {...common} required={false} checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          <span>{field.checkboxLabel || field.label}</span>
        </label>
      );
      break;
    case "fk":
      input = <FkSelect field={field} value={value} onChange={onChange} disabled={common.disabled} />;
      break;
    case "fkmulti":
      input = <FkMulti field={field} value={value} onChange={onChange} disabled={common.disabled} />;
      break;
    case "permissions":
      input = <PermissionMatrix value={value} onChange={onChange} disabled={common.disabled} />;
      break;
    case "lines":
      input = <LinesEditor field={field} value={value} onChange={onChange} disabled={common.disabled} />;
      break;
    case "datetime":
      input = <input type="datetime-local" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
      break;
    default:
      input = (
        <input type={field.type || "text"} step={field.type === "number" ? field.step || "any" : undefined}
          min={field.min} max={field.max} autoComplete={field.type === "password" ? "new-password" : undefined}
          placeholder={field.placeholder} {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
      );
  }
  const full = field.full || ["textarea", "lines", "permissions", "fkmulti"].includes(field.type);
  return (
    <div className={`form-field ${full ? "full" : ""} ${error ? "has-error" : ""}`}>
      {field.type !== "checkbox" && (
        <label htmlFor={common.id}>
          {field.label}
          {field.required && <span className="req">*</span>}
        </label>
      )}
      {input}
      {field.help && <small className="muted">{field.help}</small>}
      {error && <small className="field-error">{Array.isArray(error) ? error.map((e) => (typeof e === "string" ? e : JSON.stringify(e))).join(" ") : String(error)}</small>}
    </div>
  );
}

export default function ResourceForm({ id, fields, values, setValues, errors = {}, disabled, onSubmit }) {
  return (
    <form id={id} className="form-grid" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      {fields.map((f) => (
        <Field key={f.name} field={f} value={values[f.name]} error={errors[f.name]} disabled={disabled}
          onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
      ))}
    </form>
  );
}
