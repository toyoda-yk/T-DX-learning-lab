import {validate,publicCatalog} from '../catalog.js';
import {lessonView} from '../student.js';
import {lessonFields} from './fields.js';
import {examCategory,examCategories} from '../core.js';
import {catalogInventory,catalogLoss} from '../catalog-inventory.js';
const local=location.protocol==='file:' || ['localhost','127.0.0.1'].includes(location.hostname);
const key='learning-lab-teacher-v1'+(local?'':':'+new URL('../',location.href).pathname);
const backupKey=key+':previous';
const by=id=>document.getElementById(id);
const released=await fetch('../data/catalog.json',{cache:'no-store'}).then(r=>r.json());
function toEditable(lesson){
  const editable=structuredClone(lesson);
  Object.assign(editable,{approved:true,rightsApproved:true,published:true});
  for(const group of editable.groups)for(const question of group.questions)question.approved=true;
  return editable;
}
let savedStorage=localStorage.getItem(key);
let data=JSON.parse(savedStorage||'null');
if(!data){
  data={...released,lessons:released.lessons.map(toEditable)};
}
data.lessons.forEach(lesson=>{lesson.category=examCategory(lesson.category);});
let selected=null, mode='lesson';
const editor=by('edit');
const renderFields=lessonFields(by('lesson-fields'),editor);
const write=x=>{
  if(mode==='lesson'&&x&&typeof x==='object')x={...x,category:examCategory(x.category)};
  editor.value=JSON.stringify(x,null,2);
  by('json-editor').open=mode!=='lesson';
  renderFields(mode==='lesson',true);
};
editor.onchange=()=>renderFields(mode==='lesson');
const message=t=>{by('message').textContent=t;};
function persist(next){
  const errors=validate(next,{allowLegacyCategories:true});
  if(errors.length)throw Error(errors.join('\n'));
  if(localStorage.getItem(key)!==savedStorage)throw Error('別のタブで教材が更新されました。再読み込みしてから変更してください。');
  next.lessons.forEach(lesson=>{lesson.category=examCategory(lesson.category);});
  const previous=JSON.stringify(data);
  const updated=JSON.stringify(next);
  if(previous!==updated)localStorage.setItem(backupKey,previous);
  localStorage.setItem(key,updated);
  savedStorage=updated;
  data=next;draw();message('保存しました。');
}
function draw(){
  for(const k of ['year','category']){
    const value=by(k).value;
    const values=k==='category'?examCategories:[...new Set(data.lessons.map(l=>l.year))].sort((a,b)=>b-a);
    by(k).replaceChildren(new Option('すべて',''),...values.map(x=>new Option(x,x)));
    by(k).value=Array.from(by(k).options).some(o=>o.value===value)?value:'';
  }
  const query=by('search').value.toLowerCase();
  by('list').replaceChildren(...data.lessons.filter(l=>l.title.toLowerCase().includes(query)&&['year','category'].every(k=>!by(k).value||by(k).value===String(l[k]))).map(l=>{
    const button=document.createElement('button');
    button.textContent=l.title+(!examCategories.includes(l.category)?'（カテゴリ要変更）':l.published?'（公開指定）':'（非公開）');
    button.onclick=()=>selectLesson(l);return button;
  }));
}
function selectLesson(l){mode='lesson';selected=l.id;write(l);message('');}
function attempt(fn){try{fn();}catch(e){message('入力を確認してください。\n'+e.message);}}
function draft(){
  const x=JSON.parse(by('edit').value);
  if(mode==='settings')return {...data,settings:x};
  if(mode==='backup'){
    const errors=validate(x,{allowLegacyCategories:true});
    if(errors.length)throw Error(errors.join('\n'));
    const imported=new Set(x.lessons.map(lesson=>lesson.id));
    return {...x,lessons:[...data.lessons.filter(lesson=>!imported.has(lesson.id)),...x.lessons]};
  }
  if(!examCategories.includes(examCategory(x?.category)))throw Error('カテゴリは模試・模擬試験・定期考査から選択してください。');
  if(selected&&selected!==x?.id)throw Error('教材IDは変更できません。複製で新しい教材を作ってください。');
  if(!selected&&data.lessons.some(l=>l.id===x?.id))throw Error('既存の教材IDです。');
  return {...data,lessons:[...data.lessons.filter(l=>l.id!==selected),x]};
}
function download(name,object){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(object,null,2)+'\n'],{type:'application/json'}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
by('file').onchange=async e=>{
  try{
    const file=e.target.files[0];if(!file)return;
    const x=JSON.parse(await file.text());
    if(x?.version!==undefined){mode='backup';selected=null;write(x);message('保存すると同じIDの教材と設定を復元します。バックアップにない教材は保持します。');}
    else{mode='lesson';selected=data.lessons.some(l=>l.id===x?.id)?x.id:null;write(x);by('json-editor').open=by('lesson-fields').hidden;message('検証して保存すると取り込みます。');}
  }catch(e){message('JSONを読み込めません。 '+e.message);}
  finally{by('file').value='';}
};
by('save').onclick=()=>attempt(()=>{
  const next=draft();
  const errors=validate(next,{allowLegacyCategories:true});
  if(errors.length)throw Error(errors.join('\n'));
  const loss=catalogLoss(catalogInventory(data),catalogInventory(next));
  if(loss.length&&!confirm('このブラウザーの伴走が減ります。保存しますか？\n'+loss.join('\n')))return;
  if(mode==='backup'&&!confirm('同じIDの教材と設定を復元しますか？'))return;
  const value=JSON.parse(by('edit').value);
  persist(next);
  if(mode==='lesson')selected=value.id;
});
by('new').onclick=()=>{
  selected=null;mode='lesson';
  write({id:'',title:'',summary:'',year:new Date().getFullYear(),date:'',category:'模試',order:1,approved:false,rightsApproved:false,published:false,groups:[]});
  by('lesson-fields').querySelector('input').focus();
  message('教材情報を入力し、必要に応じて大問と小問を追加してください。');
};
by('settings').onclick=()=>{mode='settings';selected=null;write(data.settings);};
by('copy').onclick=()=>attempt(()=>{
  if(mode!=='lesson')throw Error('複製する教材を選んでください。');
  if(!confirm('編集中の教材を複製しますか？'))return;
  const l=JSON.parse(by('edit').value);
  let index=1;while(data.lessons.some(x=>x.id===l.id+'-copy-'+index))index++;
  l.id+='-copy-'+index;l.title+='（複製）';l.published=false;l.approved=false;l.rightsApproved=false;
  selected=null;write(l);message('複製内容を確認して保存してください。');
});
by('delete').onclick=()=>attempt(()=>{
  if(!selected)throw Error('保存済みの教材を選択してください。');
  if(confirm('選択した教材をこのブラウザーの一覧から削除しますか？')){persist({...data,lessons:data.lessons.filter(l=>l.id!==selected)});selected=null;editor.value='';renderFields(false);}
});
by('backup').onclick=()=>download('teacher-backup.json',data);
by('restore-release').onclick=()=>attempt(()=>{
  const published=released.lessons.find(lesson=>lesson.id===selected);
  if(!published)throw Error('公開版にある教材を一覧で選んでください。');
  if(!confirm('選択した教材の作業データを公開版で置き換えますか？ 現在の状態は変更直前のバックアップに残ります。'))return;
  const restored=toEditable(published);
  persist({...data,lessons:data.lessons.map(lesson=>lesson.id===selected?restored:lesson)});
  selectLesson(restored);
  message('公開版から選択した教材を復元しました。');
});
by('previous-backup').onclick=()=>attempt(()=>{
  const previous=localStorage.getItem(backupKey);
  if(!previous)throw Error('変更直前のバックアップはまだありません。');
  download('teacher-backup-before-change.json',JSON.parse(previous));
});
by('export').onclick=()=>attempt(()=>{
  const candidate=publicCatalog(data);
  const loss=catalogLoss(catalogInventory(released),catalogInventory(candidate));
  if(loss.length&&!confirm('現在の公開版から教材・伴走が減ります。意図した変更として確認用JSONを書き出しますか？\n'+loss.join('\n')))return;
  download('catalog.json',candidate);
});
by('preview').onclick=()=>attempt(()=>{
  if(mode!=='lesson')throw Error('教材を選んでください。');
  const next=draft(), errors=validate(next,{allowLegacyCategories:true});if(errors.length)throw Error(errors.join('\n'));
  const l=next.lessons.at(-1);
  const area=by('preview-area');
  area.innerHTML='<h2>生徒用プレビュー</h2><div id="preview-body"></div>';
  const body=by('preview-body');
  function show(view){
    lessonView(body,l,view,show);
    body.querySelector('.crumb a').textContent='プレビューを閉じる';
    body.querySelector('.crumb a').onclick=e=>{e.preventDefault();area.replaceChildren();};
  }
  show();area.scrollIntoView();
});
for(const id of ['search','year','category'])by(id).oninput=draw;
draw();if(data.lessons.length)selectLesson(data.lessons[0]);
