import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function resolveOrigin(request) {
    const proto = request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '') || 'https';
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || request.nextUrl.host;
    return `${proto}://${host}`;
}

/** GET /widget/{token}.js — public embeddable chat widget loader. */
export async function GET(request, { params }) {
    const { token } = await params;
    const cleanToken = String(token || '').replace(/\.js$/i, '');

    if (!cleanToken) {
        return new NextResponse('/* Invalid widget token */', {
            status: 404,
            headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
        });
    }

    const widget = await prisma.websiteWidget.findUnique({
        where: { public_token: cleanToken },
    });

    if (!widget) {
        return new NextResponse('/* Widget not found */', {
            status: 404,
            headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
        });
    }

    if (!widget.enabled) {
        return new NextResponse('/* Widget is currently disabled */', {
            status: 200,
            headers: {
                'Content-Type': 'application/javascript; charset=utf-8',
                'Cache-Control': 'no-store',
            },
        });
    }

    const cfg = {
        token: cleanToken,
        apiUrl: `${resolveOrigin(request)}/api/widget/${encodeURIComponent(cleanToken)}/chat`,
        title: widget.title || 'Chat with us',
        welcome: widget.welcome_message || 'Hi! How can we help you today?',
        color: /^#([0-9a-fA-F]{6})$/.test(widget.primary_color || '') ? widget.primary_color : '#6d3fea',
        position: widget.position === 'bottom-left' ? 'bottom-left' : 'bottom-right',
    };

    const script = `(function(){
if(window.__calloraWidgetLoaded)return;window.__calloraWidgetLoaded=true;
var C=${JSON.stringify(cfg)};
var side=C.position==='bottom-left'?'left:20px;':'right:20px;';
var host=document.createElement('div');
host.id='callora-widget-root';
var shadow=host.attachShadow?host.attachShadow({mode:'open'}):host;
var style=document.createElement('style');
style.textContent=
'.cw-btn{position:fixed;bottom:20px;'+side+'z-index:2147483000;width:56px;height:56px;border-radius:9999px;border:none;cursor:pointer;color:#fff;background:'+C.color+';box-shadow:0 8px 24px rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;}'+
'.cw-box{position:fixed;bottom:88px;'+side+'z-index:2147483000;width:340px;max-width:calc(100vw - 32px);height:440px;max-height:calc(100vh - 110px);background:#fff;border:1px solid #e5e7eb;border-radius:16px;box-shadow:0 16px 40px rgba(0,0,0,.18);display:none;flex-direction:column;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;color:#111827;}'+
'.cw-box.open{display:flex;}'+
'.cw-head{background:'+C.color+';color:#fff;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;font-weight:600;font-size:14px;}'+
'.cw-close{background:transparent;border:none;color:#fff;cursor:pointer;font-size:18px;line-height:1;}'+
'.cw-msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#f9fafb;font-size:13px;}'+
'.cw-msg{max-width:82%;padding:8px 12px;border-radius:12px;line-height:1.4;white-space:pre-wrap;word-break:break-word;}'+
'.cw-bot{align-self:flex-start;background:#fff;border:1px solid #e5e7eb;color:#111827;}'+
'.cw-user{align-self:flex-end;background:'+C.color+';color:#fff;}'+
'.cw-form{display:flex;gap:8px;padding:10px;border-top:1px solid #e5e7eb;background:#fff;}'+
'.cw-in{flex:1;border:1px solid #d1d5db;border-radius:8px;padding:8px 10px;font-size:13px;outline:none;}'+
'.cw-send{border:none;border-radius:8px;padding:8px 12px;background:'+C.color+';color:#fff;font-size:13px;font-weight:600;cursor:pointer;}'+
'.cw-send:disabled{opacity:.5;cursor:not-allowed;}';
shadow.appendChild(style);
var box=document.createElement('div');box.className='cw-box';
box.innerHTML='<div class="cw-head"><span></span><button class="cw-close" aria-label="Close">&times;</button></div><div class="cw-msgs"></div><form class="cw-form"><input class="cw-in" type="text" placeholder="Type a message..." /><button class="cw-send" type="submit">Send</button></form>';
box.querySelector('.cw-head span').textContent=C.title;
var msgs=box.querySelector('.cw-msgs');
var history=[];
function addMsg(role,text){
var d=document.createElement('div');d.className='cw-msg '+(role==='user'?'cw-user':'cw-bot');d.textContent=text;
msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;
}
addMsg('assistant',C.welcome);
var btn=document.createElement('button');btn.className='cw-btn';btn.setAttribute('aria-label',C.title);
btn.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
btn.onclick=function(){box.classList.toggle('open');};
box.querySelector('.cw-close').onclick=function(){box.classList.remove('open');};
var form=box.querySelector('.cw-form');
var input=box.querySelector('.cw-in');
var sendBtn=box.querySelector('.cw-send');
form.onsubmit=function(e){
e.preventDefault();
var text=(input.value||'').trim();
if(!text)return;
input.value='';sendBtn.disabled=true;
addMsg('user',text);
fetch(C.apiUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:text,history:history.slice(-10)})})
.then(function(r){return r.json();})
.then(function(data){
var reply=(data&&data.reply)||'Sorry, I could not respond right now.';
history.push({role:'user',text:text},{role:'assistant',text:reply});
addMsg('assistant',reply);
})
.catch(function(){addMsg('assistant','Network error. Please try again.');})
.finally(function(){sendBtn.disabled=false;input.focus();});
};
shadow.appendChild(box);shadow.appendChild(btn);
document.body.appendChild(host);
})();`;

    return new NextResponse(script, {
        status: 200,
        headers: {
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-store',
        },
    });
}
