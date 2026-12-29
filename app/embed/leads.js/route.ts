/** Embeddable lead form for any external website: <script src=".../embed/leads.js" data-key="..."> */
export function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const js = `(function(){var s=document.currentScript;var key=s.getAttribute('data-key');var bn=(s.getAttribute('data-lang')||'bn')==='bn';var color=s.getAttribute('data-color')||'#ff7a1a';
var host=document.getElementById(s.getAttribute('data-target')||'cmt-lead-form');if(!host){host=document.createElement('div');s.parentNode.insertBefore(host,s);}
var t=bn?{n:'আপনার নাম',p:'মোবাইল',c:'কোন দেশে যেতে চান',m:'বার্তা',b:'পাঠান',ok:'ধন্যবাদ! আমরা শীঘ্রই যোগাযোগ করব।',e:'পাঠানো যায়নি'}:{n:'Your name',p:'Mobile',c:'Destination country',m:'Message',b:'Send',ok:'Thank you! We will contact you shortly.',e:'Could not send'};
var css='border:1px solid #ddd;border-radius:12px;padding:12px 14px;font:15px system-ui;width:100%;box-sizing:border-box;margin:6px 0';
host.innerHTML='<form style="max-width:420px;font-family:system-ui"><input name="name" required placeholder="'+t.n+'" style="'+css+'"><input name="phone" required placeholder="'+t.p+'" style="'+css+'"><input name="country" placeholder="'+t.c+'" style="'+css+'"><textarea name="message" rows="3" placeholder="'+t.m+'" style="'+css+'"></textarea><button style="width:100%;padding:13px;border:0;border-radius:12px;background:'+color+';color:#1a0b02;font:600 15px system-ui;cursor:pointer;margin-top:6px">'+t.b+'</button></form>';
var f=host.querySelector('form');f.onsubmit=function(ev){ev.preventDefault();var d=Object.fromEntries(new FormData(f));d.source=location.hostname;
fetch('${origin}/api/py/public/leads',{method:'POST',headers:{'Content-Type':'application/json','X-API-Key':key},body:JSON.stringify(d)}).then(function(r){if(!r.ok)throw 0;host.innerHTML='<p style="font:600 16px system-ui;color:#16a34a">'+t.ok+'</p>';}).catch(function(){alert(t.e);});};})();`;
  return new Response(js, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
