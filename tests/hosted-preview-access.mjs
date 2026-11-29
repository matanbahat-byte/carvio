// Keep the short-lived Preview credential on its exact origin, never source links.
export async function protectHostedPreview(context,base){
 const credential=process.env.CARVIO_PREVIEW_BYPASS;if(!credential)return;
 const target=new URL(base);if(target.protocol!=='https:'||!target.hostname.endsWith('.vercel.app'))throw new Error('Expected an HTTPS Vercel Preview');
 await context.route(target.origin+'/**',route=>route.continue({headers:{...route.request().headers(),'x-vercel-protection-bypass':credential}}));
}
