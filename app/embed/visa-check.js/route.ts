/** Embeddable visa check for any website: <script src=".../embed/visa-check.js" data-slug="agency" data-lang="bn" async></script> */
export function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const js = `(function(){var s=document.currentScript;if(!s)return;var slug=s.getAttribute('data-slug');if(!slug)return;var lang=s.getAttribute('data-lang')||'';
var f=document.createElement('iframe');f.src='${origin}/embed/visa/'+encodeURIComponent(slug)+(lang?'?lang='+encodeURIComponent(lang):'');f.title='Visa check';f.loading='lazy';
f.style.cssText='width:100%;max-width:760px;border:0;display:block;margin:0 auto;height:760px;background:transparent';f.setAttribute('allowtransparency','true');
var host=document.getElementById(s.getAttribute('data-target')||'cmt-visa-check');if(host){host.appendChild(f);}else{s.parentNode.insertBefore(f,s);}
window.addEventListener('message',function(e){if(e.source===f.contentWindow&&e.data&&e.data.type==='cmt-visa-height'){f.style.height=(Number(e.data.h)+8)+'px';}});})();`;
  return new Response(js, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
