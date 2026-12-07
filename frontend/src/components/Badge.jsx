import { humanize } from "../utils/format";

const TONES = {
  green: ["open", "paid", "hired", "pass", "approved", "received", "active", "in", "true", "income"],
  amber: ["pending", "on_hold", "sent", "screening", "interview", "ordered", "adjust", "draft"],
  red: ["closed", "rejected", "overdue", "cancelled", "fail", "no_show", "out", "false", "inactive"],
  blue: ["offer", "applied", "asset", "create", "login"],
  violet: ["liability", "equity", "update", "action"],
};

export default function Badge({ value, label }) {
  const v = String(value);
  const tone = Object.keys(TONES).find((k) => TONES[k].includes(v)) || "gray";
  return <span className={`badge badge-${tone}`}>{label || humanize(v)}</span>;
}
