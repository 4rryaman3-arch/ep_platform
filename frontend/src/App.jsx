import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { ToastProvider } from "./components/Toast";
import Layout from "./components/Layout";
import ResourcePage from "./components/ResourcePage";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import PipelineBoard from "./pages/PipelineBoard";
import Profile from "./pages/Profile";
import { findResource } from "./modules/registry";

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="boot"><div className="brand-mark">EP</div></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function Forbidden() {
  return (
    <div className="card empty-state">
      <ShieldAlert size={32} />
      <h3>Access denied</h3>
      <p className="muted">Your role does not include permission to view this page.</p>
      <Link className="btn" to="/">Back to dashboard</Link>
    </div>
  );
}

function NotFound() {
  return (
    <div className="card empty-state">
      <h3>Page not found</h3>
      <Link className="btn" to="/">Back to dashboard</Link>
    </div>
  );
}

function ResourceRoute() {
  const { module, resource } = useParams();
  const { can } = useAuth();
  const config = findResource(`${module}/${resource}`);
  if (!config) return <NotFound />;
  if (!can(config.viewPerm)) return <Forbidden />;
  return <ResourcePage key={config.key} config={config} />;
}

function Guard({ perm, children }) {
  const { can } = useAuth();
  return can(perm) ? children : <Forbidden />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth><Layout /></RequireAuth>}>
              <Route index element={<Dashboard />} />
              <Route path="profile" element={<Profile />} />
              <Route path="recruitment/pipeline" element={<Guard perm="recruitment.view"><PipelineBoard /></Guard>} />
              <Route path=":module/:resource" element={<ResourceRoute />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
