
import { NextRequest, NextResponse } from "next/server";
import { AGENTS } from "@/lib/agents";

export const runtime = "nodejs";
export const maxDuration = 300;

type Finding = { severity: "critical"|"high"|"medium"|"low"|"info"; title: string; detail: string; recommendation: string };
type AgentResult = { id:number; name:string; status:"completed"|"error"; summary:string; score:number|null; findings:Finding[]; error?:string };

function isPublicHostname(hostname:string) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g,"");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h === "0.0.0.0" || h === "::1") return false;
  if (/^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return false;
  if (h === "::" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80:")) return false;
  return true;
}
function validateUrl(raw:string) {
  let u:URL;
  try { u = new URL(raw.startsWith("http") ? raw : `https://${raw}`); } catch { throw new Error("Introduce una URL válida."); }
  if (!["http:","https:"].includes(u.protocol)) throw new Error("Solo se permiten direcciones HTTP o HTTPS.");
  if (!isPublicHostname(u.hostname)) throw new Error("No se permiten direcciones locales o privadas.");
  return u;
}
async function safeFetch(url:URL) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), 12000);
  try {
    let current = url;
    for (let i=0;i<4;i++) {
      if (!isPublicHostname(current.hostname)) throw new Error("Redirección a dirección privada bloqueada.");
      const res = await fetch(current.toString(), {
        method:"GET", redirect:"manual", signal:controller.signal,
        headers:{"user-agent":"LiberateAITestingLab/3.0 (+public website quality review)","accept":"text/html,application/xhtml+xml"}
      });
      if ([301,302,303,307,308].includes(res.status)) {
        const loc = res.headers.get("location");
        if (!loc) return res;
        current = new URL(loc,current);
        if (!["http:","https:"].includes(current.protocol)) throw new Error("Redirección no permitida.");
        continue;
      }
      return res;
    }
    throw new Error("Demasiadas redirecciones.");
  } finally { clearTimeout(timer); }
}
function stripHtml(html:string) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi," ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi," ")
    .replace(/<!--[\s\S]*?-->/g," ")
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/section|\/article|\/tr)\b[^>]*>/gi,"\n")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"')
    .replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/[ \t]+/g," ").replace(/\n\s*\n/g,"\n").trim();
}
function extractEvidence(html:string, base:URL, status:number, contentType:string) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g,"").trim() || "";
  const description = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i)?.[1] || "";
  const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m=>stripHtml(m[1])).slice(0,12);
  const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].slice(0,120).map(m=>{
    const href=m[1].match(/\bhref=["']([^"']*)/i)?.[1]||"";
    let resolved=""; try { resolved=new URL(href,base).toString(); } catch {}
    return {text:stripHtml(m[2]).slice(0,120),href:resolved};
  });
  const images = [...html.matchAll(/<img\b([^>]*)>/gi)].slice(0,100).map(m=>({
    alt:m[1].match(/\balt=["']([^"']*)/i)?.[1] ?? null,
    src:m[1].match(/\bsrc=["']([^"']*)/i)?.[1] ?? ""
  }));
  const forms = [...html.matchAll(/<form\b([\s\S]*?)<\/form>/gi)].slice(0,20).map(m=>({
    fields:[...m[1].matchAll(/<(input|textarea|select)\b([^>]*)>/gi)].map(f=>({
      type:f[1],name:f[2].match(/\bname=["']([^"']*)/i)?.[1]||"",
      label:f[2].match(/\baria-label=["']([^"']*)/i)?.[1]||""
    }))
  }));
  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].slice(0,50).map(m=>({level:Number(m[1]),text:stripHtml(m[2]).slice(0,180)}));
  const buttons = [...html.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi)].slice(0,60).map(m=>stripHtml(m[3]).slice(0,100)).filter(Boolean);
  return {
    requestedUrl:base.toString(),httpStatus:status,contentType,title,metaDescription:description,
    headings, h1, links, images, forms, buttons,
    visibleText:stripHtml(html).slice(0,18000),
    htmlSignals:{
      hasViewport:/name=["']viewport["']/i.test(html),
      hasLang:/<html[^>]+lang=/i.test(html),
      hasCanonical:/rel=["']canonical["']/i.test(html),
      hasRobots:/name=["']robots["']/i.test(html),
      hasCookieText:/cookie|cookies/i.test(html),
      hasPrivacyText:/privacidad|privacy/i.test(html),
      hasContactText:/contacto|contact/i.test(html),
      hasPricingText:/precio|pricing|planes|suscripci[oó]n/i.test(html)
    }
  };
}
async function callAgent(agent:typeof AGENTS[number], evidence:unknown, apiKey:string, model:string):Promise<AgentResult> {
  const system = `Eres ${agent.name}, un auditor experto de producto digital. Tu especialidad: ${agent.role}
Analiza SOLO la evidencia pública suministrada. No afirmes que has hecho clic, iniciado sesión, probado interacciones o visto páginas no incluidas. Distingue hechos observados de hipótesis. No inventes funcionalidades ni defectos. Para una app de bienestar emocional, presta especial atención a privacidad, límites de la IA y seguridad emocional.
Devuelve exclusivamente JSON válido con esta estructura:
{"summary":"resumen breve","score":0,"findings":[{"severity":"critical|high|medium|low|info","title":"...","detail":"...","recommendation":"..."}]}
Score entero de 0 a 100 como valoración de esta dimensión. Si la evidencia es insuficiente, dilo y evita penalizar con hallazgos inventados. Máximo 5 hallazgos.`;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method:"POST", headers:{"authorization":`Bearer ${apiKey}`,"content-type":"application/json"},
    body:JSON.stringify({
      model,temperature:0.25,max_tokens:650,response_format:{type:"json_object"},
      messages:[
        {role:"system",content:system},
        {role:"user",content:`Audita esta web. Evidencia recopilada automáticamente:\n${JSON.stringify(evidence).slice(0,24000)}`}
      ]
    })
  });
  if (!response.ok) throw new Error(`OpenAI API ${response.status}: ${(await response.text()).slice(0,300)}`);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("La IA no devolvió contenido.");
  const parsed = JSON.parse(content);
  return {
    id:agent.id,name:agent.name,status:"completed",
    summary:String(parsed.summary||"Sin resumen").slice(0,800),
    score:Number.isFinite(Number(parsed.score))?Math.max(0,Math.min(100,Math.round(Number(parsed.score)))):null,
    findings:Array.isArray(parsed.findings)?parsed.findings.slice(0,5).map((f:any)=>({
      severity:["critical","high","medium","low","info"].includes(f.severity)?f.severity:"info",
      title:String(f.title||"Hallazgo").slice(0,180),
      detail:String(f.detail||"").slice(0,600),
      recommendation:String(f.recommendation||"").slice(0,600)
    })):[]
  };
}
async function runLimited<T,R>(items:T[], limit:number, fn:(item:T)=>Promise<R>, onDone?:(result:R)=>void) {
  const results:R[]=[]; let cursor=0;
  const workers=Array.from({length:Math.min(limit,items.length)},async()=>{
    while(true) {
      const index=cursor++;
      if(index>=items.length) return;
      try { const result=await fn(items[index]); results.push(result); onDone?.(result); }
      catch(e) { const result:any={id:(items[index] as any).id,name:(items[index] as any).name,status:"error",summary:"No se pudo completar este análisis.",score:null,findings:[],error:String(e).slice(0,400)}; results.push(result); onDone?.(result); }
    }
  });
  await Promise.all(workers);
  return results;
}

export async function POST(req:NextRequest) {
  const apiKey=process.env.OPENAI_API_KEY;
  if(!apiKey) return NextResponse.json({error:"Falta OPENAI_API_KEY en las variables de entorno de Vercel."},{status:500});
  const body=await req.json().catch(()=>null);
  if(!body?.url) return NextResponse.json({error:"Introduce la URL que quieres analizar."},{status:400});
  let target:URL;
  try { target=validateUrl(String(body.url)); } catch(e) { return NextResponse.json({error:String(e)},{status:400}); }
  const model=process.env.OPENAI_MODEL||"gpt-4.1-mini";
  const started=Date.now();
  try {
    const pageRes=await safeFetch(target);
    const contentType=pageRes.headers.get("content-type")||"";
    if(!pageRes.ok) return NextResponse.json({error:`La web respondió con HTTP ${pageRes.status}.`},{status:400});
    if(!contentType.includes("text/html")) return NextResponse.json({error:"La dirección no parece devolver una página HTML."},{status:400});
    const html=(await pageRes.text()).slice(0,500000);
    const evidence=extractEvidence(html,target,pageRes.status,contentType);
    const results=await runLimited(AGENTS,5,(agent)=>callAgent(agent,evidence,apiKey,model));
    const valid=results.filter(r=>r.status==="completed"&&r.score!==null);
    const average=valid.length?Math.round(valid.reduce((s,r)=>s+(r.score||0),0)/valid.length):null;
    const allFindings=results.flatMap(r=>r.findings.map(f=>({...f,agent:r.name})));
    const severityOrder={critical:0,high:1,medium:2,low:3,info:4};
    allFindings.sort((a,b)=>severityOrder[a.severity]-severityOrder[b.severity]);
    return NextResponse.json({
      target:target.toString(),generatedAt:new Date().toISOString(),model,
      agentsTotal:AGENTS.length,agentsCompleted:valid.length,agentsFailed:results.length-valid.length,
      overallScore:average,durationSeconds:Math.round((Date.now()-started)/1000),
      evidenceSummary:{httpStatus:evidence.httpStatus,title:evidence.title,headings:evidence.headings.length,links:evidence.links.length,images:evidence.images.length,forms:evidence.forms.length},
      results:results.sort((a,b)=>a.id-b.id),priorityFindings:allFindings.slice(0,30),
      disclaimer:"Evaluación automatizada basada en el HTML público de la página principal. No equivale a 50 usuarios humanos, una prueba interactiva completa, una auditoría de seguridad ni una evaluación clínica."
    });
  } catch(e) {
    return NextResponse.json({error:`No se pudo completar el análisis: ${String(e).slice(0,500)}`},{status:500});
  }
}
