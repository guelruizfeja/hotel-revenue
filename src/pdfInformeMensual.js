// Generador del PDF del informe mensual. Compartido entre el navegador (descarga manual)
// y el servidor (cron mensual). Recibe el constructor jsPDF ya con el plugin autotable aplicado.
export function construirInformeMensualPDF(jsPDF, datos, mes, anio, hotelNombre, logoDataUrl = null) {
  const MESES_FULL = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const MESES_C    = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
  const { produccion, presupuesto } = datos;
  const fmt  = n => n != null ? Math.round(n).toLocaleString("es-ES") : "—";
  const fmtP = n => n != null ? parseFloat(n).toFixed(1) + "%" : "—";

  const getMes = (mIdx, aIdx) => {
    const d = (produccion||[]).filter(r => {
      const f = new Date(r.fecha+"T00:00:00");
      return f.getMonth()===mIdx && f.getFullYear()===aIdx;
    });
    const habOcu = d.reduce((a,r)=>a+(r.hab_ocupadas||0),0);
    const habDis = d.reduce((a,r)=>a+(r.hab_disponibles||0),0);
    const revH   = d.reduce((a,r)=>a+(r.revenue_hab||0),0);
    const revFnb = d.reduce((a,r)=>a+(r.revenue_fnb||0),0);
    const revTot = d.reduce((a,r)=>a+(r.revenue_total||0),0);
    return { d, habOcu, habDis, revH, revFnb, revTot,
      occ:    habDis>0 ? (habOcu/habDis*100) : 0,
      adr:    habOcu>0 ? revH/habOcu : 0,
      revpar: habDis>0 ? revH/habDis : 0,
      trevpar:habDis>0 ? (revH+revFnb)/habDis : 0,
    };
  };

  const mesAct = getMes(mes, anio);
  const mesPrev = getMes(mes===0?11:mes-1, mes===0?anio-1:anio);

  const rodantes = Array.from({length:12},(_,i)=>{
    const total = mes-11+i;
    const mIdx  = ((total%12)+12)%12;
    const aIdx  = anio + Math.floor(total/12);
    const md = getMes(mIdx, aIdx);
    const pp = (presupuesto||[]).find(p=>p.mes===mIdx+1 && p.anio===aIdx);
    return { mes: MESES_C[mIdx], anio: aIdx, ...md, ppto: pp };
  }).filter(r=>r.habOcu>0||r.revTot>0);

  const diasMes = mesAct.d.sort((a,b)=>new Date(a.fecha)-new Date(b.fecha)).map(d=>{
    const f = new Date(d.fecha+"T00:00:00");
    const habDis = d.hab_disponibles || datos.hotel?.habitaciones || 30;
    return {
      dia:   f.getDate(),
      sem:   ["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"][f.getDay()],
      occ:   habDis>0?(d.hab_ocupadas/habDis*100).toFixed(1):0,
      adr:   d.hab_ocupadas>0?Math.round(d.revenue_hab/d.hab_ocupadas):0,
      revpar:habDis>0?Math.round(d.revenue_hab/habDis):0,
      revTot:Math.round(d.revenue_total||0),
    };
  });

  const pptoMes = (presupuesto||[]).find(p=>p.mes===mes+1 && p.anio===anio);
  const pptoVsReal = pptoMes ? {
    occ:   pptoMes.occ_ppto       ? (mesAct.occ    - pptoMes.occ_ppto).toFixed(1)                                : null,
    adr:   pptoMes.adr_ppto       ? ((mesAct.adr    - pptoMes.adr_ppto)   / pptoMes.adr_ppto   * 100).toFixed(1) : null,
    revpar:pptoMes.revpar_ppto     ? ((mesAct.revpar  - pptoMes.revpar_ppto)/ pptoMes.revpar_ppto * 100).toFixed(1) : null,
    rev:   pptoMes.rev_total_ppto  ? ((mesAct.revTot - pptoMes.rev_total_ppto)/pptoMes.rev_total_ppto*100).toFixed(1) : null,
  } : null;

  const diffPct = (curr, prev) => prev > 0 ? ((curr-prev)/prev*100).toFixed(1) : null;
  const occDiff  = diffPct(mesAct.occ, mesPrev.occ);
  const adrDiff  = diffPct(mesAct.adr, mesPrev.adr);
  const revDiff  = diffPct(mesAct.revTot, mesPrev.revTot);
  const tendOcc  = occDiff  ? (parseFloat(occDiff)>=0  ? `subió un ${occDiff}%`  : `bajó un ${Math.abs(occDiff)}%`)  : "sin comparativa";
  const tendAdr  = adrDiff  ? (parseFloat(adrDiff)>=0  ? `subió un ${adrDiff}%`  : `bajó un ${Math.abs(adrDiff)}%`)  : "sin comparativa";
  const tendRev  = revDiff  ? (parseFloat(revDiff)>=0  ? `aumentó un ${revDiff}%` : `cayó un ${Math.abs(revDiff)}%`) : "sin comparativa";
  const mejorDia = diasMes.length>0 ? diasMes.reduce((a,b)=>parseFloat(a.occ)>parseFloat(b.occ)?a:b) : null;
  const peorDia  = diasMes.length>0 ? diasMes.reduce((a,b)=>parseFloat(a.occ)<parseFloat(b.occ)?a:b) : null;
  const pptoOk   = pptoVsReal?.rev ? parseFloat(pptoVsReal.rev) >= 0 : null;

  const resumenIA = [
    `El mes de ${MESES_FULL[mes]} ${anio} cerró con una ocupación del ${mesAct.occ.toFixed(1)}%, un ADR de €${Math.round(mesAct.adr)} y un RevPAR de €${Math.round(mesAct.revpar)}, generando un revenue total de €${fmt(mesAct.revTot)}. Respecto al mes anterior, la ocupación ${tendOcc}, el ADR ${tendAdr} y el revenue ${tendRev}.`,
    pptoVsReal ? `En cuanto al cumplimiento presupuestario, el revenue total ${pptoOk?"superó":"no alcanzó"} el objetivo con una desviación del ${pptoVsReal.rev}%.${pptoVsReal.occ ? ` La ocupación se situó ${parseFloat(pptoVsReal.occ)>=0?"por encima":"por debajo"} del objetivo en ${Math.abs(pptoVsReal.occ)} pp.` : ""} El ADR ${parseFloat(pptoVsReal.adr)>=0?"superó":"estuvo por debajo de"} el presupuesto en un ${Math.abs(pptoVsReal.adr)}% y el RevPAR se desvió un ${pptoVsReal.revpar}% respecto al objetivo.` : `No se dispone de datos presupuestarios para este mes, por lo que no es posible realizar la comparativa vs objetivo.`,
    mejorDia && peorDia ? `El día de mayor ocupación fue el ${mejorDia.dia} con un ${mejorDia.occ}% de ocupación y un ADR de €${mejorDia.adr}. Por el contrario, el día más débil fue el ${peorDia.dia} con un ${peorDia.occ}% de ocupación, lo que sugiere oportunidades de mejora en la captación de demanda en esos períodos.` : "",
    `El TRevPAR del mes se situó en €${Math.round(mesAct.trevpar)}, con los ingresos de habitaciones representando el grueso del revenue total. Para el próximo mes se recomienda ${mesAct.occ < 70 ? "reforzar la estrategia de captación y revisar la política de precios para mejorar la ocupación" : mesAct.adr < mesPrev.adr ? "mantener la ocupación alcanzada y trabajar en incrementar el ADR mediante upselling y segmentación de tarifas" : "consolidar la estrategia actual que está mostrando resultados positivos tanto en ocupación como en precio medio"}.`
  ].filter(Boolean).join("\n\n");


  const doc = new jsPDF({ orientation:"portrait", unit:"mm", format:"a4" });
  const W=210; const M=14; let y=M;

  const azul   = [10,37,64];
  const negro  = [10,10,10];
  const gris   = [55,70,90];
  const grisCl = [210,218,230];
  const verde  = [5,150,105];
  const rojo   = [220,38,38];
  const dorado = [212,160,23];

  const addPage = () => { doc.addPage(); y=M; };
  const checkY  = (needed=20) => { if(y+needed>285) addPage(); };

  // ── HEADER (mismo formato que el informe diario) ──
  const hdrH = 26;
  doc.setFillColor(...azul); doc.rect(0, 0, W, hdrH, "F");
  doc.setFontSize(6.5); doc.setFont("helvetica","normal"); doc.setTextColor(130,145,165);
  doc.text("INFORME MENSUAL DE REVENUE", W/2, 7, { align:"center" });
  doc.setFontSize(15); doc.setFont("helvetica","bold"); doc.setTextColor(255,255,255);
  doc.text((hotelNombre||"Mi Hotel").toUpperCase(), W/2, 16, { align:"center" });
  doc.setFontSize(8); doc.setFont("helvetica","normal"); doc.setTextColor(160,175,190);
  doc.text(`${MESES_FULL[mes]} ${anio}`, W/2, 23, { align:"center" });
  if (logoDataUrl) {
    try { const lW=9, lH=9; doc.addImage(logoDataUrl, "PNG", W-lW-3, 3, lW, lH); } catch(_) {}
  }
  y = hdrH + 1 + 6;

  // ── CUMPLIMIENTO DEL MES (vs Presupuesto) ──
  if (pptoVsReal) {
    const occPct2 = pptoMes?.occ_ppto ? Math.round(mesAct.occ / pptoMes.occ_ppto * 100) : null;
    const adrPct2 = pptoMes?.adr_ppto ? Math.round(mesAct.adr / pptoMes.adr_ppto * 100) : null;
    const revPct2 = pptoMes?.rev_total_ppto ? Math.round(mesAct.revTot / pptoMes.rev_total_ppto * 100) : null;
    doc.setFontSize(8); doc.setFont("helvetica","bold"); doc.setTextColor(...gris);
    doc.text("CUMPLIMIENTO DEL MES", M, y);
    doc.setFont("helvetica","normal");
    doc.text("(vs Presupuesto)", M+47, y);
    y += 4;
    const kmH = 22;
    doc.setFillColor(255,255,255); doc.setDrawColor(...grisCl);
    doc.roundedRect(M, y, W-M*2, kmH, 2, 2, "FD");
    const kmDefs = [
      { lbl:"OCUPACIÓN",     val: fmtP(mesAct.occ),      ppto: pptoMes?.occ_ppto?fmtP(pptoMes.occ_ppto):"—",             pct: occPct2 },
      { lbl:"ADR",           val: "€"+fmt(mesAct.adr),    ppto: pptoMes?.adr_ppto?"€"+fmt(pptoMes.adr_ppto):"—",         pct: adrPct2 },
      { lbl:"REVENUE TOTAL", val: "€"+fmt(mesAct.revTot), ppto: pptoMes?.rev_total_ppto?"€"+fmt(pptoMes.rev_total_ppto):"—", pct: revPct2 },
    ];
    const kmCW = (W-M*2)/3;
    kmDefs.forEach((k,i)=>{
      const kx = M + i*kmCW + kmCW/2;
      if (i>0) { doc.setDrawColor(...grisCl); doc.line(M+i*kmCW, y+2, M+i*kmCW, y+kmH-2); }
      doc.setFontSize(6.5); doc.setFont("helvetica","bold"); doc.setTextColor(...gris);
      doc.text(k.lbl, kx, y+5, { align:"center" });
      const pptoCol = k.pct==null ? gris : k.pct>=100 ? verde : k.pct>=75 ? dorado : rojo;
      doc.setFontSize(12); doc.setFont("helvetica","bold"); doc.setTextColor(...negro);
      doc.text(k.val, kx, y+14, { align:"center" });
      doc.setFontSize(6); doc.setFont("helvetica","normal"); doc.setTextColor(...pptoCol);
      doc.text(`ppto: ${k.ppto}`, kx, y+20, { align:"center", maxWidth: kmCW-4 });
    });
    y += kmH + 8;
  }

  // ── KPIs DEL MES (vs Mes Anterior) ──
  checkY(35);
  doc.setFontSize(8); doc.setFont("helvetica","bold"); doc.setTextColor(...gris);
  doc.text("KPIs DEL MES", M, y);
  doc.setFont("helvetica","normal");
  doc.text("(vs Mes Anterior)", M+27, y);
  y += 4;
  const kH = 27;
  doc.setFillColor(255,255,255); doc.setDrawColor(...grisCl);
  doc.roundedRect(M, y, W-M*2, kH, 2, 2, "FD");
  const occD = mesAct.occ!=null && mesPrev.occ!=null ? mesAct.occ - mesPrev.occ : null;
  const adrD = mesAct.adr!=null && mesPrev.adr!=null ? mesAct.adr - mesPrev.adr : null;
  const rvpD = mesAct.revpar!=null && mesPrev.revpar>0 ? (mesAct.revpar-mesPrev.revpar)/mesPrev.revpar*100 : null;
  const trvD = mesAct.trevpar!=null && mesPrev.trevpar>0 ? (mesAct.trevpar-mesPrev.trevpar)/mesPrev.trevpar*100 : null;
  const kpiDefs = [
    { lbl:"OCUPACIÓN", val: fmtP(mesAct.occ),      delta:occD, dfmt:n=>(n>=0?"+":"")+n.toFixed(1)+" pp" },
    { lbl:"ADR",       val: "€"+fmt(mesAct.adr),    delta:adrD, dfmt:n=>(n>=0?"+€":"-€")+Math.abs(n).toFixed(1) },
    { lbl:"REVPAR",    val: "€"+fmt(mesAct.revpar), delta:rvpD, dfmt:n=>(n>=0?"+":"")+n.toFixed(1)+"%" },
    { lbl:"TREVPAR",   val: "€"+fmt(mesAct.trevpar),delta:trvD, dfmt:n=>(n>=0?"+":"")+n.toFixed(1)+"%" },
  ];
  const kColW = (W-M*2)/4;
  kpiDefs.forEach((k,i)=>{
    const kx = M + i*kColW + kColW/2;
    if (i>0) { doc.setDrawColor(...grisCl); doc.line(M+i*kColW, y+4, M+i*kColW, y+kH-4); }
    doc.setFontSize(6.5); doc.setFont("helvetica","bold"); doc.setTextColor(...gris);
    doc.text(k.lbl, kx, y+5, { align:"center" });
    doc.setFontSize(12); doc.setFont("helvetica","bold"); doc.setTextColor(...negro);
    doc.text(k.val, kx, y+14, { align:"center" });
    if (k.delta!=null) {
      doc.setFontSize(7.5); doc.setFont("helvetica","bold"); doc.setTextColor(...(k.delta>=0?verde:rojo));
      doc.text(k.dfmt(k.delta), kx, y+21, { align:"center" });
    }
  });
  y += kH + 8;

  checkY(40);
  doc.setTextColor(...azul); doc.setFontSize(13); doc.setFont("helvetica","bold");
  doc.text("Análisis IA del Mes", M, y); y+=6;
  doc.setDrawColor(...grisCl); doc.line(M,y,W-M,y); y+=5;
  doc.setFillColor(248,250,253);
  doc.setFontSize(10);
  const lines = doc.splitTextToSize(resumenIA, W-M*2-8);
  doc.roundedRect(M, y, W-M*2, lines.length*5.2+8, 2, 2, "F");
  doc.setTextColor(...negro); doc.setFont("helvetica","normal");
  doc.text(lines, M+4, y+6.5, { lineHeightFactor: 1.4 });
  y += lines.length*5.2+14;

  checkY(60);
  doc.setTextColor(...azul); doc.setFontSize(13); doc.setFont("helvetica","bold");
  doc.text("Resumen Últimos 12 Meses", M, y); y+=6;
  doc.setDrawColor(...grisCl); doc.line(M,y,W-M,y); y+=3;
  doc.autoTable({
    startY: y,
    head: [["Mes","Ocup.","ADR","RevPAR","TRevPAR","Rev. Hab.","Rev. Total"]],
    body: rodantes.map(r=>[
      r.mes+(r.anio!==anio?" "+r.anio:""),
      fmtP(r.occ), "€"+fmt(r.adr), "€"+fmt(r.revpar),
      "€"+fmt(r.trevpar), "€"+fmt(r.revH), "€"+fmt(r.revTot)
    ]),
    styles: { fontSize:9, cellPadding:2.7, textColor:negro },
    headStyles: { fillColor:azul, textColor:[255,255,255], fontStyle:"bold" },
    alternateRowStyles: { fillColor:[248,250,253] },
    margin: { left:M, right:M },
  });
  y = doc.lastAutoTable.finalY + 10;

  checkY(20);
  doc.setTextColor(...azul); doc.setFontSize(13); doc.setFont("helvetica","bold");
  doc.text(`Detalle Diario — ${MESES_FULL[mes]} ${anio}`, M, y); y+=6;
  doc.setDrawColor(...grisCl); doc.line(M,y,W-M,y); y+=3;
  doc.autoTable({
    startY: y,
    head: [["Día","","Ocup.","ADR","RevPAR","Rev. Total"]],
    body: diasMes.map(d=>[d.dia, d.sem, d.occ+"%", "€"+d.adr, "€"+d.revpar, "€"+fmt(d.revTot)]),
    styles: { fontSize:8.5, cellPadding:2.2, textColor:negro },
    headStyles: { fillColor:azul, textColor:[255,255,255], fontStyle:"bold" },
    alternateRowStyles: { fillColor:[248,250,253] },
    columnStyles: { 1:{ textColor:gris, fontStyle:"italic" } },
    margin: { left:M, right:M },
    didParseCell: (d)=>{
      if(d.section==="body" && d.column.index===2){
        const v = parseFloat(d.cell.raw);
        d.cell.styles.textColor = v>=80?verde:v<50?rojo:negro;
        d.cell.styles.fontStyle = "bold";
      }
    }
  });

  // ── GRÁFICA OCUPACIÓN DIARIA (barras) ──
  addPage();
  doc.setTextColor(...azul); doc.setFontSize(13); doc.setFont("helvetica","bold");
  doc.text(`Evolución Diaria — Ocupación & ADR`, M, y); y+=6;
  doc.setDrawColor(...grisCl); doc.line(M,y,W-M,y); y+=6;

  if(diasMes.length > 0) {
    const chartW = W-M*2;
    const chartH = 45;
    const barW = Math.min(6, chartW/diasMes.length - 1);
    const gap = chartW/diasMes.length;
    const maxOcc = 100;
    const maxAdr = Math.max(...diasMes.map(d=>d.adr)) * 1.15;

    // Fondo gráfica
    doc.setFillColor(248,250,253);
    doc.rect(M, y, chartW, chartH, "F");
    doc.setDrawColor(...grisCl);
    doc.rect(M, y, chartW, chartH, "S");

    // Líneas guía horizontales
    [25,50,75,100].forEach(pct => {
      const ly = y + chartH - (pct/maxOcc)*chartH;
      doc.setDrawColor(220,220,220); doc.setLineWidth(0.1);
      doc.line(M, ly, M+chartW, ly);
      doc.setTextColor(...negro); doc.setFontSize(6.5); doc.setFont("helvetica","bold");
      doc.text(pct+"%", M-4, ly+1, {align:"right"});
    });

    // Barras ocupación
    diasMes.forEach((d,i) => {
      const bx = M + i*gap + gap/2 - barW/2;
      const bh = (parseFloat(d.occ)/maxOcc) * chartH;
      const by = y + chartH - bh;
      const color = parseFloat(d.occ)>=80 ? verde : parseFloat(d.occ)<50 ? rojo : azul;
      doc.setFillColor(...color);
      doc.rect(bx, by, barW, bh, "F");
    });

    // Línea ADR
    doc.setDrawColor(232,93,4); doc.setLineWidth(0.6);
    diasMes.forEach((d,i) => {
      if(i===0) return;
      const x1 = M + (i-1)*gap + gap/2;
      const x2 = M + i*gap + gap/2;
      const y1 = y + chartH - (diasMes[i-1].adr/maxAdr)*chartH;
      const y2 = y + chartH - (d.adr/maxAdr)*chartH;
      doc.line(x1, y1, x2, y2);
    });

    // Eje X días
    doc.setTextColor(...negro); doc.setFontSize(6.5); doc.setFont("helvetica","bold");
    diasMes.forEach((d,i) => {
      if(i%5===0 || i===diasMes.length-1) {
        doc.text(String(d.dia), M+i*gap+gap/2, y+chartH+4, {align:"center"});
      }
    });

    // Leyenda
    doc.setFillColor(...azul); doc.rect(M, y+chartH+7, 8, 3, "F");
    doc.setTextColor(...negro); doc.setFontSize(7.5); doc.setFont("helvetica","bold");
    doc.text("Ocupación %", M+10, y+chartH+10);
    doc.setDrawColor(232,93,4); doc.setLineWidth(0.8);
    doc.line(M+45, y+chartH+8.5, M+53, y+chartH+8.5);
    doc.text("ADR €", M+55, y+chartH+10);

    y += chartH + 18;
  }

  // ── GRÁFICA OCUPACIÓN POR DÍA DE SEMANA ──
  checkY(65);
  doc.setTextColor(...azul); doc.setFontSize(13); doc.setFont("helvetica","bold");
  doc.text("Ocupación Media por Día de Semana", M, y); y+=6;
  doc.setDrawColor(...grisCl); doc.line(M,y,W-M,y); y+=6;

  if(diasMes.length > 0) {
    const diasSem = ["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"];
    const ocpSem = diasSem.map(ds => {
      const dias = diasMes.filter(d=>d.sem===ds);
      return dias.length>0 ? dias.reduce((a,d)=>a+parseFloat(d.occ),0)/dias.length : 0;
    });
    const chartW = W-M*2;
    const chartH = 35;
    const barW = 18;
    const gap = chartW/7;

    doc.setFillColor(248,250,253);
    doc.rect(M, y, chartW, chartH, "F");
    doc.setDrawColor(...grisCl); doc.rect(M, y, chartW, chartH, "S");

    ocpSem.forEach((occ,i) => {
      const bx = M + i*gap + gap/2 - barW/2;
      const bh = (occ/100)*chartH;
      const by = y + chartH - bh;
      const color = occ>=80 ? verde : occ<50 ? rojo : azul;
      doc.setFillColor(...color);
      doc.rect(bx, by, barW, bh, "F");
      doc.setTextColor(...negro); doc.setFontSize(7); doc.setFont("helvetica","bold");
      if(occ>0) doc.text(occ.toFixed(0)+"%", bx+barW/2, by-1.5, {align:"center"});
      doc.setFont("helvetica","normal"); doc.setTextColor(...gris); doc.setFontSize(8);
      doc.text(diasSem[i], bx+barW/2, y+chartH+5, {align:"center"});
    });
    y += chartH + 14;
  }

  // ── DISTRIBUCIÓN REVENUE ──
  checkY(45);
  doc.setTextColor(...azul); doc.setFontSize(13); doc.setFont("helvetica","bold");
  doc.text("Distribución del Revenue", M, y); y+=6;
  doc.setDrawColor(...grisCl); doc.line(M,y,W-M,y); y+=4;

  const revComponents = [
    { label:"Revenue Habitaciones", value:mesAct.revH, color:azul },
    { label:"Revenue F&B", value:mesAct.revFnb, color:[0,159,77] },
  ].filter(r=>r.value>0);

  if(revComponents.length>0) {
    const total = revComponents.reduce((a,r)=>a+r.value,0);
    const barTotalW = W-M*2;
    let bx = M;
    revComponents.forEach(r => {
      const bw = (r.value/total)*barTotalW;
      doc.setFillColor(...r.color);
      doc.rect(bx, y, bw, 10, "F");
      bx += bw;
    });
    y += 13;
    revComponents.forEach((r,i) => {
      const pct = (r.value/total*100).toFixed(1);
      doc.setFillColor(...r.color); doc.rect(M+i*65, y, 8, 4, "F");
      doc.setTextColor(...negro); doc.setFontSize(8);
      doc.text(`${r.label}: €${Math.round(r.value).toLocaleString("es-ES")} (${pct}%)`, M+i*65+10, y+3.5);
    });
    y += 12;
  }

  const pages = doc.internal.getNumberOfPages();
  for(let i=1;i<=pages;i++){
    doc.setPage(i);
    doc.setFontSize(8); doc.setTextColor(...gris);
    doc.text(`${hotelNombre||"FastRev"} · Informe ${MESES_FULL[mes]} ${anio} · Página ${i} de ${pages}`, W/2, 292, {align:"center"});
  }

  return doc;
}
