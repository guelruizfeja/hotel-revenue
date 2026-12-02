import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import { applyPlugin } from "jspdf-autotable";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";
import { escapeHtml } from "./_validate.js";
import { construirInformeMensualPDF } from "../src/pdfInformeMensual.js";

applyPlugin(jsPDF);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_DATA_URL = "data:image/png;base64," + readFileSync(path.join(__dirname, "assets", "fastrev-icon-white.png")).toString("base64");

const resend   = new Resend(process.env.RESEND_API_KEY);
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const MESES_FULL = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const pad2   = n => String(n).padStart(2, "0");
const fmt    = (n, dec = 1) => n != null ? Number(n).toFixed(dec) : "—";
const fmtEur = (n) => n != null ? `€${Math.round(n).toLocaleString("es-ES")}` : "—";

function buildHtml(hotel, safeMesNombre, safeAnio, { occ, adr, revpar, revenue_total, presupuesto }) {
  const pct = presupuesto && revenue_total ? Math.round((revenue_total / presupuesto) * 100) : null;
  const pctColor = pct == null ? "#0A2540" : pct >= 100 ? "#059669" : pct >= 80 ? "#C49A0A" : "#DC2626";
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>Informe Mensual — ${hotel}</title>
</head>
<body style="margin:0;padding:0;background:#EEF2F7;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">

<table width="100%" cellpadding="0" cellspacing="0" style="background:#EEF2F7;padding:32px 0;">
<tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">

  <!-- HEADER -->
  <tr><td style="background:#0A2540;border-radius:10px 10px 0 0;padding:28px 32px 22px;text-align:center;">
    <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 100 100" style="display:block;margin:0 auto 10px;">
      <path d="M50,2 L82,17 L98,50 L82,83 L50,98 L18,83 L2,50 L18,17 Z" fill="#ffffff"/>
      <path d="M50,14 L76,27 L86,50 L76,73 L50,86 L24,73 L14,50 L24,27 Z" fill="#0A2540"/>
      <rect x="27" y="25" width="13" height="50" fill="#ffffff"/>
      <rect x="27" y="25" width="40" height="13" fill="#ffffff"/>
      <rect x="27" y="47" width="30" height="11" fill="#ffffff"/>
    </svg>
    <p style="margin:0 0 4px;font-size:11px;font-weight:700;color:rgba(255,255,255,0.5);letter-spacing:2px;text-transform:uppercase;">Cierre Mensual</p>
    <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:#FFFFFF;letter-spacing:1px;">${safeMesNombre} ${safeAnio}</p>
    <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.55);">FastRevenue &nbsp;&#8212;&nbsp; <strong style="color:#FFFFFF;">${hotel}</strong></p>
    <div style="height:2px;background:linear-gradient(90deg,transparent,#D4A017,transparent);margin-top:18px;"></div>
  </td></tr>

  <!-- CUERPO -->
  <tr><td style="background:#FFFFFF;border:1px solid #E2E8F0;border-top:none;padding:32px;">

    <p style="margin:0 0 18px;font-size:15px;color:#374151;line-height:1.7;">
      Estimado/a equipo de <strong style="color:#0A2540;">${hotel}</strong>,
    </p>
    <p style="margin:0 0 18px;font-size:14px;color:#374151;line-height:1.8;">
      Adjuntamos el <strong>informe mensual de ${safeMesNombre} ${safeAnio}</strong> con el análisis completo
      de la actividad de su alojamiento: KPIs del mes, comparativa vs. año anterior, detalle diario,
      evolución de los últimos 12 meses y más.
    </p>

    <!-- Resumen rápido de KPIs -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;background:#F8FAFC;border-radius:8px;overflow:hidden;">
      <tr>
        <td style="padding:14px 16px;text-align:center;width:25%;">
          <p style="margin:0 0 3px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#64748B;">Ocupación</p>
          <p style="margin:0;font-size:20px;font-weight:700;color:#0A2540;">${fmt(occ)}%</p>
        </td>
        <td style="padding:14px 16px;text-align:center;width:25%;border-left:1px solid #E2E8F0;">
          <p style="margin:0 0 3px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#64748B;">ADR</p>
          <p style="margin:0;font-size:20px;font-weight:700;color:#0A2540;">${fmtEur(adr)}</p>
        </td>
        <td style="padding:14px 16px;text-align:center;width:25%;border-left:1px solid #E2E8F0;">
          <p style="margin:0 0 3px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#64748B;">RevPAR</p>
          <p style="margin:0;font-size:20px;font-weight:700;color:#0A2540;">${fmtEur(revpar)}</p>
        </td>
        <td style="padding:14px 16px;text-align:center;width:25%;border-left:1px solid #E2E8F0;">
          <p style="margin:0 0 3px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#64748B;">Rev. Total</p>
          <p style="margin:0;font-size:20px;font-weight:700;color:#0A2540;">${fmtEur(revenue_total)}</p>
          ${pct != null ? `<p style="margin:3px 0 0;font-size:11px;font-weight:700;color:${pctColor};">${pct}% objetivo</p>` : ''}
        </td>
      </tr>
    </table>

    <p style="margin:0 0 8px;font-size:13px;color:#64748B;line-height:1.7;">
      El informe completo en PDF se adjunta a este correo.
      También puede acceder al dashboard en tiempo real desde el enlace de abajo.
    </p>

  </td></tr>

  <!-- FOOTER -->
  <tr><td style="background:#0A2540;border-radius:0 0 10px 10px;padding:14px 32px;">
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td><p style="margin:0;font-size:10px;color:rgba(255,255,255,0.4);">FastRevenue — Tu Partner de Inteligencia Hotelera</p></td>
        <td align="right">
          <a href="https://fastrevenue.app/home" style="font-size:10px;color:#D4A017;text-decoration:none;font-weight:600;">Abrir dashboard &#8594;</a>
        </td>
      </tr>
    </table>
  </td></tr>

  <tr><td align="center" style="padding:14px 0 0;">
    <p style="margin:0;font-size:10px;color:#94A3B8;">
      <a href="mailto:info@fastrevenue.app" style="color:#94A3B8;text-decoration:none;">info@fastrevenue.app</a>
      &nbsp;&#183;&nbsp;
      <a href="https://fastrevenue.app/privacidad" style="color:#94A3B8;text-decoration:none;">Privacidad</a>
    </p>
  </td></tr>

</table>
</td></tr>
</table>

</body>
</html>`;
}

// Cron: día 1 de cada mes a las 06:30 UTC. Envía a cada hotel con suscripción activa el informe
// del mes anterior (PDF adjunto). Reenvío manual con el mismo secreto:
//   GET /api/cron-monthly-report?mes=2026-11[&user=<uuid>]
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();

  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || req.headers["authorization"] !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: "No autorizado" });
  }

  let anio, mes; // mes 1-12
  const mesParam = typeof req.query?.mes === "string" ? req.query.mes : null;
  if (mesParam) {
    const m = /^(d{4})-(d{2})$/.exec(mesParam);
    if (!m || +m[2] < 1 || +m[2] > 12) return res.status(400).json({ error: "mes debe ser YYYY-MM" });
    anio = +m[1]; mes = +m[2];
  } else {
    const now = new Date();
    const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    anio = prev.getUTCFullYear(); mes = prev.getUTCMonth() + 1;
  }
  const userParam = typeof req.query?.user === "string" ? req.query.user : null;

  const inicioMes   = `${anio}-${pad2(mes)}-01`;
  const inicioSig   = mes === 12 ? `${anio + 1}-01-01` : `${anio}-${pad2(mes + 1)}-01`;
  const inicioFetch = `${anio - 1}-${pad2(mes)}-01`; // 12 meses rodantes + mes actual

  let q = supabase.from("suscripciones").select("user_id").in("estado", ["activa", "trial", "cancelando"]);
  if (userParam) q = q.eq("user_id", userParam);
  const { data: suscripciones, error: subErr } = await q;
  if (subErr) return res.status(500).json({ error: "DB: " + subErr.message });

  const results = { sent: 0, skipped: 0, errors: [] };

  for (const { user_id: userId } of (suscripciones || [])) {
    try {
      const { data: { user: authUser } } = await supabase.auth.admin.getUserById(userId);
      if (!authUser?.email) { results.skipped++; continue; }
      const email = authUser.email;

      const [{ data: hotelRow }, { data: produccion, error: prodErr }, { data: presupuesto }] = await Promise.all([
        supabase.from("hoteles").select("nombre,habitaciones").eq("id", userId).maybeSingle(),
        supabase.from("produccion_diaria")
          .select("fecha,hab_ocupadas,hab_disponibles,revenue_hab,revenue_fnb,revenue_total")
          .eq("hotel_id", userId).gte("fecha", inicioFetch).lt("fecha", inicioSig).order("fecha"),
        supabase.from("presupuesto").select("mes,anio,occ_ppto,adr_ppto,revpar_ppto,rev_total_ppto").eq("hotel_id", userId),
      ]);
      if (prodErr) throw new Error("DB produccion: " + prodErr.message);

      const rowsMes = (produccion || []).filter(r => r.fecha >= inicioMes && r.fecha < inicioSig);
      if (!rowsMes.length) { results.skipped++; continue; }

      let habOcu = 0, habDis = 0, revHab = 0, revTot = 0;
      for (const r of rowsMes) {
        habOcu += r.hab_ocupadas || 0; habDis += r.hab_disponibles || 0;
        revHab += r.revenue_hab || 0;  revTot += r.revenue_total || 0;
      }
      const ppto = (presupuesto || []).find(p => p.anio === anio && p.mes === mes);
      const kpis = {
        occ:    habDis > 0 ? habOcu / habDis * 100 : null,
        adr:    habOcu > 0 ? revHab / habOcu : null,
        revpar: habDis > 0 ? revHab / habDis : null,
        revenue_total: Math.round(revTot),
        presupuesto: ppto?.rev_total_ppto ?? null,
      };

      const hotelNombre = hotelRow?.nombre || "Mi Hotel";
      const mesNombre   = MESES_FULL[mes - 1];

      const attachments = [];
      try {
        const doc = construirInformeMensualPDF(jsPDF, { produccion, presupuesto, hotel: hotelRow }, mes - 1, anio, hotelNombre, LOGO_DATA_URL);
        attachments.push({ filename: `Informe_${mesNombre}_${anio}.pdf`, content: Buffer.from(doc.output("arraybuffer")) });
      } catch (pdfErr) {
        results.errors.push({ userId, error: "PDF: " + pdfErr.message });
      }

      const hotel = escapeHtml(hotelNombre);
      const { error: sendErr } = await resend.emails.send({
        from: "FastRevenue <info@fastrevenue.app>",
        to: email,
        subject: `Informe Mensual ${mesNombre} ${anio} — ${hotelNombre}`,
        html: buildHtml(hotel, mesNombre, anio, kpis),
        attachments,
        headers: {
          "X-Entity-Ref-ID": `cron-monthly-${userId}-${anio}-${pad2(mes)}`,
          "List-Unsubscribe": "<mailto:info@fastrevenue.app?subject=unsubscribe>",
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
      if (sendErr) results.errors.push({ userId, error: sendErr.message });
      else results.sent++;
    } catch (e) {
      results.errors.push({ userId, error: e.message });
    }
  }

  res.status(200).json({ ok: true, mes: `${anio}-${pad2(mes)}`, ...results });
}
