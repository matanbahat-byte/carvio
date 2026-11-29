// Hosted acceptance denies all third-party traffic, telemetry POSTs and WebSockets.
export async function protectHostedPreview(context,base){
 const credential=process.env.CARVIO_PREVIEW_BYPASS;if(!credential)return;
 const target=new URL(base);if(target.protocol!=='https:'||!target.hostname.endsWith('.vercel.app'))throw new Error('Expected an HTTPS Vercel Preview');
 await context.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==target.origin||!['GET','HEAD'].includes(request.method()))return route.abort('blockedbyclient');
  const path=url.pathname;
  const allowed=path==='/'||path==='/find'||path.startsWith('/_next/static/')||path==='/_next/image'||/^\/(carvio-[^/]+\.(png|jpg|jpeg|webp|svg)|favicon\.ico)$/.test(path);
  if(!allowed)return route.abort('blockedbyclient');
  if(path==='/_next/image'){const image=url.searchParams.get('url')||'';if(!image.startsWith('/')||image.startsWith('//'))return route.abort('blockedbyclient');}
  return route.continue();
 });
 if(typeof context.routeWebSocket==='function')await context.routeWebSocket('**/*',socket=>socket.close());
 // Shareable-link credentials establish an origin-scoped cookie; they are not automation headers.
 const bootstrap=await context.newPage();
 try{
  const access=new URL('/',target.origin);access.searchParams.set('_vercel_share',credential);
  await bootstrap.goto(access.toString());
  if(new URL(bootstrap.url()).origin!==target.origin)throw new Error('Preview share authentication was not accepted');
 }finally{await bootstrap.close();}

}

