import React, { useEffect, useState } from "react";
import { Percent, Info } from "lucide-react";
import { C } from "../theme.js";
import { useTrafficData } from "../context/TrafficDataContext.jsx";

const inputStyle = { width: "100%", height: 36, padding: "0 10px", border: `1px solid ${C.lineStrong}`, borderRadius: 8, fontSize: 13, background: C.surface, color: C.ink };
const label = { fontSize: 11, fontWeight: 700, color: C.inkSoft, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 5, display: "block" };
const money = (n) => `₱${Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Processing fee added on top of every ordinance fine. The rate is copied onto
// each ticket when it is issued, so changing it never changes old tickets.
export default function ProcessingFeeCard() {
  const { feeSetting, updateFeeSetting } = useTrafficData();
  const [enabled, setEnabled] = useState(feeSetting.enabled);
  const [rate, setRate] = useState(String(feeSetting.ratePercent));
  const [basis, setBasis] = useState(feeSetting.legalBasis || "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    setEnabled(feeSetting.enabled);
    setRate(String(feeSetting.ratePercent));
    setBasis(feeSetting.legalBasis || "");
  }, [feeSetting.enabled, feeSetting.ratePercent, feeSetting.legalBasis]);

  const r = Number(rate);
  const rateOk = rate !== "" && Number.isFinite(r) && r >= 0 && r <= 100;
  const sampleFee = rateOk && enabled ? Math.round(50 * r) / 100 : 0;
  const dirty = enabled !== feeSetting.enabled || r !== feeSetting.ratePercent || (basis || "") !== (feeSetting.legalBasis || "");

  const save = async () => {
    if (!rateOk) { setMsg({ error: true, text: "Enter a rate from 0 to 100." }); return; }
    setSaving(true); setMsg(null);
    const res = await updateFeeSetting({ enabled, ratePercent: r, legalBasis: basis });
    setSaving(false);
    setMsg(res.ok ? { text: "Saved. New tickets will use this rate." } : { error: true, text: res.error });
  };

  return (
    <div style={{ background: C.surface, border: `1px solid ${C.line}`, borderRadius: 12, padding: 18, marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: C.accentSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Percent size={15} color={C.accentDark} />
          </div>
          <div>
            <h3 className="et-display" style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Processing fee</h3>
            <div style={{ fontSize: 12, color: C.inkSoft }}>Added on top of every ordinance fine</div>
          </div>
        </div>
        <button
          type="button" role="switch" aria-checked={enabled} aria-label="Processing fee on or off"
          onClick={() => setEnabled(v => !v)}
          style={{ width: 40, height: 22, borderRadius: 999, border: "none", cursor: "pointer", position: "relative", background: enabled ? C.accent : C.lineStrong, flexShrink: 0 }}
        >
          <span style={{ position: "absolute", top: 3, left: enabled ? 21 : 3, width: 16, height: 16, borderRadius: "50%", background: "#fff", transition: "left .15s" }} />
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "140px minmax(0, 1fr)", gap: 12, marginTop: 14 }}>
        <div>
          <span style={label}>Rate (%)</span>
          <input type="number" min="0" max="100" step="0.01" value={rate} disabled={!enabled}
            onChange={e => { setRate(e.target.value); setMsg(null); }}
            style={{ ...inputStyle, background: enabled ? C.surface : C.surfaceSunk }} />
        </div>
        <div>
          <span style={label}>Legal basis (ordinance no.)</span>
          <input value={basis} onChange={e => { setBasis(e.target.value); setMsg(null); }}
            placeholder="SB Ordinance No. 2026-___" style={inputStyle} />
        </div>
      </div>

      <div style={{ marginTop: 12, background: C.surfaceSunk, borderRadius: 8, padding: "9px 11px", fontSize: 12.5, color: C.inkSoft, display: "flex", gap: 7, alignItems: "flex-start" }}>
        <Info size={14} style={{ marginTop: 2, flexShrink: 0 }} />
        <span>
          Example: ₱50.00 fine + {money(sampleFee)} fee = <b style={{ color: C.ink }}>{money(50 + sampleFee)}</b>.
          {" "}A new rate applies only to tickets issued after you save it.
        </span>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12, marginTop: 12 }}>
        {msg && <span style={{ fontSize: 12, color: msg.error ? C.danger : C.successDark }}>{msg.text}</span>}
        {!msg && feeSetting.updatedBy && (
          <span style={{ fontSize: 11.5, color: C.inkFaint }}>Last changed by {feeSetting.updatedBy}</span>
        )}
        <button className="et-btn" onClick={save} disabled={saving || !dirty}
          style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: dirty ? C.accent : C.lineStrong, color: "#fff", fontWeight: 700, fontSize: 12.5 }}>
          {saving ? "Saving..." : "Save fee"}
        </button>
      </div>
    </div>
  );
}
