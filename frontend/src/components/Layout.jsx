import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { KanbanSquare, LayoutDashboard, LogOut, Menu, UserCircle2, BookText } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { RESOURCES } from "../modules/registry";
import { API_URL } from "../api/client";

const GROUP_ORDER = ["Recruitment", "Finance", "ERP", "Administration"];

export default function Layout() {
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const groups = GROUP_ORDER.map((g) => ({
    name: g,
    items: RESOURCES.filter((r) => r.group === g && can(r.viewPerm)),
  })).filter((g) => g.items.length);

  const initials = `${user.first_name?.[0] || user.username[0]}${user.last_name?.[0] || ""}`.toUpperCase();

  return (
    <div className={`shell ${open ? "nav-open" : ""}`}>
      <aside className="sidebar" onClick={() => setOpen(false)}>
        <div className="brand">
          <div className="brand-mark">EP</div>
          <div>
            <strong>EP Platform</strong>
            <small>Enterprise Suite</small>
          </div>
        </div>
        <nav>
          <NavLink to="/" end className="nav-item"><LayoutDashboard size={18} /> Dashboard</NavLink>
          {groups.map((g) => (
            <div key={g.name} className="nav-group">
              <div className="nav-group-title">{g.name}</div>
              {g.name === "Recruitment" && (
                <NavLink to="/recruitment/pipeline" className="nav-item"><KanbanSquare size={18} /> Pipeline board</NavLink>
              )}
              {g.items.map((r) => {
                const Icon = r.icon;
                return (
                  <NavLink key={r.key} to={`/${r.key}`} className="nav-item">
                    <Icon size={18} /> {r.title}
                  </NavLink>
                );
              })}
            </div>
          ))}
          <div className="nav-group">
            <div className="nav-group-title">Developer</div>
            <a className="nav-item" href={`${API_URL}/docs/`} target="_blank" rel="noreferrer"><BookText size={18} /> API docs</a>
          </div>
        </nav>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen((o) => !o)} aria-label="Toggle navigation"><Menu size={20} /></button>
          <div className="spacer" />
          <button className="user-chip" onClick={() => navigate("/profile")} title="My profile">
            <span className="avatar">{initials}</span>
            <span className="user-meta">
              <strong>{`${user.first_name} ${user.last_name}`.trim() || user.username}</strong>
              <small>{user.is_superuser ? "Superuser" : user.role_names.join(", ") || "No role"}</small>
            </span>
            <UserCircle2 size={16} className="muted" />
          </button>
          <button className="btn btn-ghost" onClick={async () => { await logout(); navigate("/login"); }}>
            <LogOut size={16} /> Sign out
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
