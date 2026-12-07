import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "./Toast";
import Modal, { ConfirmDialog } from "./Modal";
import ResourceForm, { toFormValues, toPayload } from "./ResourceForm";
import Badge from "./Badge";
import { invalidateOptions } from "./useOptions";
import { date, datetime, downloadCsv, money, number } from "../utils/format";

export const PAGE_SIZES = [5, 10, 15];
const DEFAULT_PAGE_SIZE = 10;

export function renderCell(col, row) {
  if (col.render) return col.render(row);
  const v = row[col.key];
  switch (col.type) {
    case "money": return money(v);
    case "number": return number(v);
    case "date": return date(v);
    case "datetime": return datetime(v);
    case "badge": return v === null || v === undefined || v === "" ? "—" : <Badge value={v} />;
    case "bool": return <Badge value={v ? "active" : "inactive"} label={v ? "Yes" : "No"} />;
    default: return v === null || v === undefined || v === "" ? "—" : String(v);
  }
}

function useDebounced(value, delay = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export default function ResourcePage({ config }) {
  const { can } = useAuth();
  const notify = useToast();
  const canManage = !config.readOnly && can(config.managePerm || `${config.module}.manage`);

  const [rows, setRows] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [ordering, setOrdering] = useState(config.ordering || "");
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // {mode, record}
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const debouncedSearch = useDebounced(search);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: pageSize, ordering: ordering || undefined, search: debouncedSearch || undefined };
      Object.entries(filters).forEach(([k, v]) => v !== "" && (params[k] = v));
      const { data } = await api.get(config.endpoint, { params });
      setRows(data.results ?? data);
      setCount(data.count ?? (data.results ?? data).length);
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setLoading(false);
    }
  }, [config.endpoint, page, pageSize, ordering, debouncedSearch, filters, notify]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debouncedSearch, filters, pageSize]);
  // Reset state when navigating between resources.
  useEffect(() => {
    setFilters({}); setSearch(""); setOrdering(config.ordering || ""); setPage(1); setModal(null);
  }, [config.key, config.ordering]);

  const formFields = useMemo(
    () => (config.fields || []).filter((f) => !(modal?.mode === "create" && f.editOnly) && !(modal?.mode !== "create" && f.createOnly)),
    [config.fields, modal]
  );

  const openCreate = () => {
    setErrors({});
    setValues(toFormValues(config.fields, {}, config.defaults));
    setModal({ mode: "create" });
  };
  const openEdit = (record) => {
    setErrors({});
    setValues(toFormValues(config.fields, record));
    setModal({ mode: canManage && !(config.lockEdit && config.lockEdit(record)) ? "edit" : "view", record });
  };

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      const payload = toPayload(formFields, values);
      if (modal.mode === "create") await api.post(config.endpoint, payload);
      else await api.patch(`${config.endpoint}${modal.record.id}/`, payload);
      invalidateOptions(config.endpoint);
      notify(`${config.singular} ${modal.mode === "create" ? "created" : "updated"}`);
      setModal(null);
      load();
    } catch (e) {
      const data = e?.response?.data;
      if (data && typeof data === "object" && !Array.isArray(data)) setErrors(data);
      notify(errorMessage(e), "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = (record) =>
    setConfirm({
      title: `Delete ${config.singular.toLowerCase()}?`,
      message: "This action cannot be undone.",
      danger: true,
      confirmLabel: "Delete",
      run: async () => {
        await api.delete(`${config.endpoint}${record.id}/`);
        invalidateOptions(config.endpoint);
        notify(`${config.singular} deleted`);
        setModal(null);
      },
    });

  const runAction = (action, record) => {
    const exec = async () => {
      await action.run(record, api);
      notify(action.success || `${action.label} done`);
      setModal(null);
    };
    if (action.confirm) setConfirm({ title: action.label, message: action.confirm, confirmLabel: action.label, danger: action.danger, run: exec });
    else exec().then(load).catch((e) => notify(errorMessage(e), "error"));
  };

  const toggleSort = (col) => {
    const key = col.sort;
    if (!key) return;
    setOrdering((o) => (o === key ? `-${key}` : key));
  };

  const pages = Math.max(1, Math.ceil(count / pageSize));
  const from = count ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, count);
  const visibleActions = (row) => (config.actions || []).filter((a) => can(a.perm) && (!a.show || a.show(row)));
  const Icon = config.icon;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{Icon && <Icon size={22} />} {config.title}</h1>
          {config.description && <p className="muted">{config.description}</p>}
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => downloadCsv(`${config.key.replace("/", "-")}.csv`, config.columns, rows)} disabled={!rows.length}>
            <Download size={16} /> Export
          </button>
          {canManage && !config.noCreate && (
            <button className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> New {config.singular.toLowerCase()}
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search">
            <Search size={16} />
            <input placeholder={`Search ${config.title.toLowerCase()}…`} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {(config.filters || []).map((f) => (
            <select key={f.name} value={filters[f.name] ?? ""} onChange={(e) => setFilters((s) => ({ ...s, [f.name]: e.target.value }))} aria-label={f.label}>
              <option value="">{f.label}: All</option>
              {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ))}
          <button className="icon-btn" onClick={load} aria-label="Refresh" title="Refresh">
            <RefreshCw size={16} className={loading ? "spin" : ""} />
          </button>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {config.columns.map((c) => (
                  <th key={c.key} className={`${c.type === "money" || c.type === "number" ? "num" : ""} ${c.sort ? "sortable" : ""}`} onClick={() => toggleSort(c)}>
                    {c.label}
                    {c.sort && ordering === c.sort && <ArrowUp size={12} />}
                    {c.sort && ordering === `-${c.sort}` && <ArrowDown size={12} />}
                  </th>
                ))}
                <th className="actions-col" />
              </tr>
            </thead>
            <tbody>
              {loading && !rows.length &&
                [...Array(5)].map((_, i) => (
                  <tr key={i}>{config.columns.map((c) => <td key={c.key}><div className="skeleton" /></td>)}<td /></tr>
                ))}
              {!loading && !rows.length && (
                <tr><td colSpan={config.columns.length + 1} className="empty">No {config.title.toLowerCase()} found.</td></tr>
              )}
              {rows.map((row) => (
                <tr key={row.id} onClick={() => openEdit(row)} className="clickable">
                  {config.columns.map((c) => (
                    <td key={c.key} className={c.type === "money" || c.type === "number" ? "num" : ""}>{renderCell(c, row)}</td>
                  ))}
                  <td className="actions-col" onClick={(e) => e.stopPropagation()}>
                    {visibleActions(row).map((a) => (
                      <button key={a.label} className={`btn btn-xs ${a.danger ? "btn-danger-ghost" : ""}`} onClick={() => runAction(a, row)}>
                        {a.label}
                      </button>
                    ))}
                    {canManage && !(config.lockEdit && config.lockEdit(row)) && (
                      <button className="icon-btn" aria-label="Edit" title="Edit" onClick={() => openEdit(row)}><Pencil size={15} /></button>
                    )}
                    {canManage && !config.noDelete && (
                      <button className="icon-btn danger" aria-label="Delete" title="Delete" onClick={() => remove(row)}><Trash2 size={15} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span className="muted">Showing {from}–{to} of {count} record{count === 1 ? "" : "s"}</span>
          <div>
            <label className="page-size">
              <span className="muted">Rows per page</span>
              <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} aria-label="Rows per page">
                {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button className="icon-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
            <span>Page {page} of {pages}</span>
            <button className="icon-btn" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        </div>
      </div>

      {modal && (
        <Modal
          wide={config.wideForm}
          title={modal.mode === "create" ? `New ${config.singular.toLowerCase()}` : `${modal.mode === "view" ? "" : "Edit "}${config.singular}${modal.record?.[config.titleField] ? ` · ${modal.record[config.titleField]}` : ""}`}
          onClose={() => setModal(null)}
          footer={
            <>
              {modal.record && visibleActions(modal.record).map((a) => (
                <button key={a.label} className={`btn ${a.danger ? "btn-danger-ghost" : ""}`} onClick={() => runAction(a, modal.record)}>{a.label}</button>
              ))}
              <span className="spacer" />
              <button className="btn" onClick={() => setModal(null)}>{modal.mode === "view" ? "Close" : "Cancel"}</button>
              {modal.mode !== "view" && (
                <button className="btn btn-primary" type="submit" form="resource-form" disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </button>
              )}
            </>
          }
        >
          {config.detail && modal.record && config.detail(modal.record)}
          <ResourceForm id="resource-form" fields={formFields} values={values} setValues={setValues} errors={errors}
            disabled={modal.mode === "view"} onSubmit={save} />
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          {...confirm}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            try {
              await confirm.run();
              load();
            } catch (e) {
              notify(errorMessage(e), "error");
            } finally {
              setConfirm(null);
            }
          }}
        />
      )}
    </div>
  );
}
