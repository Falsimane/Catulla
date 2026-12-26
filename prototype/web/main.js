import {Schema} from 'prosemirror-model';import {EditorState,TextSelection,Plugin,PluginKey} from 'prosemirror-state';import {EditorView,Decoration,DecorationSet} from 'prosemirror-view';
import {history,undo,redo} from 'prosemirror-history';import {keymap} from 'prosemirror-keymap';import {baseKeymap,toggleMark} from 'prosemirror-commands';import {inputRules,InputRule} from 'prosemirror-inputrules';
const invoke=window.__TAURI__.core.invoke,$=x=>document.getElementById(x);
const schema=new Schema({nodes:{doc:{content:'section+'},section:{content:'paragraph+',attrs:{id:{default:null}},isolating:true,toDOM:n=>['section',{'data-id':n.attrs.id},0]},
 paragraph:{content:'text*',attrs:{style:{default:'corps'}},toDOM:n=>['p',{'data-style':n.attrs.style},0],parseDOM:[{tag:'p',getAttrs:d=>({style:d.dataset.style||'corps'})}]},text:{}},
 marks:{em:{toDOM:()=>['em',0],parseDOM:[{tag:'em'},{tag:'i'}]},strong:{toDOM:()=>['strong',0],parseDOM:[{tag:'strong'},{tag:'b'}]}}});
const plugins=()=>[inputRules({rules:[new InputRule(/ ([;!?])$/,'\u202f$1'),new InputRule(/ :$/,'\u00a0:')]}),ortho,history(),keymap({'Mod-z':undo,'Mod-y':redo,'Mod-i':toggleMark(schema.marks.em)}),keymap(baseKeymap)];
const cle=new PluginKey('ortho'),connus=new Map();
// Correcteur : décorations par paragraphe, mots déjà vus gardés en mémoire, contrôle différé hors de la frappe.
const ortho=new Plugin({key:cle,state:{init:()=>({deco:DecorationSet.empty,sales:null}),apply(tr,v){let{deco,sales}=v;const m=tr.getMeta(cle);if(tr.docChanged){deco=deco.map(tr.mapping,tr.doc);if(sales)sales=sales.map(p=>tr.mapping.map(p));sales=[...(sales||[]),tr.selection.$from.before(2)]}
 if(m){for(const[a,b]of m.zones)deco=deco.remove(deco.find(a,b));deco=deco.add(tr.doc,m.fautes);sales=m.reste}return{deco,sales}}},props:{decorations(s){return cle.getState(s).deco}}});
let mOrtho=null,finOrtho=null,nbFautes=0;
const mots=t=>[...t.matchAll(/[\p{L}]+(?:[’'-][\p{L}]+)*/gu)];
function planifier(d=250){clearTimeout(mOrtho);mOrtho=setTimeout(controler,d)}
async function controler(){const st=vue.state;let s=cle.getState(st).sales;const l=[];if(s===null)st.doc.descendants((n,p)=>{if(n.isTextblock){l.push(p);return false}});else l.push(...new Set(s));
 const lot=l.slice(0,60),neufs=new Set();for(const p of lot){const n=st.doc.nodeAt(p);if(n?.isTextblock)for(const m of mots(n.textContent))if(!connus.has(m[0]))neufs.add(m[0])}
 if(neufs.size){const a=[...neufs],f=new Set(await invoke('verifier',{mots:a}));for(const m of a)connus.set(m,!f.has(m))}
 if(vue.state!==st)return planifier();
 const zones=[],fautes=[];const cur=st.selection.head;for(const p of lot){const n=st.doc.nodeAt(p);if(!n?.isTextblock)continue;zones.push([p,p+n.nodeSize]);for(const m of mots(n.textContent)){const a=p+1+m.index,b=a+m[0].length;if(!connus.get(m[0])&&cur!==b)fautes.push(Decoration.inline(a,b,{class:'faute'}))}}
 const reste=l.slice(60);vue.dispatch(st.tr.setMeta(cle,{zones,fautes,reste}));if(reste.length)planifier(0);else{nbFautes=document.querySelectorAll('.faute').length;finOrtho?.();finOrtho=null}}
const mt=()=>performance.timeOrigin+performance.now();
const peint=()=>new Promise(ok=>requestAnimationFrame(()=>{const c=new MessageChannel();c.port1.onmessage=()=>ok(mt());c.port2.postMessage(0)}));
const dors=ms=>new Promise(ok=>setTimeout(ok,ms));
let vue,projet,frappes=null,sales=new Set(),minuterie,sauves=0,travail=[];
const compte=t=>(t.match(/[\p{L}\p{N}]+/gu)||[]).length;
async function sauver(){minuterie=null;const ids=sales;sales=new Set();const l=[];vue.state.doc.forEach(s=>{if(ids.has(s.attrs.id))l.push(s)});
 for(const s of l){await invoke('ecrire',{id:s.attrs.id,json:JSON.stringify({version:1,content:s.content.toJSON()}),texte:s.textBetween(0,s.content.size,'\n')});sauves++}}
function dispatch(tr){const t=performance.now();vue.updateState(vue.state.apply(tr));if(tr.docChanged){planifier();const s=vue.state.selection.$from.node(1);sales.add(s.attrs.id);$('pied').textContent=compte(s.textContent)+' mots';
  minuterie??=setTimeout(sauver,1000);if(frappes){travail.push(performance.now()-t);const i=frappes.length;frappes.push(0);peint().then(x=>frappes[i]=x)}}}
const section=(id,j)=>schema.nodeFromJSON({type:'section',attrs:{id},content:JSON.parse(j).content});
async function ouvrir(ids){const txt=await invoke('lire',{ids});const doc=schema.node('doc',null,txt.map((j,i)=>section(ids[i],j)));const state=EditorState.create({doc,plugins:plugins()});
 if(vue)vue.updateState(state);else vue=new EditorView($('zone'),{state,dispatchTransaction:dispatch,attributes:{spellcheck:'false',lang:'fr'}});
 planifier(30);$('zone').scrollTop=0;document.querySelectorAll('#arbre .actif').forEach(e=>e.classList.remove('actif'));$('a'+ids[0])?.classList.add('actif')}
async function chercher(q){const r=await invoke('chercher',{q});$('res').replaceChildren(...r.map(([id,x])=>{const d=document.createElement('div');d.textContent=x;d.onclick=()=>ouvrir([id]);return d}));return r.length}
$('q').oninput=e=>chercher(e.target.value);
const stat=a=>{a=[...a].sort((x,y)=>x-y);const p=q=>+a[Math.min(a.length-1,Math.ceil(q*a.length)-1)].toFixed(1);return{n:a.length,p50:p(.5),p95:p(.95),p99:p(.99),max:p(1)}};
let finTape;window.finTape=t=>finTape(t);
async function taper(n){const mil=vue.state.doc.child(vue.state.doc.childCount>>1);let pos=0;vue.state.doc.forEach((s,o)=>{if(s===mil)pos=o});
 const p=vue.state.doc.resolve(pos+Math.floor(mil.nodeSize/2));vue.dispatch(vue.state.tr.setSelection(TextSelection.near(p)).scrollIntoView());vue.focus();for(let k=0;!document.hasFocus()&&k<200;k++)await dors(100);vue.focus();await dors(800);
 frappes=[];travail=[];const env=await new Promise(ok=>{finTape=ok;invoke('taper',{n})});await dors(600);const f=frappes;frappes=null;await invoke('cliche',{nom:'frappe-'+vue.state.doc.childCount});await dors(300);
 return{envoyees:env.length,recues:f.length,focus:document.hasFocus(),latence:f.length===env.length?stat(f.map((x,i)=>x-env[i])):null,js:stat(travail)}}
async function defile(){const z=$('zone');z.scrollTop=0;await dors(200);const d=[];let t=await peint();for(let i=0;i<240;i++){z.scrollTop+=400;const u=await peint();d.push(u-t);t=u}return stat(d)}
const note=(k,v)=>invoke('journal',{m:k+' '+JSON.stringify(v)});
async function banc(o){const i_cv=o.cv;const R={ua:navigator.userAgent,ouverture_ms:Math.round(o.t1-o.t0),demarrage:o};
 if(o.partie!=='continu'){R.frappe_document=await taper(200);note('frappe',R.frappe_document);await dors(1500);
 let d=[];for(let i=0;i<100;i++){const x=projet.docs[(i*97)%300].id,t=mt();await ouvrir([x]);d.push(await peint()-t);await dors(60)}R.changement=stat(d);note('changement',R.changement);
 d=[];let nb=0;const mots=['regard','maison','sans','mer','lumière','vieux','chant','porte','arbre*','la'];for(let i=0;i<50;i++){const t=mt();nb+=await chercher(mots[i%10]);d.push(await peint()-t);await dors(40)}R.recherche={...stat(d),resultats:nb};note('recherche',R.recherche);
 }if(o.partie!=='document')for(const cv of i_cv?[false,true]:[false]){document.body.classList.toggle('cv',cv);const ids=projet.docs.slice(100,150).map(x=>x.id);await ouvrir([projet.docs[0].id]);await dors(300);
  const t=mt();await ouvrir(ids);const po=new Promise(ok=>finOrtho=ok);const c={affichage_ms:Math.round(await peint()-t),mots:compte(vue.state.doc.textBetween(0,vue.state.doc.content.size,' ')),paragraphes:document.querySelectorAll('.ProseMirror p').length};
  await po;c.ortho_complet_ms=Math.round(mt()-t);c.fautes=nbFautes;note('continu affiché',c);await dors(1500);c.frappe=await taper(200);note('continu frappe',c.frappe);await invoke('cliche',{nom:cv?'continu-cv':'continu'});await dors(500);note('cliché','ok');c.defilement=await defile();note('défilement',c.defilement);R[cv?'continu_content_visibility':'continu']=c;await dors(1500)}
 R.sauvegardes=sauves;await invoke('fin',{json:JSON.stringify(R,null,1)})}
(async()=>{const i=await invoke('ouvrir_projet');projet=JSON.parse(i.projet);const t_ipc=mt();$('arbre').replaceChildren(...projet.docs.map(d=>{const e=document.createElement('div');e.id='a'+d.id;e.textContent=d.titre;e.onclick=()=>ouvrir([d.id]);return e}));
 await ouvrir([projet.docs[0].id]);const t1=await peint();vue.focus();invoke('journal',{m:'PRET paragraphes='+document.querySelectorAll('.ProseMirror p').length+' arbre='+$('arbre').children.length});if(i.banc){document.title='MESURE';document.body.style.pointerEvents='none';const b=document.createElement('div');b.textContent='MESURE EN COURS : ne pas toucher, fermeture automatique';b.style='position:fixed;top:0;right:0;background:#a33;color:#fff;padding:6px 12px';document.body.append(b);await dors(1500);try{await banc({t0:i.t0,t_main:i.t_main,t_page:performance.timeOrigin,t_ipc,t1,index_ms:i.index_ms,cv:i.cv,partie:i.partie})}catch(e){await invoke('fin',{json:'ERREUR '+e+'\n'+e.stack})}}})();
