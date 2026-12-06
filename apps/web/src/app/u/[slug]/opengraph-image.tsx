import { ImageResponse } from 'next/og';
import { getSubmissionBySlug } from '@/lib/store';
export const alt='AI Wrapped · Historial local disponible';
export const size={width:1200,height:630};
export const contentType='image/png';
export const dynamic='force-dynamic';
export default async function Image({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params;const result=await getSubmissionBySlug(slug);const s=result?.submission;
  return new ImageResponse(<div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',width:'100%',height:'100%',padding:65,background:'#141810',color:'#eff5e4',fontFamily:'sans-serif'}}><div style={{display:'flex',justifyContent:'space-between',fontSize:25}}><span>aiwrapped / {s?.year||2026}</span><span>{s?.isDemo?'DEMO · DATOS FICTICIOS':s?'@'+s.handle:'CREA EL TUYO'}</span></div><div style={{display:'flex',fontSize:74,fontWeight:800,letterSpacing:-3,color:'#d4f879'}}>Del prompt al commit.</div><div style={{display:'flex',gap:80}}>{[[s?.stats.prompts||0,'prompts'],[s?.stats.activeDays||0,'días activos'],[s?.stats.maxStreak||0,'días de racha']].map(([v,l])=><div key={l} style={{display:'flex',flexDirection:'column'}}><strong style={{fontSize:70}}>{v}</strong><span style={{fontSize:20}}>{l}</span></div>)}</div><div style={{display:'flex',justifyContent:'space-between',fontSize:19,color:'#bdc9ad'}}><span>Historial local disponible · datos declarados</span><span>¿Y el tuyo? ↗</span></div></div>,size);
}
