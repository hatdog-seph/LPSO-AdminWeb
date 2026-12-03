import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle2, AlertCircle, Lock, Info, Check } from "lucide-react";
import { C } from "../theme.js";
import { useTrafficData } from "../context/TrafficDataContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const money = (n) => `₱${Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const inputStyle = { width: "100%", height: 38, padding: "0 11px", border: `1px solid ${C.lineStrong}`, borderRadius: 8, fontSize: 13, background: C.surface, color: C.ink };
const label = { fontSize: 11, fontWeight: 700, color: C.inkSoft, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 5, display: "block" };

// "YYYY-MM-DDTHH:mm" in this computer's local time, for <input type="datetime-local">
function localNow() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function Line({ k, v, mono, bold }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "3px 0", fontSize: 13 }}>
      <span style={{ color: C.inkSoft }}>{k}</span>
      <span className={mono ? "et-mono" : ""} style={{ color: C.ink, fontWeight: bold ? 700 : 500, textAlign: "right" }}>{v}</span>
    </div>
  );
}

/**
 * Record a face-to-face cash payment made at the LPSO office.
 * Typing a ticket number or motorist name finds the citation; Pay saves the payment and
 * hands the new payment back through onPaid so the receipt can open.
 */
export default function OfflinePaymentDialog({ onClose, onPaid }) {
  const { citations = [], payments = [], recordOfflinePayment } = useTrafficData();
  const { user } = useAuth();
  const [ticket, setTicket] = useState("");
  const [pickedId, setPickedId] = useState(null); // ticket chosen from the search list
  const [paidAt, setPaidAt] = useState(localNow);
  const [receivedBy, setReceivedBy] = useState(user?.name || user?.email || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const typed = ticket.trim().toUpperCase();
  const citation = useMemo(() => {
    if (pickedId) return citations.find(c => c.id === pickedId) || null;
    return typed ? citations.find(c => (c.ticket || "").toUpperCase() === typed) || null : null;
  }, [citations, typed, pickedId]);

  // search by part of the ticket number or the motorist's name (case-insensitive);
  // unpaid tickets first, newest first
  const matches = useMemo(() => {
    const q = ticket.trim().toLowerCase().replace(/\s+/g, " ");
    if (citation || q.length < 2) return [];
    return citations
      .filter(c => (c.ticket || "").toLowerCase().includes(q) || (c.motorist || "").toLowerCase().replace(/\s+/g, " ").includes(q))
      .sort((a, b) => (a.status === "Settled") - (b.status === "Settled") || String(b.issuedAt).localeCompare(String(a.issuedAt)))
      .slice(0, 6);
  }, [citations, ticket, citation]);
  const alreadyPaid = !!citation && (
    citation.status === "Settled" ||
    payments.some(p => p.citationId === citation.id && (p.status === "paid" || p.status === "verified"))
  );

  const violations = citation?.violations?.length
    ? citation.violations
    : citation ? [{ code: citation.ordinance?.code, desc: citation.violation, fine: citation.fine }] : [];

  const canPay = !!citation && !alreadyPaid && !!paidAt && !saving;

  const pay = async () => {
    if (!citation) { setError("Search for and select a ticket first."); return; }
    setSaving(true); setError("");
    const res = await recordOfflinePayment({ ticketNumber: citation.ticket, paidAt, receivedBy });
    setSaving(false);
    if (!res.ok) { setError(res.error); return; }
    onPaid?.(res.payment, citation);
  };

  let lookup = null;
  if (typed && !citation && !matches.length && typed.length >= 2) lookup = { tone: "danger", icon: AlertCircle, text: "No match found" };
  else if (citation && alreadyPaid) lookup = { tone: "danger", icon: AlertCircle, text: "Already paid" };
  else if (citation) lookup = { tone: "success", icon: CheckCircle2, text: "Found" };

  return createPortal(
    <div onMouseDown={e => { if (e.target === e.currentTarget && !saving) onClose(); }}
      style={{ position: "fixed", inset: 0, background: "rgba(16,42,67,0.55)", zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="offline-pay-title"
        style={{ background: C.surface, borderRadius: 12, width: "min(500px, 100%)", maxHeight: "calc(100vh - 32px)", overflowY: "auto", boxShadow: "0 18px 48px rgba(16,42,67,0.25)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "16px 20px", borderBottom: `1px solid ${C.line}` }}>
          <div>
            <div id="offline-pay-title" className="et-display" style={{ fontSize: 18, fontWeight: 600 }}>Record Offline Payment</div>
            <div style={{ fontSize: 12.5, color: C.inkSoft }}>Cash paid at the LPSO office</div>
          </div>
          <button className="et-btn" onClick={onClose} disabled={saving} aria-label="Close"
            style={{ background: "transparent", padding: 6, borderRadius: 6, color: C.inkSoft }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: "16px 20px" }}>
          <label style={label} htmlFor="offline-ticket">Ticket number or motorist name</label>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <input id="offline-ticket" autoFocus value={ticket} placeholder="LPSO-2026-0000-0000 or Juan Dela Cruz"
              onChange={e => { setTicket(e.target.value); setPickedId(null); setError(""); }}
              style={{ ...inputStyle, flex: 1, borderColor: citation && !alreadyPaid ? C.accent : C.lineStrong }} />
            {lookup && (
              <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", color: lookup.tone === "success" ? C.success : C.danger }}>
                <lookup.icon size={15} /> {lookup.text}
              </span>
            )}
          </div>

          {matches.length > 0 && (
            <div style={{ marginTop: 8, border: `1px solid ${C.line}`, borderRadius: 10, overflow: "hidden" }}>
              {matches.map((c, i) => {
                const paid = c.status === "Settled";
                return (
                  <button key={c.id} type="button" className="et-btn"
                    onClick={() => { setPickedId(c.id); setTicket(c.ticket); setError(""); }}
                    style={{
                      width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10,
                      padding: "9px 12px", background: C.surface, textAlign: "left",
                      borderTop: i ? `1px solid ${C.line}` : "none",
                    }}>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: C.ink }}>{c.motorist}</span>
                      <span className="et-mono" style={{ display: "block", fontSize: 11.5, color: C.inkSoft }}>{c.ticket} · {c.date || "—"}</span>
                    </span>
                    <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: C.ink }}>{money(c.amount)}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: paid ? C.successDark : C.danger }}>{paid ? "Paid" : c.status}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {citation && (
            <div style={{ marginTop: 14, background: C.surfaceSunk, borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontWeight: 700, fontSize: 13 }}>Citation details</span>
                <span style={{
                  fontSize: 11, fontWeight: 700, padding: "2px 9px", borderRadius: 999,
                  background: alreadyPaid ? C.successSoft : C.dangerSoft, color: alreadyPaid ? C.successDark : C.danger,
                }}>{citation.status}</span>
              </div>
              <Line k="Motorist" v={citation.motorist} />
              <Line k="License no." v={citation.license || "—"} mono />
              <Line k="Vehicle" v={citation.vehicle ? `${citation.vehicle.type || "—"} · ${citation.vehicle.plate || "—"}` : (citation.plateNumber || "—")} />
              <Line k="Issued" v={citation.date ? `${citation.date} · ${citation.time}` : "—"} />
              <div style={{ borderTop: `1px solid ${C.lineStrong}`, margin: "8px 0 4px" }} />
              {violations.map((v, i) => (
                <Line key={`${v.code}-${i}`} k={v.desc || v.code || "Violation"} v={money(v.fine)} />
              ))}
              {citation.fee > 0 && <Line k={`Processing fee (${citation.feeRate}%)`} v={money(citation.fee)} />}
              <div style={{ borderTop: `1px solid ${C.lineStrong}`, marginTop: 4, paddingTop: 4 }}>
                <Line k="Total amount due" v={money(citation.amount)} bold />
              </div>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 12, marginTop: 14 }}>
            <div>
              <span style={label}>Receipt no.</span>
              <div className="et-mono" style={{ ...inputStyle, display: "flex", alignItems: "center", background: C.surfaceSunk, color: C.inkSoft, fontSize: 12 }}>
                Generated on Pay
              </div>
            </div>
            <div>
              <span style={label}>Amount received</span>
              <div style={{ ...inputStyle, display: "flex", alignItems: "center", gap: 7, background: C.surfaceSunk, color: C.inkSoft }}>
                <Lock size={13} /> {citation ? money(citation.amount) : "—"}
              </div>
            </div>
            <div>
              <label style={label} htmlFor="offline-paid-at">Date and time paid</label>
              <input id="offline-paid-at" type="datetime-local" value={paidAt} max={localNow()}
                onChange={e => setPaidAt(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={label} htmlFor="offline-received-by">Received by</label>
              <input id="offline-received-by" value={receivedBy} onChange={e => setReceivedBy(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div style={{ marginTop: 10, fontSize: 12, color: C.inkSoft, display: "flex", gap: 6, alignItems: "flex-start" }}>
            <Info size={13} style={{ marginTop: 2, flexShrink: 0 }} />
            <span>This payment will be recorded as Cash (Office). The amount is fixed to the total due, a receipt number is issued automatically, and the citation will be marked as Settled in all systems.</span>
          </div>

          {error && (
            <div style={{ marginTop: 12, padding: "9px 11px", borderRadius: 8, background: C.dangerSoft, color: C.danger, fontSize: 12.5 }}>{error}</div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: "12px 20px", borderTop: `1px solid ${C.line}`, background: C.bg, borderRadius: "0 0 12px 12px" }}>
          <button className="et-btn" onClick={onClose} disabled={saving}
            style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${C.lineStrong}`, background: C.surface, color: C.ink, fontWeight: 600 }}>
            Cancel
          </button>
          <button className="et-btn" onClick={pay} disabled={!canPay}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "9px 18px", borderRadius: 8, border: "none", background: canPay ? C.success : C.lineStrong, color: "#fff", fontWeight: 700, cursor: canPay ? "pointer" : "not-allowed" }}>
            <Check size={15} /> {saving ? "Saving..." : citation ? `Pay ${money(citation.amount)}` : "Pay"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
