/**
 * Website voice button for any site: <script src="https://<app>/embed/voice.js" data-slug="agency-slug" defer></script>
 * Shows a floating "Talk to us" button; visitors speak to the agency's AI agent in the browser (Vapi web).
 * Stays hidden unless the agency switched the voice button on and the platform added the Vapi public key.
 */
export function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const js = `(function(){var s=document.currentScript;var slug=s&&s.getAttribute('data-slug');if(!slug)return;var bn=(s.getAttribute('data-lang')||'bn')==='bn';
var pos=s.getAttribute('data-position')==='left'?'left':'right';
fetch('${origin}/api/py/voice/widget?slug='+encodeURIComponent(slug)).then(function(r){return r.json()}).then(function(c){if(!c||!c.enabled)return;
var color=c.brand||'#ff7a1a';
var b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Voice');
b.style.cssText='position:fixed;bottom:22px;'+pos+':22px;z-index:2147483000;display:flex;align-items:center;gap:10px;padding:14px 20px;border:0;border-radius:999px;background:'+color+';color:#fff;font:600 15px system-ui;box-shadow:0 12px 32px -8px '+color+';cursor:pointer;transition:transform .2s';
var idle=(bn?'🎙️ কথা বলুন':'🎙️ Talk to us'),live=(bn?'⏹ কল শেষ করুন':'⏹ End call'),wait=(bn?'যুক্ত হচ্ছে…':'Connecting…');b.textContent=idle;
b.onmouseenter=function(){b.style.transform='translateY(-2px)'};b.onmouseleave=function(){b.style.transform=''};
document.body.appendChild(b);var vapi=null,on=false;
function load(cb){if(window.Vapi)return cb();var x=document.createElement('script');x.src='https://cdn.jsdelivr.net/npm/@vapi-ai/web@2/dist/vapi.umd.js';x.onload=cb;x.onerror=function(){b.textContent=idle;};document.head.appendChild(x);}
b.onclick=function(){if(on&&vapi){vapi.stop();return;}b.textContent=wait;load(function(){try{var V=window.Vapi&&(window.Vapi.default||window.Vapi);vapi=new V(c.publicKey);
vapi.on('call-start',function(){on=true;b.textContent=live;});vapi.on('call-end',function(){on=false;b.textContent=idle;});vapi.on('error',function(){on=false;b.textContent=idle;});
vapi.start(c.assistant);}catch(e){b.textContent=idle;}});};}).catch(function(){});})();`;
  return new Response(js, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
