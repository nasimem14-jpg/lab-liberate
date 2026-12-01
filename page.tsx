
"use client";
import {useState} from "react";
import {AGENTS} from "@/lib/agents";

type Finding={severity:string;title:string;detail:string;recommendation:string;agent?:string};
type Result={id:number;name:string;status:string;summary:string;score:number|null;findings:Finding[];error?:string};
type Report={target:string;generatedAt:string;model:string;agentsTotal:number;agentsCompleted:number;agentsFailed:number;overallScore:number|null;durationSeconds:number;evidenceSummary:{httpStatus:number;title:string;headings:number;links:number;images:number;forms:number};results:Result[];priorityFindings:Finding[];disclaimer:string};

export default function Home(){
 const [url,setUrl]=useState("https://appliberate.es");
 const [busy,setBusy]=useState(false);
 const [report,setReport]=useState<Report|null>(null);
 const [error,setError]=useState("");
 const [expanded,setExpanded]=useState<number|null>(1);
 async function run(){
  setBusy(true);setError("");setReport(null);
  try{
   const res=await fetch("/api/audit",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({url})});
   const data=await res.json();if(!res.ok)throw new Error(data.error||"Error al analizar");
   setReport(data);
  }catch(e){setError(e instanceof Error?e.message:"Error inesperado");}
  finally{setBusy(false);}
 }
 function download(){
  if(!report)return;
  const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="liberate-ai-testing-report.json";a.click();URL.revokeObjectURL(a.href);
 }
 const severityLabel=(s:string)=>({critical:"Crítico",high:"Alto",medium:"Medio",low:"Bajo",info:"Información"} as Record<string,string>)[s]||s;
 return <main className="shell">
  <header className="header"><div className="mark">✳</div><div><div className="eyebrow">PRODUCT QUALITY INTELLIGENCE</div><h1>Liberate AI Testing Lab</h1><p>50 agentes de IA. Una visión completa de tu producto.</p></div></header>
  <section className="hero"><div className="heroTag">LABORATORIO MULTIAGENTE · V3.0</div><h2>Descubre qué funciona,<br/><em>y qué deberías mejorar.</em></h2><p>Una red de 50 especialistas de IA analiza la evidencia pública de tu web desde diferentes perspectivas y reúne sus conclusiones en un informe.</p>
   <div className="urlBox"><label htmlFor="url">URL DE LA WEB</label><div className="urlRow"><input id="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://tusitio.com"/><button onClick={run} disabled={busy||!url.trim()}>{busy?"Analizando…":"Lanzar 50 agentes ↗"}</button></div></div>
   {busy&&<div className="busy"><div className="spinner"/><span>Los 50 agentes están trabajando. Puede tardar un poco…</span></div>}
   {error&&<div className="error">{error}</div>}
  </section>
  <section className="agentsSection"><div className="sectionHead"><div><div className="eyebrow">EL EQUIPO</div><h2>50 perspectivas especializadas</h2></div><div className="count">50 <span>AGENTES</span></div></div>
   <div className="agentGrid">{AGENTS.map((a,i)=><div className="agent" key={a.id}><span className="agentNum">{String(a.id).padStart(2,"0")}</span><div><b>{a.name}</b><small>{a.role}</small></div></div>)}</div>
  </section>
  {report&&<section className="report">
   <div className="sectionHead"><div><div className="eyebrow">RESULTADO DEL ANÁLISIS</div><h2>Informe de evaluación</h2><p className="muted">{report.target} · {new Date(report.generatedAt).toLocaleString("es-ES")}</p></div><button className="download" onClick={download}>↓ Exportar JSON</button></div>
   <div className="metrics"><div className="metric mainMetric"><span>PUNTUACIÓN GLOBAL</span><strong>{report.overallScore??"—"}<small>/100</small></strong></div><div className="metric"><span>AGENTES COMPLETADOS</span><strong>{report.agentsCompleted}<small>/50</small></strong></div><div className="metric"><span>HALLAZGOS</span><strong>{report.priorityFindings.length}</strong></div><div className="metric"><span>DURACIÓN</span><strong>{report.durationSeconds}<small>s</small></strong></div></div>
   <div className="evidence"><b>Evidencia recogida</b><span>HTTP {report.evidenceSummary.httpStatus}</span><span>{report.evidenceSummary.headings} encabezados</span><span>{report.evidenceSummary.links} enlaces</span><span>{report.evidenceSummary.images} imágenes</span><span>{report.evidenceSummary.forms} formularios</span></div>
   <h3 className="subhead">Hallazgos prioritarios</h3>
   {report.priorityFindings.length?report.priorityFindings.map((f,i)=><div className="finding" key={i}><div className="findingTop"><span className={"severity "+f.severity}>{severityLabel(f.severity)}</span><b>{f.title}</b><small>{f.agent}</small></div><p>{f.detail}</p><p className="recommendation"><b>Recomendación:</b> {f.recommendation}</p></div>):<p className="muted">No se han generado hallazgos prioritarios.</p>}
   <h3 className="subhead">Informe de los 50 agentes</h3>
   <div className="resultList">{report.results.map(r=><article className="agentResult" key={r.id}><button className="resultToggle" onClick={()=>setExpanded(expanded===r.id?null:r.id)}><span><b>{String(r.id).padStart(2,"0")} · {r.name}</b><small>{r.status==="completed"?"Análisis completado":"No completado"}</small></span><strong>{r.score===null?"—":r.score+"/100"}　{expanded===r.id?"−":"+"}</strong></button>{expanded===r.id&&<div className="resultBody"><p>{r.summary}</p>{r.error&&<p className="error">{r.error}</p>}{r.findings.map((f,i)=><div className="miniFinding" key={i}><b>{f.title}</b><p>{f.detail}</p><small>{f.recommendation}</small></div>)}</div>}</article>)}</div>
   <p className="disclaimer">{report.disclaimer}</p>
  </section>}
  <footer><span>LIBERATE AI TESTING LAB</span><span>Built for thoughtful product improvement.</span></footer>
 </main>
}
