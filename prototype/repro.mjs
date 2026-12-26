import {Schema} from 'prosemirror-model';import {EditorState,AllSelection,TextSelection} from 'prosemirror-state';import {deleteSelection} from 'prosemirror-commands';
const s=new Schema({nodes:{doc:{content:'section+'},section:{content:'paragraph+',attrs:{id:{default:null}},isolating:true},paragraph:{content:'text*'},text:{}}});
const P=t=>s.node('paragraph',null,t?s.text(t):null),S=(id,...t)=>s.node('section',{id},t.map(P));
const ids=d=>{const r=[];d.forEach(x=>r.push(x.attrs.id));return JSON.stringify(r)};
for(const [nom,doc] of [['1 document',s.node('doc',null,[S('A','un','deux')])],['2 documents',s.node('doc',null,[S('A','un','deux'),S('B','trois')])]]){
 const e=EditorState.create({doc});const fin=doc.content.size;
 for(const [n,sel] of [['tout sélectionner',new AllSelection(doc)],['sélection de texte complète',TextSelection.create(doc,2,fin-2)]]){
  const x=e.apply(e.tr.setSelection(sel));let y=x;deleteSelection(x,t=>y=x.apply(t));console.log(nom,'|',n,'| effacer ->',ids(y.doc),'| taper ->',ids(x.apply(x.tr.insertText('z')).doc))}}
