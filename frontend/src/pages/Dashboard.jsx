import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, Briefcase, CalendarClock, CheckCircle2, ClipboardList, FileWarning, Hourglass, Package, ShoppingCart, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import Badge from "../components/Badge";
import { datetime, humanize, money, moneyCompact, number } from "../utils/format";

function Stat({ icon: Icon, label, value, hint, to, tone }) {
  const body = (
    <>
      <div className={`stat-icon ${tone || ""}`}><Icon size={18} /></div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </>
  );
  return to ? <Link to={to} className="stat card">{body}</Link> : <div className="stat card">{body}</div>;
}

function ChartTooltip({ active, payload, label, fmt }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <div className="muted">{label}</div>
      <strong>{fmt ? fmt(payload[0].value) : payload[0].value}</strong>
    </div>
  );
}

function BarPanel({ title, data, xKey, yKey, fmt, horizontal, tableLabel }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <div className="card panel">
      <div className="panel-head">
        <h3>{title}</h3>
        <button className="btn btn-xs" onClick={() => setAsTable((t) => !t)}>{asTable ? "Chart" : "Table"}</button>
      </div>
      {asTable ? (
        <table className="table compact">
          <thead><tr><th>{tableLabel}</th><th className="num">Value</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d[xKey]}><td>{d[xKey]}</td><td className="num">{fmt ? fmt(d[yKey]) : d[yKey]}</td></tr>)}</tbody>
        </table>
      ) : !data.length ? (
        <div className="empty">No data yet.</div>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          {horizontal ? (
            <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 8, bottom: 0 }} barCategoryGap={6}>
              <CartesianGrid horizontal={false} stroke="var(--grid)" />
              <XAxis type="number" tickFormatter={fmt ? (v) => moneyCompact(v) : undefined} stroke="var(--axis)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey={xKey} width={110} stroke="var(--axis)" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: "var(--hover)" }} content={<ChartTooltip fmt={fmt} />} />
              <Bar dataKey={yKey} fill="var(--chart-1)" radius={[0, 4, 4, 0]} maxBarSize={22} />
            </BarChart>
          ) : (
            <BarChart data={data} margin={{ left: -16, right: 8, top: 8, bottom: 0 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey={xKey} stroke="var(--axis)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} stroke="var(--axis)" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: "var(--hover)" }} content={<ChartTooltip fmt={fmt} />} />
              <Bar dataKey={yKey} fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={44} />
            </BarChart>
          )}
        </ResponsiveContainer>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/core/dashboard/").then(({ data }) => setData(data)).catch((e) => setError(errorMessage(e)));
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return <div className="page"><div className="skeleton tall" /></div>;

  const { recruitment: rec, finance: fin, erp } = data.modules;
  const nothing = !rec && !fin && !erp;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{greeting}, {user.first_name || user.username}</h1>
          <p className="muted">Here is what is happening across your business today.</p>
        </div>
      </div>

      {nothing && (
        <div className="card empty-state">
          <AlertTriangle size={28} />
          <h3>No modules assigned</h3>
          <p className="muted">Your account has no role granting access to business modules. Ask an administrator to assign a role.</p>
        </div>
      )}

      {rec && (
        <section className="dash-section">
          <h2 className="section-title">Recruitment</h2>
          <div className="stats">
            <Stat icon={Briefcase} label="Open positions" value={number(rec.open_jobs)} to="/recruitment/jobs" />
            <Stat icon={ClipboardList} label="Applications" value={number(rec.total_applications)} to="/recruitment/applications" />
            <Stat icon={CalendarClock} label="Upcoming interviews" value={number(rec.upcoming_interviews)} to="/recruitment/interviews" />
            <Stat icon={CheckCircle2} label="Hired (30 days)" value={number(rec.hired_last_30_days)} tone="good" />
          </div>
          <BarPanel title="Hiring pipeline: applications by stage" tableLabel="Stage" data={rec.pipeline} xKey="label" yKey="count" />
        </section>
      )}

      {fin && (
        <section className="dash-section">
          <h2 className="section-title">Finance</h2>
          <div className="stats">
            <Stat icon={TrendingUp} label="Revenue collected" value={money(fin.revenue)} to="/finance/invoices" />
            <Stat icon={Wallet} label="Receivables" value={money(fin.receivable)} hint={`${fin.overdue_invoices} overdue`} to="/finance/invoices" tone={fin.overdue_invoices ? "warn" : ""} />
            <Stat icon={TrendingDown} label="Approved spend" value={money(fin.expenses)} to="/finance/expenses" />
            <Stat icon={Hourglass} label="Expenses awaiting approval" value={number(fin.pending_expenses)} to="/finance/expenses" tone={fin.pending_expenses ? "warn" : ""} />
          </div>
          <BarPanel title="Approved spend by category" tableLabel="Category" horizontal fmt={money}
            data={fin.expenses_by_category.map((d) => ({ ...d, category: humanize(d.category) }))} xKey="category" yKey="total" />
        </section>
      )}

      {erp && (
        <section className="dash-section">
          <h2 className="section-title">Operations</h2>
          <div className="stats">
            <Stat icon={Package} label="Active products" value={number(erp.products)} to="/erp/products" />
            <Stat icon={Wallet} label="Inventory value" value={money(erp.stock_value)} />
            <Stat icon={FileWarning} label="Low stock items" value={number(erp.low_stock)} to="/erp/products" tone={erp.low_stock ? "danger" : ""} />
            <Stat icon={ShoppingCart} label="Open purchase orders" value={number(erp.open_purchase_orders)} to="/erp/purchase-orders" />
          </div>
          {erp.low_stock_items.length > 0 && (
            <div className="card panel">
              <div className="panel-head"><h3><AlertTriangle size={16} className="text-danger" /> Reorder required</h3></div>
              <table className="table compact">
                <thead><tr><th>SKU</th><th>Product</th><th className="num">In stock</th><th className="num">Reorder level</th></tr></thead>
                <tbody>
                  {erp.low_stock_items.map((p) => (
                    <tr key={p.sku}><td>{p.sku}</td><td>{p.name}</td><td className="num text-danger strong">{p.stock_qty}</td><td className="num">{p.reorder_level}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {data.recent_activity && (
        <section className="dash-section">
          <h2 className="section-title">Recent activity</h2>
          <div className="card panel">
            <ul className="activity">
              {data.recent_activity.map((a) => (
                <li key={a.id}>
                  <Badge value={a.action} />
                  <span><strong>{a.username || "system"}</strong> · {a.entity} {a.description && `— ${a.description}`}</span>
                  <span className="muted">{datetime(a.timestamp)}</span>
                </li>
              ))}
            </ul>
            <Link to="/admin/audit" className="link">View full audit log →</Link>
          </div>
        </section>
      )}
    </div>
  );
}
