/**
 * Website voice button for any site: <script src="https://<app>/embed/voice.js" data-slug="agency-slug" defer></script>
 * Loads the ElevenLabs voice widget for the agent the agency picked. Stays hidden unless the agency switched the button on.
 */
export function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const js = `(function(){var s=document.currentScript;var slug=s&&s.getAttribute('data-slug');if(!slug)return;
fetch('${origin}/api/py/voice/widget?slug='+encodeURIComponent(slug)).then(function(r){return r.json()}).then(function(c){if(!c||!c.enabled||!c.agent_id)return;
var w=document.createElement('elevenlabs-convai');w.setAttribute('agent-id',c.agent_id);document.body.appendChild(w);
if(!document.querySelector('script[data-cmt-el]')){var x=document.createElement('script');x.src='https://unpkg.com/@elevenlabs/convai-widget-embed';x.async=true;x.type='text/javascript';x.setAttribute('data-cmt-el','1');document.body.appendChild(x);}
}).catch(function(){});})();`;
  return new Response(js, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
