import { ImageResponse } from 'next/og';
export const alt='AI Wrapped · Tu año construyendo con IA';
export const size={width:1200,height:630};
export const contentType='image/png';
export default function Image(){return new ImageResponse(<div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',justifyContent:'space-between',padding:70,background:'#141810',color:'#eff5e4',fontFamily:'sans-serif'}}><div style={{display:'flex',justifyContent:'space-between',fontSize:26}}><span>aiwrapped / 2026</span><span style={{color:'#d4f879'}}>OPEN SOURCE ↗</span></div><div style={{display:'flex',flexDirection:'column'}}><span style={{fontSize:80,fontWeight:800,letterSpacing:-4}}>Un prompt más.</span><span style={{fontSize:80,fontWeight:800,letterSpacing:-4,color:'#d4f879'}}>Y cierro.</span></div><div style={{display:'flex',fontSize:25}}>Tus prompts. Tus rachas. Tu Wrapped. → Genera el tuyo.</div></div>,size);}
