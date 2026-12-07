import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Lock, User, ShieldCheck, Briefcase, Banknote, Boxes } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { errorMessage } from "../api/client";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={location.state?.from || "/"} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(username, password);
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err?.response?.status === 401 ? "Invalid username or password." : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <section className="login-hero">
        <div className="brand">
          <div className="brand-mark">EP</div>
          <div><strong>EP Platform</strong><small>Enterprise Suite</small></div>
        </div>
        <h1>Run your people, money and operations in one place.</h1>
        <ul className="hero-list">
          <li><Briefcase size={18} /> Recruitment: requisitions, candidates, pipeline and interviews</li>
          <li><Banknote size={18} /> Finance: ledger, invoices, expenses with approvals</li>
          <li><Boxes size={18} /> ERP: products, stock control and purchase orders</li>
          <li><ShieldCheck size={18} /> Role-based access control and a full audit trail</li>
        </ul>
      </section>
      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <h2>Sign in</h2>
          <p className="muted">Use your platform credentials.</p>
          {error && <div className="alert alert-error">{error}</div>}
          <label className="input-icon">
            <User size={16} />
            <input autoFocus placeholder="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </label>
          <label className="input-icon">
            <Lock size={16} />
            <input type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="hint">Default administrator: <code>admin</code> / <code>admin</code></p>
        </form>
      </section>
    </div>
  );
}
