import React from "react";
import { X, QrCode } from "lucide-react";
import { C } from "../theme.js";
import { peso, fmtDate, fmtTime, statusColors } from "../data/geoData.js";
import StatusPill from "./StatusPill.jsx";
import SyncBadge from "./SyncBadge.jsx";
import OffenseBadge from "./OffenseBadge.jsx";
import { useTrafficData } from "../context/TrafficDataContext.jsx";
import { computeOffenses } from "../utils/offenses.js";

function Section({ title, children }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 700, color: C.inkFaint, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>{title}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>{children}</div>
    </div>
  );
}

function Row({ k, v, mono, bold }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13 }}>
      <span style={{ color: C.inkSoft }}>{k}</span>
      <span className={mono ? "et-mono" : ""} style={{ color: C.ink, fontWeight: bold ? 700 : 500, textAlign: "right" }}>{v}</span>
    </div>
  );
}

export default function CitationDrawer({ citation, onClose }) {
  const { citations = [], payments = [] } = useTrafficData();
  const offenseLevel = React.useMemo(() => (citation ? computeOffenses(citations).get(citation.id)?.level : null), [citations, citation]);
  // payment record for this ticket: the settled one if any, otherwise the latest attempt
  const payment = React.useMemo(() => {
    if (!citation) return null;
    const mine = payments.filter(p => p.citationId === citation.id);
    return mine.find(p => p.status === "paid") || mine[0] || null;
  }, [payments, citation]);
  if (!citation) return null;
  const violations = citation.violations?.length
    ? citation.violations
    : [{ id: citation.ordinanceId, code: citation.ordinance?.code, desc: citation.ordinance?.desc || citation.violation, fine: citation.amount }];
  const paidAt = payment ? (payment.verifiedAt || payment.updatedAt || payment.createdAt) : null;
  const sc = statusColors(citation.status);
  return (
    <div style={{
      position: "fixed", top: 0, right: 0, bottom: 0, width: "min(400px, 100vw)", background: C.surface,
      borderLeft: `1px solid ${C.line}`, boxShadow: "-8px 0 24px rgba(20,30,25,0.08)",
      zIndex: 40, overflowY: "auto",
    }} className="et-drawer">
      <div style={{ padding: "18px 20px", borderBottom: `1px solid ${C.line}`, display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <div className="et-mono" style={{ fontSize: 11, color: C.inkFaint, marginBottom: 4 }}>{citation.id}</div>
          <div className="et-display" style={{ fontSize: 19, fontWeight: 600 }}>{citation.ticket || citation.id}</div>
        </div>
        <button className="et-btn" onClick={onClose} style={{ background: "transparent", padding: 6, borderRadius: 6, color: C.inkSoft }}>
          <X size={18} />
        </button>
      </div>

      <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <StatusPill status={citation.status} />
          <SyncBadge synced={citation.synced !== false} />
        </div>

        <Section title="Motorist & vehicle">
          <Row k="Motorist" v={citation.motorist} />
          <Row k="Driver's license" v={citation.license || "—"} />
          <Row k="Contact no." v={citation.phone || "—"} />
          <Row k="Vehicle" v={citation.vehicle?.type || "—"} />
          <Row k="Plate no." v={citation.vehicle?.plate || citation.plateNumber || "—"} mono />
        </Section>

        <Section title={violations.length > 1 ? `Violations (${violations.length})` : "Violation & ordinance"}>
          {violations.map((v, i) => (
            <div key={`${v.id || v.code}-${i}`} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13 }}>
              <span>
                <span style={{ color: C.ink, fontWeight: 600 }}>{v.desc || "—"}</span>
                <span className="et-mono" style={{ display: "block", fontSize: 11, color: C.inkFaint }}>{v.code || "—"}</span>
              </span>
              <span style={{ color: C.ink, fontWeight: 500, whiteSpace: "nowrap" }}>{peso(v.fine)}</span>
            </div>
          ))}
          <Row k="Offense" v={<OffenseBadge level={offenseLevel} quiet />} />
          <Row k="Total fine" v={peso(citation.amount)} bold />
        </Section>

        <Section title="Location">
          <Row k="Barangay" v={citation.barangay?.name || citation.zone || "—"} />
        </Section>

        <Section title="Enforcement">
          <Row k="Issued by" v={citation.enforcer ? `${citation.enforcer.name || citation.officer || "—"}${citation.enforcer.badge ? ` (${citation.enforcer.badge})` : ""}` : (citation.officer || "—")} />
          <Row k="Issued at" v={(() => { const d = citation.issuedAt instanceof Date ? citation.issuedAt : new Date(citation.issuedAt || `${citation.date || ""}T${citation.time || "00:00"}`); return Number.isNaN(d.getTime()) ? `${citation.date || "—"} ${citation.time || ""}` : `${fmtDate(d)}, ${fmtTime(d)}`; })()} />
        </Section>

        <Section title="Payment">
          {payment ? (
            <>
              <Row k="Status" v={payment.statusLabel || payment.status || "—"} bold={payment.status === "paid"} />
              <Row k="Amount paid" v={peso(payment.amount)} />
              <Row k="Method" v={payment.method || "—"} />
              <Row k="Reference no." v={payment.referenceNumber || payment.paymongoIntentId || "—"} mono />
              <Row k={payment.status === "paid" ? "Paid on" : "Last update"} v={paidAt ? `${fmtDate(new Date(paidAt))}, ${fmtTime(new Date(paidAt))}` : "—"} />
              {payment.verifiedBy && <Row k="Verified by" v={payment.verifiedBy} />}
            </>
          ) : (
            <div style={{ fontSize: 12.5, color: C.inkFaint }}>No payment recorded yet.</div>
          )}
        </Section>

        <div style={{
          border: `1px dashed ${C.lineStrong}`, borderRadius: 10, padding: 14,
          display: "flex", alignItems: "center", gap: 12, background: C.surfaceSunk,
        }}>
          <div style={{ width: 44, height: 44, borderRadius: 8, background: C.surface, border: `1px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <QrCode size={22} color={C.inkSoft} />
          </div>
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: C.ink }}>QR citation portal</div>
            <div style={{ fontSize: 11.5, color: C.inkFaint }}>Motorist-facing tracking link (Objective 3)</div>
          </div>
        </div>
      </div>
    </div>
  );
}
