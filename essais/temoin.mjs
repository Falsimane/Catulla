// Projet témoin des essais de vitesse, d'endurance et de paquet : 300 documents de 1 000 mots, vocabulaire tiré du dictionnaire Hunspell.
// Écrit exprès au tout premier format : chaque essai le convertit. usage : node essais/temoin.mjs [DOSSIER]
import fs from 'node:fs';import crypto from 'node:crypto';
const D=process.argv[2]??new URL('temoin',import.meta.url).pathname;if(fs.existsSync(D)){console.error('déjà là : '+D);process.exit(1)}fs.mkdirSync(D+'/docs',{recursive:true});
let s=42;const r=()=>(s=(s*1664525+1013904223)>>>0)/2**32,pick=a=>a[r()*a.length|0];
const dic=['fr','fr_FR'].map(x=>`/usr/share/hunspell/${x}.dic`).find(fs.existsSync);
const voc=fs.readFileSync(dic,'utf8').split('\n').slice(1).map(l=>l.split(/[\/\t ]/)[0]).filter(w=>/^[a-zàâéèêëîïôùûüçœ]{3,11}$/.test(w));
const outils='le la les un une des de du et dans sur avec sans pour qui que elle il son sa ses mais comme plus puis vers'.split(' ');
const mot=()=>r()<.45?pick(outils):r()<.01?pick(voc)+'xq':pick(voc);
const docs=[];let total=0;
for(let i=0;i<300;i++){const id=crypto.randomUUID();let n=0;const content=[{type:'paragraph',attrs:{style:'titre'},content:[{type:'text',text:`Scène ${i+1}`}]}];n+=2;
 while(n<1000){const k=Math.min(1000-n,30+(r()*70|0));const m=Array.from({length:k},mot);m[0]=m[0][0].toUpperCase()+m[0].slice(1);
  const c=k>12?[{type:'text',text:m.slice(0,6).join(' ')+' '},{type:'text',marks:[{type:'em'}],text:m.slice(6,9).join(' ')},{type:'text',text:' '+m.slice(9).join(' ')+'.'}]:[{type:'text',text:m.join(' ')+'.'}];
  content.push({type:'paragraph',attrs:{style:'corps'},content:c});n+=k}
 total+=n;fs.writeFileSync(`${D}/docs/${id}.json`,JSON.stringify({version:1,content}));
 docs.push({id,titre:`Scène ${i+1}`,parent:`Chapitre ${1+(i/10|0)}`,synopsis:Array.from({length:20},mot).join(' '),statut:'Premier jet',mots:n})}
fs.writeFileSync(D+'/projet.json',JSON.stringify({version:1,titre:'Témoin',docs}));console.log({dic,voc:voc.length,docs:docs.length,total});
