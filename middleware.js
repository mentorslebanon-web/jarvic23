import {NextResponse} from 'next/server';
import {COOKIE,read} from './lib/session';
const MUT=new Set(['POST','PUT','PATCH','DELETE']);
function sameOrigin(req){
  const host=(req.headers.get('x-forwarded-host')||req.headers.get('host')||'').split(',')[0].trim().toLowerCase();
  const origin=req.headers.get('origin');
  if(origin){try{return new URL(origin).host.toLowerCase()===host;}catch{return false;}}
  const sfs=(req.headers.get('sec-fetch-site')||'').toLowerCase();
  if(sfs&&sfs!=='same-origin'&&sfs!=='none')return false;
  return true;
}
export async function middleware(req){
  const P=req.nextUrl.pathname;
  if(P.startsWith('/api/')&&MUT.has(req.method)&&!P.startsWith('/api/inbound/')&&!P.startsWith('/api/cron/')&&P!=='/api/unsubscribe'){
    if(!sameOrigin(req))return NextResponse.json({error:'Forbidden'},{status:403});
  }
  if(P.startsWith('/api/auth/')||P==='/api/unsubscribe'||P.startsWith('/api/cron/')||P.startsWith('/api/admin/')||P.startsWith('/api/assistant/')||P.startsWith('/api/voice')||P.startsWith('/api/desktop')||P.startsWith('/api/exchange')||P==='/api/desk/bundle'||P==='/api/jarvis/ask'||P==='/api/jarvis/mission'||P==='/api/jarvis/voice-turn'||P==='/api/jarvis/live-context'||P==='/api/jarvis/wish'||P==='/api/jarvis/weather'||P==='/api/jarvis/send-email'||P==='/api/docs'||P.startsWith('/api/intelligence')||P==='/api/match'||P==='/api/inquiry'||P==='/api/pricing'||P==='/api/pricing/receipt'||P==='/api/pricing/status'||P==='/api/health'||P==='/api/resources'||P==='/api/pages'||P==='/api/banner'||P.startsWith('/api/inbound/')||P==='/api/explore'||P==='/api/showcase'||P==='/api/cms'||P.startsWith('/api/media/')) return NextResponse.next();
  if(await read(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if(req.nextUrl.pathname.startsWith('/api/')) return NextResponse.json({error:'Not signed in'},{status:401});
  const to=new URL('/login',req.url);to.searchParams.set('next',P+req.nextUrl.search);return NextResponse.redirect(to);
}
export const config={matcher:['/dashboard/:path*','/workspace/:path*','/api/:path*']};
