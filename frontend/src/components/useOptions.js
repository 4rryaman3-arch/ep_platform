import { useEffect, useState } from "react";
import api from "../api/client";

// Two caches: resolved rows (safe to render synchronously) and in-flight requests (deduplication).
const loaded = new Map(); // endpoint -> rows[]
const pending = new Map(); // endpoint -> Promise<rows[]>

const toOptions = (rows, optionLabel) =>
  (Array.isArray(rows) ? rows : []).map((r) => ({ value: r.id, label: optionLabel(r), row: r }));

function fetchRows(endpoint) {
  if (loaded.has(endpoint)) return Promise.resolve(loaded.get(endpoint));
  if (!pending.has(endpoint)) {
    const request = api
      .get(endpoint, { params: { page_size: 500 } })
      .then(({ data }) => {
        const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
        loaded.set(endpoint, rows);
        return rows;
      })
      .catch(() => [])
      .finally(() => pending.delete(endpoint));
    pending.set(endpoint, request);
  }
  return pending.get(endpoint);
}

/** Loads dropdown options from a list endpoint (cached per session, invalidated on write). Always returns an array. */
export function useOptions(endpoint, optionLabel = (r) => r.name ?? r.title ?? r.id) {
  const [options, setOptions] = useState(() => toOptions(loaded.get(endpoint), optionLabel));

  useEffect(() => {
    if (!endpoint) return;
    let active = true;
    fetchRows(endpoint).then((rows) => active && setOptions(toOptions(rows, optionLabel)));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint]);

  return options;
}

export const invalidateOptions = (endpoint) => {
  for (const key of [...loaded.keys()]) if (key.startsWith(endpoint)) loaded.delete(key);
};
