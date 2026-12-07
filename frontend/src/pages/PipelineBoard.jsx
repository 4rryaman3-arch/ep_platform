import { useCallback, useEffect, useState } from "react";
import { KanbanSquare, RefreshCw } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { useOptions } from "../components/useOptions";
import { CHOICES } from "../modules/registry";

/** Kanban view of applications. Drag a card to another column to change its stage. */
export default function PipelineBoard() {
  const { can } = useAuth();
  const notify = useToast();
  const canMove = can("recruitment.manage");
  const jobs = useOptions("/recruitment/jobs/", (j) => j.title);
  const [job, setJob] = useState("");
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dragOver, setDragOver] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/recruitment/applications/", { params: { page_size: 500, job: job || undefined } });
      setApps(data.results);
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setLoading(false);
    }
  }, [job, notify]);

  useEffect(() => { load(); }, [load]);

  const move = async (id, stage) => {
    const prev = apps;
    setApps((a) => a.map((x) => (x.id === id ? { ...x, stage } : x)));
    try {
      await api.post(`/recruitment/applications/${id}/move/`, { stage });
    } catch (e) {
      setApps(prev);
      notify(errorMessage(e), "error");
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1><KanbanSquare size={22} /> Hiring pipeline</h1>
          <p className="muted">{canMove ? "Drag candidates between stages." : "Read-only view."}</p>
        </div>
        <div className="page-actions">
          <select value={job} onChange={(e) => setJob(e.target.value)} aria-label="Filter by job">
            <option value="">All jobs</option>
            {jobs.map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}
          </select>
          <button className="icon-btn" onClick={load} aria-label="Refresh"><RefreshCw size={16} className={loading ? "spin" : ""} /></button>
        </div>
      </div>
      <div className="board">
        {CHOICES.stage.map(([stage, label]) => {
          const items = apps.filter((a) => a.stage === stage);
          return (
            <div key={stage} className={`board-col ${dragOver === stage ? "drag-over" : ""}`}
              onDragOver={(e) => { if (canMove) { e.preventDefault(); setDragOver(stage); } }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => { setDragOver(null); const id = Number(e.dataTransfer.getData("text/plain")); if (id) move(id, stage); }}>
              <div className="board-col-head"><span>{label}</span><span className="count">{items.length}</span></div>
              {items.map((a) => (
                <div key={a.id} className="board-card" draggable={canMove}
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", String(a.id))}>
                  <strong>{a.candidate_name}</strong>
                  <small className="muted">{a.job_title}</small>
                  {a.rating && <small className="stars">{"★".repeat(a.rating)}{"☆".repeat(5 - a.rating)}</small>}
                  {canMove && (
                    <select className="board-move" value={a.stage} onChange={(e) => move(a.id, e.target.value)} aria-label="Move to stage">
                      {CHOICES.stage.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  )}
                </div>
              ))}
              {!items.length && <div className="board-empty">Empty</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
