import { useState } from "react";
import { KeyRound, UserCircle2 } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";

export default function Profile() {
  const { user, reload } = useAuth();
  const notify = useToast();
  const [form, setForm] = useState({
    first_name: user.first_name, last_name: user.last_name, email: user.email, phone: user.phone, job_title: user.job_title,
  });
  const [pw, setPw] = useState({ current_password: "", new_password: "", confirm: "" });

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.patch("/auth/me/", form);
      await reload();
      notify("Profile updated");
    } catch (err) {
      notify(errorMessage(err), "error");
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.new_password !== pw.confirm) return notify("Passwords do not match", "error");
    try {
      await api.post("/auth/change-password/", { current_password: pw.current_password, new_password: pw.new_password });
      setPw({ current_password: "", new_password: "", confirm: "" });
      notify("Password changed");
    } catch (err) {
      notify(errorMessage(err), "error");
    }
  };

  const bind = (k) => ({ value: form[k] || "", onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  return (
    <div className="page">
      <div className="page-header"><div><h1><UserCircle2 size={22} /> My profile</h1><p className="muted">Signed in as {user.username}</p></div></div>
      <div className="grid-2">
        <form className="card panel" onSubmit={saveProfile}>
          <h3>Personal details</h3>
          <div className="form-grid">
            <div className="form-field"><label>First name</label><input {...bind("first_name")} /></div>
            <div className="form-field"><label>Last name</label><input {...bind("last_name")} /></div>
            <div className="form-field"><label>Email</label><input type="email" {...bind("email")} /></div>
            <div className="form-field"><label>Phone</label><input {...bind("phone")} /></div>
            <div className="form-field full"><label>Job title</label><input {...bind("job_title")} /></div>
          </div>
          <button className="btn btn-primary">Save changes</button>
        </form>
        <div className="stack">
          <form className="card panel" onSubmit={changePassword}>
            <h3><KeyRound size={16} /> Change password</h3>
            <div className="form-grid">
              <div className="form-field full"><label>Current password</label><input type="password" autoComplete="current-password" required value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></div>
              <div className="form-field"><label>New password</label><input type="password" autoComplete="new-password" required value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></div>
              <div className="form-field"><label>Confirm</label><input type="password" autoComplete="new-password" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div>
            </div>
            <button className="btn btn-primary">Update password</button>
          </form>
          <div className="card panel">
            <h3>Access</h3>
            <p className="muted">Roles: {user.is_superuser ? "Superuser" : user.role_names.join(", ") || "None"}</p>
            <div className="perm-list">{user.permissions.map((p) => <code key={p}>{p}</code>)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
