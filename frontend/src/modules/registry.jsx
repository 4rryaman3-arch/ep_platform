/**
 * Declarative module registry.
 * Each resource describes its endpoint, table columns, form fields, filters and actions.
 * Adding a new business screen = adding an entry here (plus the Django viewset).
 */
import {
  Banknote, BookOpen, Boxes, Briefcase, Building2, CalendarClock, FileText, History, KeyRound,
  Receipt, ShoppingCart, Truck, UserSearch, Users, ArrowLeftRight, ClipboardList,
} from "lucide-react";
import { money } from "../utils/format";

const opts = (pairs) => pairs.map(([v, l]) => [v, l]);
const today = () => new Date().toISOString().slice(0, 10);
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

// ---- choice lists (mirror backend model choices)
export const CHOICES = {
  jobStatus: opts([["draft", "Draft"], ["open", "Open"], ["on_hold", "On hold"], ["closed", "Closed"]]),
  employmentType: opts([["full_time", "Full time"], ["part_time", "Part time"], ["contract", "Contract"], ["internship", "Internship"]]),
  source: opts([["website", "Company website"], ["referral", "Referral"], ["linkedin", "LinkedIn"], ["job_board", "Job board"], ["agency", "Agency"], ["other", "Other"]]),
  stage: opts([["applied", "Applied"], ["screening", "Screening"], ["interview", "Interview"], ["offer", "Offer"], ["hired", "Hired"], ["rejected", "Rejected"]]),
  interviewMode: opts([["onsite", "On-site"], ["video", "Video"], ["phone", "Phone"]]),
  interviewResult: opts([["pending", "Pending"], ["pass", "Pass"], ["fail", "Fail"], ["no_show", "No show"]]),
  accountType: opts([["asset", "Asset"], ["liability", "Liability"], ["equity", "Equity"], ["income", "Income"], ["expense", "Expense"]]),
  entryType: opts([["debit", "Debit"], ["credit", "Credit"]]),
  invoiceStatus: opts([["draft", "Draft"], ["sent", "Sent"], ["paid", "Paid"], ["overdue", "Overdue"], ["cancelled", "Cancelled"]]),
  expenseCategory: opts([["travel", "Travel"], ["meals", "Meals"], ["software", "Software"], ["office", "Office supplies"], ["utilities", "Utilities"], ["marketing", "Marketing"], ["payroll", "Payroll"], ["rent", "Rent"], ["other", "Other"]]),
  expenseStatus: opts([["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"], ["paid", "Paid"]]),
  unit: opts([["pcs", "Pieces"], ["box", "Box"], ["kg", "Kilogram"], ["l", "Litre"], ["hr", "Hour"]]),
  movementType: opts([["in", "Stock in"], ["out", "Stock out"], ["adjust", "Adjustment"]]),
  poStatus: opts([["draft", "Draft"], ["ordered", "Ordered"], ["received", "Received"], ["cancelled", "Cancelled"]]),
  auditAction: opts([["create", "Create"], ["update", "Update"], ["delete", "Delete"], ["action", "Action"], ["login", "Login"]]),
  active: opts([["true", "Active"], ["false", "Inactive"]]),
};

const DEPT = { name: "department", label: "Department", type: "fk", endpoint: "/core/departments/" };
const USER_FK = (name, label) => ({ name, label, type: "fk", endpoint: "/auth/users/", optionLabel: (u) => `${u.first_name} ${u.last_name}`.trim() || u.username });

export const RESOURCES = [
  // ============================================================ RECRUITMENT
  {
    key: "recruitment/jobs", module: "recruitment", group: "Recruitment", title: "Job Postings", singular: "Job posting",
    icon: Briefcase, endpoint: "/recruitment/jobs/", titleField: "title", ordering: "-created_at",
    description: "Open requisitions and their hiring status.",
    columns: [
      { key: "title", label: "Title", sort: "title" },
      { key: "department_name", label: "Department" },
      { key: "location", label: "Location" },
      { key: "employment_type", label: "Type", type: "badge" },
      { key: "openings", label: "Openings", type: "number" },
      { key: "application_count", label: "Applicants", type: "number" },
      { key: "status", label: "Status", type: "badge" },
      { key: "created_at", label: "Posted", type: "date", sort: "created_at" },
    ],
    filters: [{ name: "status", label: "Status", options: CHOICES.jobStatus }, { name: "employment_type", label: "Type", options: CHOICES.employmentType }],
    defaults: { status: "draft", employment_type: "full_time", openings: 1 },
    fields: [
      { name: "title", label: "Job title", required: true },
      DEPT,
      { name: "location", label: "Location" },
      { name: "employment_type", label: "Employment type", type: "select", options: CHOICES.employmentType, required: true },
      { name: "status", label: "Status", type: "select", options: CHOICES.jobStatus, required: true },
      { name: "openings", label: "Openings", type: "number", min: 1, required: true },
      { name: "salary_min", label: "Salary min", type: "number" },
      { name: "salary_max", label: "Salary max", type: "number" },
      USER_FK("hiring_manager", "Hiring manager"),
      { name: "closing_date", label: "Closing date", type: "date" },
      { name: "description", label: "Description", type: "textarea", rows: 5 },
    ],
  },
  {
    key: "recruitment/candidates", module: "recruitment", group: "Recruitment", title: "Candidates", singular: "Candidate",
    icon: UserSearch, endpoint: "/recruitment/candidates/", titleField: "full_name",
    description: "Talent pool across all requisitions.",
    columns: [
      { key: "full_name", label: "Name", sort: "last_name" },
      { key: "email", label: "Email" },
      { key: "current_title", label: "Current title" },
      { key: "experience_years", label: "Exp (yrs)", type: "number", sort: "experience_years" },
      { key: "skills", label: "Skills" },
      { key: "source", label: "Source", type: "badge" },
      { key: "application_count", label: "Applications", type: "number" },
    ],
    filters: [{ name: "source", label: "Source", options: CHOICES.source }],
    defaults: { source: "website", experience_years: 0 },
    fields: [
      { name: "first_name", label: "First name", required: true },
      { name: "last_name", label: "Last name", required: true },
      { name: "email", label: "Email", type: "email", required: true },
      { name: "phone", label: "Phone" },
      { name: "current_title", label: "Current title" },
      { name: "experience_years", label: "Experience (years)", type: "number", min: 0 },
      { name: "source", label: "Source", type: "select", options: CHOICES.source, required: true },
      { name: "resume_url", label: "Resume URL", type: "url" },
      { name: "skills", label: "Skills", help: "Comma separated", full: true },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    key: "recruitment/applications", module: "recruitment", group: "Recruitment", title: "Applications", singular: "Application",
    icon: ClipboardList, endpoint: "/recruitment/applications/", titleField: "candidate_name", ordering: "-created_at",
    description: "Every candidate-to-job application and its stage.",
    columns: [
      { key: "candidate_name", label: "Candidate" },
      { key: "job_title", label: "Job" },
      { key: "stage", label: "Stage", type: "badge", sort: "stage" },
      { key: "rating", label: "Rating", render: (r) => (r.rating ? "★".repeat(r.rating) + "☆".repeat(5 - r.rating) : "—"), sort: "rating" },
      { key: "expected_salary", label: "Expected", type: "money" },
      { key: "created_at", label: "Applied", type: "date", sort: "created_at" },
    ],
    filters: [{ name: "stage", label: "Stage", options: CHOICES.stage }],
    defaults: { stage: "applied" },
    fields: [
      { name: "candidate", label: "Candidate", type: "fk", endpoint: "/recruitment/candidates/", optionLabel: (c) => `${c.full_name} (${c.email})`, required: true },
      { name: "job", label: "Job", type: "fk", endpoint: "/recruitment/jobs/", optionLabel: (j) => j.title, required: true },
      { name: "stage", label: "Stage", type: "select", options: CHOICES.stage, required: true },
      { name: "rating", label: "Rating (1-5)", type: "number", min: 1, max: 5 },
      { name: "expected_salary", label: "Expected salary", type: "number" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    key: "recruitment/interviews", module: "recruitment", group: "Recruitment", title: "Interviews", singular: "Interview",
    icon: CalendarClock, endpoint: "/recruitment/interviews/", titleField: "candidate_name", ordering: "-scheduled_at",
    description: "Scheduled interviews and panel feedback.",
    columns: [
      { key: "scheduled_at", label: "When", type: "datetime", sort: "scheduled_at" },
      { key: "candidate_name", label: "Candidate" },
      { key: "job_title", label: "Job" },
      { key: "round_name", label: "Round" },
      { key: "mode", label: "Mode", type: "badge" },
      { key: "interviewer_name", label: "Interviewer" },
      { key: "result", label: "Result", type: "badge" },
    ],
    filters: [{ name: "result", label: "Result", options: CHOICES.interviewResult }, { name: "mode", label: "Mode", options: CHOICES.interviewMode }],
    defaults: { mode: "video", result: "pending", duration_minutes: 60, round_name: "Interview" },
    fields: [
      { name: "application", label: "Application", type: "fk", endpoint: "/recruitment/applications/", optionLabel: (a) => `${a.candidate_name} → ${a.job_title}`, required: true, full: true },
      { name: "round_name", label: "Round", required: true },
      { name: "scheduled_at", label: "Scheduled at", type: "datetime", required: true },
      { name: "duration_minutes", label: "Duration (min)", type: "number", min: 15 },
      { name: "mode", label: "Mode", type: "select", options: CHOICES.interviewMode, required: true },
      USER_FK("interviewer", "Interviewer"),
      { name: "result", label: "Result", type: "select", options: CHOICES.interviewResult, required: true },
      { name: "feedback", label: "Feedback", type: "textarea", rows: 4 },
    ],
  },

  // ============================================================ FINANCE
  {
    key: "finance/invoices", module: "finance", group: "Finance", title: "Invoices", singular: "Invoice",
    icon: FileText, endpoint: "/finance/invoices/", titleField: "number", wideForm: true, ordering: "-issue_date",
    description: "Customer billing and receivables.",
    columns: [
      { key: "number", label: "Number", sort: "number" },
      { key: "customer_name", label: "Customer" },
      { key: "issue_date", label: "Issued", type: "date", sort: "issue_date" },
      { key: "due_date", label: "Due", type: "date", sort: "due_date" },
      { key: "total", label: "Total", type: "money" },
      { key: "status", label: "Status", type: "badge" },
    ],
    filters: [{ name: "status", label: "Status", options: CHOICES.invoiceStatus }],
    defaults: { status: "draft", tax_rate: 18, issue_date: today, due_date: () => inDays(30), lines: () => [{ description: "", quantity: 1, unit_price: "" }] },
    detail: (r) => (
      <div className="totals">
        <span>Subtotal <strong>{money(r.subtotal)}</strong></span>
        <span>Tax <strong>{money(r.tax_amount)}</strong></span>
        <span>Total <strong>{money(r.total)}</strong></span>
      </div>
    ),
    fields: [
      { name: "number", label: "Invoice number", placeholder: "Auto-generated", help: "Leave blank to auto-number" },
      { name: "customer_name", label: "Customer", required: true },
      { name: "customer_email", label: "Customer email", type: "email" },
      { name: "status", label: "Status", type: "select", options: CHOICES.invoiceStatus, required: true },
      { name: "issue_date", label: "Issue date", type: "date", required: true },
      { name: "due_date", label: "Due date", type: "date", required: true },
      { name: "tax_rate", label: "Tax rate (%)", type: "number", min: 0 },
      {
        name: "lines", label: "Line items", type: "lines",
        columns: [
          { name: "description", label: "Description" },
          { name: "quantity", label: "Qty", type: "number", width: 90 },
          { name: "unit_price", label: "Unit price", type: "number", width: 140 },
        ],
        amount: (l) => Number(l.quantity || 0) * Number(l.unit_price || 0),
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    actions: [
      { label: "Mark sent", perm: "finance.manage", show: (r) => r.status === "draft", run: (r, api) => api.post(`/finance/invoices/${r.id}/set-status/`, { status: "sent" }) },
      { label: "Mark paid", perm: "finance.manage", show: (r) => ["sent", "overdue"].includes(r.status), run: (r, api) => api.post(`/finance/invoices/${r.id}/set-status/`, { status: "paid" }) },
    ],
  },
  {
    key: "finance/expenses", module: "finance", group: "Finance", title: "Expenses", singular: "Expense", ordering: "-date",
    icon: Receipt, endpoint: "/finance/expenses/", titleField: "payee",
    description: "Spend requests with an approval workflow.",
    lockEdit: (r) => r.status !== "pending",
    columns: [
      { key: "date", label: "Date", type: "date", sort: "date" },
      { key: "payee", label: "Payee" },
      { key: "category", label: "Category", type: "badge" },
      { key: "department_name", label: "Department" },
      { key: "amount", label: "Amount", type: "money", sort: "amount" },
      { key: "submitted_by", label: "Submitted by" },
      { key: "status", label: "Status", type: "badge" },
    ],
    filters: [{ name: "status", label: "Status", options: CHOICES.expenseStatus }, { name: "category", label: "Category", options: CHOICES.expenseCategory }],
    defaults: { date: today, category: "other" },
    fields: [
      { name: "date", label: "Date", type: "date", required: true },
      { name: "payee", label: "Payee", required: true },
      { name: "category", label: "Category", type: "select", options: CHOICES.expenseCategory, required: true },
      { name: "amount", label: "Amount", type: "number", min: 0, required: true },
      DEPT,
      { name: "description", label: "Description", full: true },
      { name: "review_note", label: "Review note", readOnly: true, editOnly: true, full: true },
    ],
    actions: [
      { label: "Approve", perm: "finance.approve", show: (r) => r.status === "pending", run: (r, api) => api.post(`/finance/expenses/${r.id}/approve/`) },
      { label: "Reject", perm: "finance.approve", danger: true, show: (r) => r.status === "pending", confirm: "Reject this expense?", run: (r, api) => api.post(`/finance/expenses/${r.id}/reject/`) },
      { label: "Mark paid", perm: "finance.manage", show: (r) => r.status === "approved", run: (r, api) => api.post(`/finance/expenses/${r.id}/mark-paid/`) },
    ],
  },
  {
    key: "finance/transactions", module: "finance", group: "Finance", title: "Transactions", singular: "Transaction", ordering: "-date",
    icon: ArrowLeftRight, endpoint: "/finance/transactions/", titleField: "reference",
    description: "General ledger postings.",
    columns: [
      { key: "date", label: "Date", type: "date", sort: "date" },
      { key: "account_name", label: "Account" },
      { key: "entry_type", label: "Type", type: "badge" },
      { key: "amount", label: "Amount", type: "money", sort: "amount" },
      { key: "reference", label: "Reference" },
      { key: "description", label: "Description" },
    ],
    filters: [{ name: "entry_type", label: "Type", options: CHOICES.entryType }],
    defaults: { date: today, entry_type: "debit" },
    fields: [
      { name: "date", label: "Date", type: "date", required: true },
      { name: "account", label: "Account", type: "fk", endpoint: "/finance/accounts/", optionLabel: (a) => `${a.code} · ${a.name}`, required: true },
      { name: "entry_type", label: "Entry type", type: "select", options: CHOICES.entryType, required: true },
      { name: "amount", label: "Amount", type: "number", min: 0, required: true },
      { name: "reference", label: "Reference" },
      { name: "description", label: "Description" },
    ],
  },
  {
    key: "finance/accounts", module: "finance", group: "Finance", title: "Chart of Accounts", singular: "Account",
    icon: BookOpen, endpoint: "/finance/accounts/", titleField: "name", ordering: "code",
    description: "Ledger accounts and running balances.",
    columns: [
      { key: "code", label: "Code", sort: "code" },
      { key: "name", label: "Name", sort: "name" },
      { key: "account_type", label: "Type", type: "badge" },
      { key: "balance", label: "Balance", type: "money" },
      { key: "is_active", label: "Active", type: "bool" },
    ],
    filters: [{ name: "account_type", label: "Type", options: CHOICES.accountType }],
    defaults: { account_type: "asset", is_active: true },
    fields: [
      { name: "code", label: "Code", required: true },
      { name: "name", label: "Name", required: true },
      { name: "account_type", label: "Type", type: "select", options: CHOICES.accountType, required: true },
      { name: "is_active", label: "Active", type: "checkbox" },
      { name: "description", label: "Description", full: true },
    ],
  },

  // ============================================================ ERP
  {
    key: "erp/products", module: "erp", group: "ERP", title: "Products", singular: "Product",
    icon: Boxes, endpoint: "/erp/products/", titleField: "name", ordering: "sku",
    description: "Item master with live stock levels.",
    columns: [
      { key: "sku", label: "SKU", sort: "sku" },
      { key: "name", label: "Name", sort: "name" },
      { key: "category", label: "Category" },
      { key: "unit_cost", label: "Cost", type: "money" },
      { key: "unit_price", label: "Price", type: "money", sort: "unit_price" },
      { key: "stock_qty", label: "Stock", sort: "stock_qty", render: (r) => <span className={r.low_stock ? "text-danger strong" : ""}>{r.stock_qty} {r.unit}</span> },
      { key: "reorder_level", label: "Reorder at", type: "number" },
      { key: "preferred_vendor_name", label: "Vendor" },
    ],
    filters: [{ name: "low_stock", label: "Stock", options: [["true", "Low stock only"]] }, { name: "is_active", label: "Status", options: CHOICES.active }],
    defaults: { unit: "pcs", is_active: true, reorder_level: 0, unit_cost: 0, unit_price: 0 },
    fields: [
      { name: "sku", label: "SKU", required: true },
      { name: "name", label: "Name", required: true },
      { name: "category", label: "Category" },
      { name: "unit", label: "Unit", type: "select", options: CHOICES.unit, required: true },
      { name: "unit_cost", label: "Unit cost", type: "number", min: 0 },
      { name: "unit_price", label: "Unit price", type: "number", min: 0 },
      { name: "reorder_level", label: "Reorder level", type: "number", min: 0 },
      { name: "preferred_vendor", label: "Preferred vendor", type: "fk", endpoint: "/erp/vendors/" },
      { name: "is_active", label: "Active", type: "checkbox" },
    ],
  },
  {
    key: "erp/purchase-orders", module: "erp", group: "ERP", title: "Purchase Orders", singular: "Purchase order",
    icon: ShoppingCart, endpoint: "/erp/purchase-orders/", titleField: "number", wideForm: true, ordering: "-order_date",
    description: "Procurement from vendors. Receiving a PO posts stock automatically.",
    lockEdit: (r) => ["received", "cancelled"].includes(r.status),
    columns: [
      { key: "number", label: "Number", sort: "number" },
      { key: "vendor_name", label: "Vendor" },
      { key: "order_date", label: "Ordered", type: "date", sort: "order_date" },
      { key: "expected_date", label: "Expected", type: "date" },
      { key: "total", label: "Total", type: "money" },
      { key: "status", label: "Status", type: "badge" },
    ],
    filters: [{ name: "status", label: "Status", options: CHOICES.poStatus }],
    defaults: { status: "draft", order_date: today, lines: () => [{ product: "", quantity: 1, unit_cost: "" }] },
    fields: [
      { name: "number", label: "PO number", placeholder: "Auto-generated", help: "Leave blank to auto-number" },
      { name: "vendor", label: "Vendor", type: "fk", endpoint: "/erp/vendors/", required: true },
      { name: "status", label: "Status", type: "select", options: CHOICES.poStatus.filter(([v]) => v !== "received"), required: true },
      { name: "order_date", label: "Order date", type: "date", required: true },
      { name: "expected_date", label: "Expected date", type: "date" },
      {
        name: "lines", label: "Lines", type: "lines",
        columns: [
          { name: "product", label: "Product", type: "fk", endpoint: "/erp/products/", optionLabel: (p) => `${p.sku} · ${p.name}`, onPick: (p) => ({ unit_cost: p.unit_cost }) },
          { name: "quantity", label: "Qty", type: "number", width: 90 },
          { name: "unit_cost", label: "Unit cost", type: "number", width: 140 },
        ],
        amount: (l) => Number(l.quantity || 0) * Number(l.unit_cost || 0),
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    actions: [
      { label: "Place order", perm: "erp.manage", show: (r) => r.status === "draft", run: (r, api) => api.post(`/erp/purchase-orders/${r.id}/set-status/`, { status: "ordered" }) },
      { label: "Receive", perm: "erp.manage", show: (r) => ["draft", "ordered"].includes(r.status), confirm: "Receive all goods on this PO? Stock levels will be increased.", run: (r, api) => api.post(`/erp/purchase-orders/${r.id}/receive/`), success: "Goods received, stock updated" },
      { label: "Cancel", perm: "erp.manage", danger: true, show: (r) => ["draft", "ordered"].includes(r.status), confirm: "Cancel this purchase order?", run: (r, api) => api.post(`/erp/purchase-orders/${r.id}/set-status/`, { status: "cancelled" }) },
    ],
  },
  {
    key: "erp/stock-movements", module: "erp", group: "ERP", title: "Stock Movements", singular: "Stock movement",
    icon: Truck, endpoint: "/erp/stock-movements/", noDelete: true, lockEdit: () => true, ordering: "-created_at",
    description: "Immutable inventory ledger. Record goods in, out and adjustments.",
    columns: [
      { key: "created_at", label: "When", type: "datetime", sort: "created_at" },
      { key: "product_name", label: "Product" },
      { key: "movement_type", label: "Type", type: "badge" },
      { key: "quantity", label: "Qty", type: "number" },
      { key: "reference", label: "Reference" },
      { key: "note", label: "Note" },
      { key: "created_by_name", label: "By" },
    ],
    filters: [{ name: "movement_type", label: "Type", options: CHOICES.movementType }],
    defaults: { movement_type: "in", quantity: 1 },
    fields: [
      { name: "product", label: "Product", type: "fk", endpoint: "/erp/products/", optionLabel: (p) => `${p.sku} · ${p.name} (stock ${p.stock_qty})`, required: true, full: true },
      { name: "movement_type", label: "Type", type: "select", options: CHOICES.movementType, required: true },
      { name: "quantity", label: "Quantity", type: "number", required: true, help: "Adjustments may be negative" },
      { name: "reference", label: "Reference" },
      { name: "note", label: "Note" },
    ],
  },
  {
    key: "erp/vendors", module: "erp", group: "ERP", title: "Vendors", singular: "Vendor",
    icon: Building2, endpoint: "/erp/vendors/", titleField: "name", ordering: "name",
    description: "Supplier master data.",
    columns: [
      { key: "name", label: "Name", sort: "name" },
      { key: "contact_name", label: "Contact" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
      { key: "payment_terms_days", label: "Terms (days)", type: "number" },
      { key: "is_active", label: "Active", type: "bool" },
    ],
    filters: [{ name: "is_active", label: "Status", options: CHOICES.active }],
    defaults: { is_active: true, payment_terms_days: 30 },
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "contact_name", label: "Contact person" },
      { name: "email", label: "Email", type: "email" },
      { name: "phone", label: "Phone" },
      { name: "payment_terms_days", label: "Payment terms (days)", type: "number", min: 0 },
      { name: "is_active", label: "Active", type: "checkbox" },
      { name: "address", label: "Address", type: "textarea" },
    ],
  },

  // ============================================================ ADMINISTRATION
  {
    key: "admin/users", module: "admin", group: "Administration", title: "Users", singular: "User", managePerm: "admin.users", viewPerm: "admin.users",
    icon: Users, endpoint: "/auth/users/", titleField: "username", ordering: "username",
    description: "Platform accounts and their role assignments.",
    columns: [
      { key: "username", label: "Username", sort: "username" },
      { key: "name", label: "Name", render: (r) => `${r.first_name} ${r.last_name}`.trim() || "—" },
      { key: "email", label: "Email" },
      { key: "department_name", label: "Department" },
      { key: "role_names", label: "Roles", render: (r) => (r.is_superuser ? "Superuser" : r.role_names.join(", ") || "—"), csv: (r) => r.role_names.join("; ") },
      { key: "is_active", label: "Active", type: "bool" },
      { key: "last_login", label: "Last login", type: "datetime", sort: "last_login" },
    ],
    filters: [{ name: "is_active", label: "Status", options: CHOICES.active }],
    defaults: { is_active: true, roles: [] },
    fields: [
      { name: "username", label: "Username", required: true },
      { name: "email", label: "Email", type: "email" },
      { name: "first_name", label: "First name" },
      { name: "last_name", label: "Last name" },
      { name: "job_title", label: "Job title" },
      { name: "phone", label: "Phone" },
      DEPT,
      { name: "password", label: "Password", type: "password", help: "Required for new users; leave blank to keep current password" },
      { name: "roles", label: "Roles", type: "fkmulti", endpoint: "/auth/roles/" },
      { name: "is_active", label: "Active", type: "checkbox" },
      { name: "is_superuser", label: "Superuser", type: "checkbox", checkboxLabel: "Superuser (bypasses all role checks)" },
    ],
  },
  {
    key: "admin/roles", module: "admin", group: "Administration", title: "Roles & Permissions", singular: "Role", managePerm: "admin.users", viewPerm: "admin.users",
    icon: KeyRound, endpoint: "/auth/roles/", titleField: "name", wideForm: true, ordering: "name",
    description: "Role-based access control: bundle permissions into roles, assign roles to users.",
    columns: [
      { key: "name", label: "Role", sort: "name" },
      { key: "description", label: "Description" },
      { key: "permissions", label: "Permissions", render: (r) => <span className="perm-list">{r.permissions.map((p) => <code key={p}>{p}</code>)}</span>, csv: (r) => r.permissions.join("; ") },
      { key: "user_count", label: "Users", type: "number" },
      { key: "is_system", label: "System", type: "bool" },
    ],
    defaults: { permissions: [] },
    fields: [
      { name: "name", label: "Role name", required: true },
      { name: "description", label: "Description" },
      { name: "permissions", label: "Permissions", type: "permissions" },
    ],
  },
  {
    key: "admin/departments", module: "admin", group: "Administration", title: "Departments", singular: "Department", managePerm: "admin.users", viewPerm: "admin.users",
    icon: Building2, endpoint: "/core/departments/", titleField: "name", ordering: "name",
    description: "Organisational units.",
    columns: [
      { key: "code", label: "Code" },
      { key: "name", label: "Name", sort: "name" },
      { key: "description", label: "Description" },
      { key: "is_active", label: "Active", type: "bool" },
    ],
    defaults: { is_active: true },
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "code", label: "Code", required: true },
      { name: "is_active", label: "Active", type: "checkbox" },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
  {
    key: "admin/audit", module: "admin", group: "Administration", title: "Audit Log", singular: "Audit entry", readOnly: true, viewPerm: "admin.audit",
    icon: History, endpoint: "/core/audit-logs/", ordering: "-timestamp",
    description: "Tamper-evident trail of every change and sign-in.",
    columns: [
      { key: "timestamp", label: "When", type: "datetime", sort: "timestamp" },
      { key: "username", label: "User" },
      { key: "action", label: "Action", type: "badge" },
      { key: "module", label: "Module" },
      { key: "entity", label: "Entity" },
      { key: "entity_id", label: "ID" },
      { key: "description", label: "Description" },
      { key: "ip_address", label: "IP" },
    ],
    filters: [{ name: "action", label: "Action", options: CHOICES.auditAction }, { name: "module", label: "Module", options: [["recruitment", "Recruitment"], ["finance", "Finance"], ["erp", "ERP"], ["admin", "Admin"]] }],
    fields: [
      { name: "username", label: "User" }, { name: "action", label: "Action" }, { name: "entity", label: "Entity" }, { name: "entity_id", label: "Entity ID" },
      { name: "timestamp", label: "Timestamp", type: "datetime" }, { name: "ip_address", label: "IP address" },
      { name: "description", label: "Description", full: true },
      { name: "changes_text", label: "Changes", type: "textarea", rows: 8, value: (r) => JSON.stringify(r.changes, null, 2) },
    ],
  },
];

RESOURCES.forEach((r) => {
  r.viewPerm = r.viewPerm || `${r.module}.view`;
});

export const findResource = (key) => RESOURCES.find((r) => r.key === key);

export const MODULE_META = {
  recruitment: { label: "Recruitment", icon: Briefcase },
  finance: { label: "Finance", icon: Banknote },
  erp: { label: "ERP", icon: Boxes },
};
