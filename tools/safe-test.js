#!/usr/bin/env node
/* node tools/safe-test.js   Dane z pliku, importu, pamięci przeglądarki, adresu i od współpracujących osób nie mogą stać się kodem.
   Chrome lub Edge, lokalny przekaźnik, bez internetu. Znacznik w danych próbuje tylko ustawić zmienną window.__zle. */
'use strict';
const path = require('path'), { run, wait } = require('./browser.js'), ROOT = path.join(__dirname, '..');
const J = JSON.stringify, FILE = process.env.PLIK || 'index.html';
const Z = '"\'><img src=x onerror="window.__zle=1"><svg onload="window.__zle=1">', C = '#fff"' + Z, U = ' java\nscript:window.__zle=1//' + Z;
const U8 = encodeURIComponent(Z).replace(/'/g, '%27');
const open = async (b, name, x = '') => {
  const port = b.page('').match(/broker=(\d+)/)[1], T = await b.tab(b.page(FILE, '&nostart=1' + x));
  await T.ev(`localStorage.setItem('kapimindmap.prefs',${J(J({ me: { id: 'u' + name, name, color: '#0f766e' }, seen: true, lang: 'pl', brokers: ['ws://127.0.0.1:' + port] }))})`); await T.reload(); await T.until('window.MM&&MM.P&&MM.ed.lay'); return T;
};
/** mapa, w której każde pole niesie znacznik */
const bad = `(()=>{const Z=${J(Z)},C=${J(C)},U=${J(U)};return {format:'KapiMindMap',version:1,title:'Tytuł'+Z,room:Z,cur:Z,sheets:[{id:'s'+Z,name:'Arkusz'+Z,theme:Z,layout:Z,line:Z,gap:Z,rainbow:true,view:{x:Z,y:Z,z:Z},
 root:{id:'r'+Z,text:'Środek'+Z,color:C,icons:[Z],note:'n'+Z,link:U,ch:[{id:'a'+Z,text:'Temat A'+Z,color:C,shape:Z,side:Z,task:'50'+Z,note:'notatka'+Z,link:U,icons:[Z],by:{n:'Ktoś'+Z,c:C,at:Z},ch:[{id:'c'+Z,text:'Temat C'+Z,fold:Z,ch:[{id:'d'+Z,text:'Temat D'+Z}]}]},{id:'b'+Z,text:'Temat B'+Z,task:50,bold:Z,ch:[]}]},
 links:[{id:'l'+Z,a:'a'+Z,b:'b'+Z,text:'opis'+Z,color:C,bend:Z,arrow:Z}]}]}})()`;
/** każdy układ, panel, okno i eksport; zwraca, co się uruchomiło */
const tour = T => T.ev(`(async()=>{window.__zle=0;const w=ms=>new Promise(r=>setTimeout(r,ms)),E=MM.ed,out=[],opened=[];window.open=u=>{opened.push(String(u))};
 const js=u=>/^\\s*(javascript|data|vbscript):/i.test(String(u).replace(/[\\0-\\x1f]/g,''));
 const chk=async n=>{await w(25);if(window.__zle||document.querySelector('[onerror],[onload],[onclick]')||[...document.querySelectorAll('a[href]')].some(a=>js(a.getAttribute('href'))))out.push(n);window.__zle=0;};
 const act=async(n,f)=>{try{await f()}catch(e){out.push(n+': '+e.message)}await chk(n)};
 const sh=MM.sheet(),all=[];MM.walk(sh.root,n=>{all.push(n)});const keep=[sh.layout,sh.line];
 for(const l of ['map','right','down','radial'])for(const k of ['curve','elbow'])await act('układ '+l,()=>{sh.layout=l;sh.line=k;MM.ui.renderAll()});[sh.layout,sh.line]=keep;
 for(const n of all)await act('panel '+String(n.text).slice(0,7),()=>{MM.ui.tab='topic';E.select(n.id);MM.ui.renderSide()});
 if(sh.links[0])await act('połączenie',()=>{E.selectLink(sh.links[0].id);MM.ui.renderSide()});E.selLink=null;
 for(const k of ['style','outline'])await act('zakładka '+k,()=>MM.ui.showTab(k));MM.ui.showTab('topic');
 const mv=(el,t,x=0,y=0)=>{const r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent(t,{bubbles:true,composed:true,clientX:r.x+r.width/2+x,clientY:r.y+r.height/2+y,pointerId:1,button:0,detail:1,isPrimary:true}))};
 E.sel.clear();MM.render();for(const q of ['[data-note]','[data-href]','[data-fold]']){const el=document.querySelector('#world '+q);if(el)await act('dymek '+q,()=>{mv(el,'pointermove')})}
 const S0=Element.prototype.setPointerCapture;Element.prototype.setPointerCapture=()=>{};
 const lk=document.querySelector('#world [data-href]');if(lk)await act('kliknięcie odnośnika',()=>{const b=lk.querySelector('text')||lk;mv(b,'pointerdown');mv(document.querySelector('#world [data-href] text')||b,'pointerup')});if(opened.some(js))out.push('odnośnik otworzył kod');
 E.sel.clear();MM.render();const nd=[...document.querySelectorAll('#world .mm-t')].pop();if(nd)await act('przeciąganie',async()=>{const id=nd.dataset.id,cv=document.querySelector('#cv'),b=()=>document.querySelector('#world .mm-t[data-id="'+CSS.escape(id)+'"] text');mv(b(),'pointerdown');mv(b(),'pointermove',30,20);await w(10);if(!document.querySelector('#stage.dragging'))throw new Error('brak przeciągania');cv.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:5,clientY:5,pointerId:1}));cv.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:5,clientY:5,pointerId:1}))});Element.prototype.setPointerCapture=S0;
 for(const n of ['start','help','about','meDlg','printDlg','importDlg','collabDlg'])await act(n,()=>{MM.ui[n]()});for(const f of MM.io.formats())await act('okno '+f.id,()=>MM.ui.exportDlg(f.id));MM.ui.closeModal();MM.ui.closeMenus();
 const s2=MM.sheet(),X=MM.io;const frame=async h=>{const f=document.createElement('iframe');document.body.append(f);f.contentDocument.open();f.contentDocument.write(h);f.contentDocument.close();await w(60);const d=f.contentDocument;const r=f.contentWindow.__zle||d.querySelector('[onerror],[onload]')||[...d.querySelectorAll('a[href]')].some(a=>js(a.getAttribute('href')));f.remove();return r};
 for(const [n,h] of [['HTML',X.toHtml([s2])],['SVG',MM.sheetSVG(s2,{title:s2.name})]])if(await frame(h))out.push('eksport '+n);
 let z={},dec=u=>new TextDecoder().decode(u);try{z=await MM.readZip(await (await X.toXmind([s2])).arrayBuffer())}catch(e){out.push('XMind: '+e.message);z={'content.xml':MM.u8('<a/>'),'content.json':MM.u8('[]')}}
 for(const [n,h] of [['SVG',MM.sheetSVG(s2,{})],['OPML',X.toOpml(s2)],['FreeMind',X.toFreeMind(s2)],['XMind',dec(z['content.xml'])]]){const d=new DOMParser().parseFromString(h,'application/xml');if(d.querySelector('parsererror')||d.querySelector('img,[onload],[onerror]')||[...d.querySelectorAll('*')].some(e=>[...e.attributes].some(a=>/^(url|LINK|xlink:href|href)$/.test(a.name)&&js(a.value))))out.push('XML '+n)}
 JSON.stringify(JSON.parse(dec(z['content.json'])),(k,v)=>{if(k==='href'&&js(v))out.push('XMind href');return v});
 for(const [n,h] of [['Markdown',X.toMarkdown([s2])],['Mermaid',X.toMermaid(s2)]])if(/<(img|svg)/i.test(h)||/\\]\\(\\s*java/i.test(h))out.push(n);
 return [...new Set(out)]})()`);
const quiet = async (T, ok, what) => { const r = await tour(T); ok(!r.length, what + (r.length ? ' | uruchomiło się lub popsuło: ' + r.join(', ').slice(0, 400) : '')); };
const file = (T, o, n = 'x.CappyMindMap') => T.ev(`MM.io.openFile(new File([typeof ${o}==='string'?${o}:JSON.stringify(${o})],${J(n)}))`);
const refs = `(()=>{const s=MM.sheet(),[a,b]=s.root.ch;return a.text.startsWith('Temat A')&&s.links.length===1&&s.links[0].a===a.id&&s.links[0].b===b.id&&a.ch[0].ch[0].text.startsWith('Temat D')})()`;

run(ROOT, {
  async plik(b, ok) {
    const T = await open(b, 'Ala'); await file(T, bad); await wait(200); ok(await T.ev('MM.count(MM.sheet().root)') === 5, 'spreparowany plik otwiera się, 5 tematów'); await quiet(T, ok, 'spreparowany plik niczego nie uruchamia');
    await file(T, bad); await wait(200); ok(await T.ev(refs), 'zmienione identyfikatory: połączenia i podtematy nadal pasują'); ok(await T.ev(`MM.sheet().root.ch[0].link===${J(U)}`), 'treść odnośnika zostaje w danych');
    ok(await T.ev(`(()=>{const a=JSON.stringify(MM.P.sheets.map(s=>[s.id,s.root,s.links]));return JSON.stringify(MM.normalize(JSON.parse(MM.app.serialize())).sheets.map(s=>[s.id,s.root,s.links]))===a})()`), 'ponowne otwarcie niczego już nie zmienia');
    await T.reload(); await T.until('window.MM&&MM.P&&MM.ed.lay'); await quiet(T, ok, 'po odświeżeniu (pamięć przeglądarki)');
    await file(T, J('{"format":"KapiMindMap","__proto__":{"zle":1},"sheets":[{"id":"__proto__","theme":"constructor","layout":"toString","__proto__":{"zle":1},"root":{"id":"constructor","text":"P","__proto__":{"zle":1},"ch":[{"id":"__proto__","text":"K"}]},"links":[{"id":"prototype","a":"constructor","b":"__proto__"}]}]}')); await wait(150);
    ok(await T.ev(`({}).zle===undefined&&MM.P.zle===undefined&&MM.sheet().zle===undefined&&MM.sheet().root.zle===undefined&&MM.sheet().root.ch.length===1&&MM.sheet().links.length===1`), 'klucze typu __proto__ nie zmieniają obiektów');
  },
  async wstawianie(b, ok) { // drugi poziom: nawet dane, które ominęły sprawdzanie na wejściu, są zabezpieczone przy wstawianiu
    const T = await open(b, 'Ala'); await T.ev(`(()=>{const P=${bad};P.cur=0;delete P.room;P.sheets[0].view=null;MM.walk(P.sheets[0].root,n=>{n.ch=n.ch||[]});MM.P=P;MM.ed.sel.clear();MM.ed.fit();MM.ui.renderAll()})()`); await quiet(T, ok, 'mapa, okna i eksporty bez sprawdzania na wejściu');
  },
  async pamiec(b, ok) {
    const T = await open(b, 'Ala'); await T.ev(`(()=>{const Z=${J(Z)};window.addEventListener('beforeunload',e=>e.stopImmediatePropagation(),true);MM.app.autosave=()=>{};localStorage.setItem('kapimindmap.prefs',JSON.stringify({lang:Z,tab:Z,seen:true,me:{id:Z,name:'Ala'+Z,color:${J(C)}},brokers:[Z],expOpts:{quality:Z,scale:Z},printOpts:{paper:Z},lastExport:'jpg'}));localStorage.setItem('kapimindmap.recent',JSON.stringify([{title:'x'+Z,at:Z,sheets:Z,data:'{'},Z,null]))})()`);
    await T.reload(); await T.until('window.MM&&MM.P&&MM.ed.lay'); await quiet(T, ok, 'spreparowane ustawienia i lista ostatnich');
    const V = await open(b, 'Olek', '&lang=' + U8 + '&template=' + U8); await quiet(V, ok, 'spreparowany adres (język, przykład)'); ok(await V.ev(`MM.lang==='pl'`), 'język tylko z listy');
  },
  async import(b, ok) {
    const T = await open(b, 'Ala'), x = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;'), I = async (n, s) => { await T.ev('MM.app.newProject()'); await wait(50); await T.ev('MM.ed.editing&&MM.ed.commitEdit()'); await file(T, J(s), n); await wait(150); await quiet(T, ok, 'import ' + n); };
    await I('a.opml', `<opml version="2.0"><body><outline text="O${x(Z)}" url="${x(U)}" _icons="${x(Z)}" _progress="${x(Z)}" _note="${x(Z)}"><outline text="P"/></outline></body></opml>`);
    await I('a.mm', `<map><node TEXT="F${x(Z)}" ID="${x(Z)}" LINK="${x(U)}"><node TEXT="G" ID="g"><arrowlink DESTINATION="${x(Z)}" MIDDLE_LABEL="${x(Z)}"/></node></node></map>`); ok(await T.ev('MM.sheet().links.length') === 1, 'FreeMind: połączenie zostaje');
    await I('a.md', `# M${Z}\n\n## [N](javascript:window.__zle=1)\n- [x] P${Z}\n  > ${Z}\n`); await I('a.puml', `@startmindmap\n* R${Z}\n** S\n@endmindmap`); await I('a.txt', `R\n  ${Z}\n`);
    await T.ev(`(async()=>{MM.app.newProject();const Z=${J(Z)},U=${J(U)};const t=(id,o)=>Object.assign({id:id+Z,title:id},o);const J=[{id:'s'+Z,title:'X'+Z,rootTopic:t('r',{href:U,labels:[Z],notes:{plain:{content:Z}},style:{properties:{'svg:fill':Z}},children:{attached:[t('a'),t('b')]}}),relationships:[{id:Z,end1Id:'a'+Z,end2Id:'b'+Z,title:Z}]}];await MM.io.openFile(new File([MM.makeZip([{name:'content.json',data:JSON.stringify(J)}])],'x.xmind'))})()`); await wait(150);
    ok(await T.ev(`MM.sheet().links.length===1&&MM.sheet().links[0].a===MM.sheet().root.ch[0].id`), 'XMind: połączenie zostaje'); await quiet(T, ok, 'import x.xmind');
    await T.ev(`(()=>{MM.app.newProject();MM.ed.editing&&MM.ed.commitEdit();MM.ed.paste('<opml version="2.0"><body><outline text="W" url="${x(U).replace(/'/g, "\\'")}" _icons="${x(Z).replace(/'/g, "\\'")}"><outline text="Q"/></outline></body></opml>')})()`); await wait(80); ok(await T.ev('MM.count(MM.sheet().root)') === 3, 'wklejenie gałęzi działa'); await quiet(T, ok, 'wklejona gałąź');
    ok(await T.ev(`(()=>{const r=MM.topic('a < b &lt; c',[MM.topic('xy](z) <b>',[],{note:'1 < 2 & 3',link:'https://pl.wikipedia.org/wiki/A_(b)?q=1&w=2'})]);const s=MM.newSheet('m',r);const k=MM.io.fromMarkdown(MM.io.toMarkdown([s]));return k.text===r.text&&k.ch[0].note===r.ch[0].note&&k.ch[0].text===r.ch[0].text&&decodeURIComponent(k.ch[0].link)===r.ch[0].link})()`), 'Markdown: po ponownym wczytaniu ten sam tekst');
  },
  async wspolpraca(b, ok) {
    const A = await open(b, 'Ala'); await A.ev('MM.app.newProject()'); await A.until('MM.ed.editing'); await A.ev(`MM.ed.commitEdit();MM.collab.forceRelay=true;MM.change(()=>{MM.addChild(MM.sheet().root,'Wspólne')});MM.collab.create()`); await A.until('MM.collab.room'); const link = await A.ev('MM.collab.link()');
    const has = s => `(()=>{let f=0;for(const h of MM.P.sheets)MM.walk(h.root,n=>{if(String(n.text).startsWith('${s}'))f=1});return !!f})()`;
    const B = await open(b, 'Olek'); await B.ev(`MM.collab.forceRelay=true;MM.collab.join(${J('#' + link.split('#')[1])})`); await B.until(has('Wspólne')); ok(true, 'zwykła współpraca działa');
    // osoba ze zmienioną aplikacją: ten sam pokój i klucz, wiadomości szyfrowane poprawnie, treść spreparowana
    const E = await open(b, 'Ewa'); const push = o => E.ev(`(async()=>{const m=/kmm=([\\w-]+)\\.([\\w-]+)/.exec(${J(link)}),un=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));if(!window.EV){const key=await crypto.subtle.importKey('raw',un(m[2]),'AES-GCM',false,['encrypt']);const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('kapimindmap:'+m[1])));const topic='kapimindmap/v1/'+[...h.slice(0,16)].map(x=>x.toString(16).padStart(2,'0')).join('');const q=new MM.collab.Mqtt(MM.prefs.brokers[0],topic,()=>{},()=>{});for(let i=0;i<100&&!q.ok;i++)await new Promise(r=>setTimeout(r,50));window.EV={key,q}}
      const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},EV.key,new TextEncoder().encode(JSON.stringify(Object.assign({i:'i'+Math.random(),f:'uEwa'},${o})))));const out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return EV.q.pub(out)})()`);
    const now = 'Math.floor(Date.now()/1000)+50', [sid, rid] = await A.ev('[MM.sheet().id,MM.sheet().root.id]');
    // zmiana, w której niezwykły jest tylko identyfikator, a reszta to zwykły temat
    await push(`{t:'ops',items:((k,v)=>[['n:'+k,JSON.stringify({text:'Zwykłe',icons:[]}),v],['p:'+k,${J(J(rid))},v]])(${J(sid + '\u0001zx' + Z)},[${now},'uEwa'])}`);
    await A.until(has('Zwykłe')); await B.until(has('Zwykłe')); await wait(100); await quiet(A, ok, 'temat z niezwykłym identyfikatorem: osoba 1'); await quiet(B, ok, 'temat z niezwykłym identyfikatorem: osoba 2');
    await push(`{t:'hello',n:'Ewa'+${J(Z)},c:${J(C)},s:${J('zx' + Z)},sh:${J(sid)}}`); await A.until('MM.collab.peers.size>=2'); await wait(100); ok(await A.ev('document.querySelectorAll("#world .peer-mark").length') >= 1, 'zaznaczenie tej osoby widać na mapie');
    await push(`{t:'ops',items:(P=>{const v=[${now},'uEwa'],S='\\u0001',s=P.sheets[0],L=[];const {root,links,view,...m}=s;L.push(['S:'+s.id,JSON.stringify({...m,root:root.id,view:'x',links:'y'}),v]);const rec=(n,p)=>{const {ch,...c}=n,k=s.id+S+n.id;L.push(['n:'+k,JSON.stringify({...c,ch:'x'}),v],['p:'+k,JSON.stringify(p),v]);if(ch&&ch.length)L.push(['o:'+k,JSON.stringify(ch.map(x=>x.id)),v]);(ch||[]).forEach(x=>rec(x,n.id))};rec(root,'');for(const l of links)L.push(['l:'+s.id+S+l.id,JSON.stringify(l),v]);L.push(['m',JSON.stringify({title:P.title,room:'zly',sheets:'x',cur:'y'}),v]);return L})(${bad})}`);
    await A.until(has('Temat D')); await B.until(has('Temat D')); await wait(200);
    ok(await A.ev(has('Wspólne') + '&&MM.P.room===MM.collab.room.id'), 'własne tematy i pokój zostają');
    const ids = T => T.ev(`JSON.stringify(MM.P.sheets.map(s=>{const o=[s.id,s.layout,s.theme];MM.walk(s.root,(n,p)=>{o.push([n.id,p&&p.id,n.text])});return [o,s.links.map(l=>[l.id,l.a,l.b])]}))`); ok(await ids(A) === await ids(B), 'u wszystkich te same identyfikatory i odwołania');
    for (const T of [A, B]) { await T.ev('MM.ui.switchSheet(MM.P.sheets.length-1)'); ok(await T.ev(refs), 'arkusz od tej osoby: połączenia i podtematy pasują'); }
    await push(`{t:'ops',items:[null,5,['n:z'],['n:z\\u0001q','{',[1,'x']],['S:z','null',[${now},'uEwa']],[{},'{}',[1,'x']],['S:z','{"root":"q"}',['a',{}]],['S:w','{"root":"w"}',[1e300,'uEwa']],['o:s','{"a":1}',[${now},'uEwa']],['m','5',[${now},'uEwa']]]}`); await push(`{t:'ops',items:{length:3}}`); await push(`{t:'ck',id:'c',n:1e9,k:1e9,d:'x'}`); await push(`{t:'hello',f:{a:1},n:'x'}`); await wait(500);
    await quiet(A, ok, 'spreparowana zmiana: osoba 1'); await quiet(B, ok, 'spreparowana zmiana: osoba 2'); await A.ev('MM.change(()=>{MM.addChild(MM.sheet().root,"Q")});MM.ui.undo()'); await quiet(A, ok, 'po cofnięciu');
    await A.ev(`MM.change(()=>{MM.addChild(MM.P.sheets[0].root,'Dalej')})`); await B.until(has('Dalej')); await wait(300); ok(await ids(A) === await ids(B), 'dalsza wspólna praca działa');
  },
  async zgodnosc(b, ok) { // zwykłe pliki otwierają się bez zmian
    const T = await open(b, 'Ala'); const r = await T.ev(`(()=>{const out=[],s=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);for(const tp of MM.TEMPLATES){const h=JSON.parse(JSON.stringify(tp.make()));MM.walk(h.root,n=>{n.icons=n.icons||[]});const x=h.root.ch[0];Object.assign(x,{color:'#ABCDEF',note:"x < y && z > 'q'\\n2",link:'https://a.pl/?a=1&b=2',shape:'pill',side:'L',bold:true,fold:true,task:25,by:{n:'Ola',c:'#16a34a',at:'2026-01-01T10:00:00.000Z'},nowe:{a:[1]}});h.links.push({id:'l1',a:x.id,b:h.root.ch[1].id,text:'a & b',color:'#112233',arrow:'both',solid:true,bend:-0.3});h.view={x:1.5,y:-2,z:0.8};const P={format:'KapiMindMap',version:1,title:'T',sheets:[h],cur:0,wlasne:{x:[1,{y:2}]}};const q=MM.normalize(JSON.parse(JSON.stringify(P)));if(s(P)!==s(q))out.push(tp.id)}return out})()`); ok(!r.length, 'wszystkie przykłady i pola bez zmian ' + r);
    await file(T, `({format:'KapiMindMap',sheets:[{name:'S',root:{id:7,text:'Siedem',ch:[{id:'temat 8 – ż',text:'Osiem',link:'pl.wikipedia.org/wiki/Ż'},{text:'Bez id'}]},links:[{a:7,b:'temat 8 – ż'}]}]})`); await wait(150); ok(await T.ev(`MM.sheet().links.length===1&&MM.sheet().links[0].b===MM.sheet().root.ch[0].id&&MM.count(MM.sheet().root)===3`), 'stary plik z liczbami, spacjami i polskimi znakami w identyfikatorach');
    await T.ev(`MM.ed.select(MM.sheet().root.ch[0].id)`); ok(await T.ev(`document.querySelector('#insp a.btn').getAttribute('href')`) === 'pl.wikipedia.org/wiki/Ż', 'zwykły odnośnik działa');
  }
});
