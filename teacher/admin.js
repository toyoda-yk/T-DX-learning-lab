import {validate,publicCatalog,syncExercises,missingExercises,missingSlides,checkCatalogFileSize} from '../catalog.js?v=20261201205555864';
import {lessonView} from '../student.js?v=20261201205555864';
import {lessonFields} from './fields.js?v=20261201205555864';
import {examCategory,examCategories} from '../core.js?v=20261201205555864';
import {catalogInventory,catalogLoss} from '../catalog-inventory.js?v=20261201205555864';
import {mountClassroom} from './classroom.js?v=20261201205555864';
import {loadClassroomPdf} from './classroom-pdf-loader.js?v=20261201205555864';
import {lessonSlideFrameHtml,slideHtmlError,slideHtmlMaxBytes} from '../lesson-slides.js?v=20261201205555864';
import {openTeacherCatalogStorage} from './catalog-storage.js?v=20261201205555864';
const local=location.protocol==='file:' || ['localhost','127.0.0.1'].includes(location.hostname);
const key='learning-lab-teacher-v1'+(local?'':':'+new URL('../',location.href).pathname);
const by=id=>document.getElementById(id);
const released=await fetch('../data/catalog.json',{cache:'no-store'}).then(r=>r.json());
function toEditable(lesson){
  const editable=structuredClone(lesson);
  Object.assign(editable,{approved:true,rightsApproved:true,published:true});
  for(const group of editable.groups)for(const question of group.questions)question.approved=true;
  for(const slide of editable.slides||[])Object.assign(slide,{approved:true,rightsApproved:true,published:true});
  return editable;
}
const releaseBase=globalThis.crypto?.subtle
  ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(released)))),byte=>byte.toString(16).padStart(2,'0')).join('')
  : null;
const editableRelease=()=>({...released,lessons:released.lessons.map(toEditable),importBase:releaseBase});
function matchesRelease(candidate){
  return JSON.stringify(candidate)===JSON.stringify(publicCatalog(editableRelease()));
}
const catalogStorage=await openTeacherCatalogStorage(key,{localStorage,indexedDB:globalThis.indexedDB});
let data=catalogStorage.current||editableRelease();
data.lessons.forEach(lesson=>{lesson.category=examCategory(lesson.category);});
try{
  if(matchesRelease(publicCatalog(data)))data.importBase=releaseBase;
}catch{
  // Keep older drafts editable even when they need validation before export.
}
let selected=null, mode='lesson';
let staged=false, baseline='', saving=false;
const editor=by('edit');
const kit=JSON.parse(by('author-kit').textContent);
const classroomRoot=by('classroom-root');
const classroomScreen=classroomRoot.closest('.classroom-screen');
const classroomAdmin=classroomScreen.parentElement;
const projectionSiblings=[...classroomAdmin.children].filter(child=>child!==classroomScreen&&!child.inert);
mountClassroom(classroomRoot,kit.classroom.sample,released.lessons,{
  loadPdf:typeof loadClassroomPdf==='function'?loadClassroomPdf:undefined,
  exportJson:data=>download('授業用教材.json',data),
  onProjectionChange(active){
    classroomAdmin.toggleAttribute('data-classroom-projecting',active);
    for(const child of projectionSiblings)child.inert=active;
  }
});
for(const [name,file,type] of [
  ['policy','授業用教材作成方針.md','text/markdown'],
  ['prompt','授業用教材JSON作成用プロンプト.md','text/markdown'],
  ['schema','授業用教材JSONスキーマ.json','application/json'],
  ['sample','授業用教材JSONサンプル.json','application/json']
]){
  by('classroom-kit-'+name).onclick=()=>download(file,kit.classroom[name],type);
}
function navigate(next){
  document.querySelectorAll('[data-screen]').forEach(el=>{el.hidden=!el.dataset.screen.split(' ').includes(next);});
  by('admin-home').hidden=next==='home';
  by('resume-edit').hidden=next==='edit'||!unsaved();
  if(next==='publish')releaseSummary();
  if(next!=='edit')by('preview-area').replaceChildren();
  message('');
  window.scrollTo(0,0);
}
const unsaved=()=>staged||editor.value!==baseline;
function mayReplace(){return !saving&&(!unsaved()||confirm('保存前の編集内容を閉じますか？'));}
function go(next){
  if(saving)return;
  if(next==='slides'){openSlides();return;}
  if(unsaved()&&next==='publish'){
    message('公開用カタログには保存済みの内容が入ります。先に「検証して保存」を押してください。');return;
  }
  if(!by('slides-panel').hidden){
    if(!mayReplaceSlide())return;
    closeSlideForm();
  }
  navigate(next);
}
document.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>go(button.dataset.go));
by('admin-home').onclick=()=>go('home');
by('resume-edit').onclick=()=>navigate('edit');
by('author-year').value=new Date().getFullYear();
by('kit-schema').onclick=()=>download('教材JSONスキーマ.json',kit.schema);
by('kit-sample').onclick=()=>download('新規教材JSONサンプル.json',kit.sample);
by('author-form').onsubmit=e=>{
  e.preventDefault();
  const activities=new FormData(e.target).getAll('activity'),title=by('author-title').value.trim();
  if(!title||!activities.length){message('教材名と、作成する活動を1つ以上指定してください。');return;}
  const settings=['教材名：'+title,'年度：'+by('author-year').value,'種類：'+by('author-category').value,'作成する活動：'+activities.join('、')];
  download('教材JSON作成用プロンプト.md','## 今回の作成依頼\n\n'+settings.join('\n')+'\n\n'+kit.prompt,'text/markdown');
};
const renderFields=lessonFields(by('lesson-fields'),editor);
const write=x=>{
  if(mode==='lesson'&&x&&typeof x==='object')x={...x,category:examCategory(x.category)};
  editor.value=JSON.stringify(x,null,2);
  baseline=editor.value;
  by('json-editor').open=mode!=='lesson';
  renderFields(mode==='lesson',true);
  lessonCounts(mode==='lesson'?x:null);
  by('slides-from-lesson').hidden=mode!=='lesson'||!selected;
};
editor.onchange=()=>renderFields(mode==='lesson');
const message=t=>{by('message').textContent=t;};
function lessonCounts(l){
  const qs=l?.groups?.flatMap(g=>g.questions)||[];
  const units=qs.flatMap(q=>q.coachUnits||[q]).filter(u=>u.first).length;
  const labs=qs.reduce((sum,q)=>sum+(q.labUnits?.length||0)+Number(Boolean(q.lab)),0);
  by('lesson-counts').textContent=l?'登録内容：大問 '+l.groups.length+' ／ 小問 '+qs.length+' ／ 伴走 '+units+' ／ Webアプリ登録 '+labs+' ／ 類題 '+qs.reduce((n,q)=>n+(q.exercises?.length||0)+Number(Boolean(q.practice)),0):'';
}
function releaseSummary(){
  const l=data.lessons.find(item=>item.id===by('manage-lesson').value);
  let status='登録済み教材はありません。';
  if(publishableLesson(l)){
    const questions=l.groups.flatMap(group=>group.questions).filter(question=>question.approved).length;
    status='この教材は書き出し対象です。活動の公開を指定した小問は '+questions+' 件です。';
    if(l.slides?.length)status+=' 解説スライドは '+l.slides.filter(slideApprovals).length+' 件を書き出します。';
  }else if(l){
    status='この教材は現在の書き出し対象外です。内容確認・権利確認・公開指定・カテゴリを確認してください。';
  }
  by('release-summary').textContent=status;
  by('merge-exercises').disabled=!released.lessons.some(x=>x.id===l?.id);
  by('restore-release').disabled=!released.lessons.some(x=>x.id===l?.id);
  by('slides-from-publish').disabled=!l;
}
by('manage-lesson').onchange=releaseSummary;
async function persist(next){
  if(saving)throw Error('教材を保存しています。完了してから操作してください。');
  const errors=validate(next,{allowLegacyCategories:true});
  if(errors.length)throw Error(errors.join('\n'));
  next.lessons.forEach(lesson=>{lesson.category=examCategory(lesson.category);});
  saving=true;
  try{
    await catalogStorage.save(next,data);
    data=next;draw();syncReleaseGuide();message('保存しました。');
  }finally{saving=false;}
}
function draw(){
  for(const k of ['year','category']){
    const value=by(k).value;
    const values=k==='category'?examCategories:[...new Set(data.lessons.map(l=>l.year))].sort((a,b)=>b-a);
    by(k).replaceChildren(new Option('すべて',''),...values.map(x=>new Option(x,x)));
    by(k).value=Array.from(by(k).options).some(o=>o.value===value)?value:'';
  }
  const managed=by('manage-lesson');
  const last=managed.value;
  managed.replaceChildren(...data.lessons.map(l=>new Option(l.title+'（'+(l.published?'公開指定':'非公開')+'）',l.id)));
  if(data.lessons.some(l=>l.id===last))managed.value=last;
  releaseSummary();by('edit-managed').disabled=!managed.value;
  drawSlideLessons();
  const query=by('search').value.toLowerCase();
  by('list').replaceChildren(...data.lessons.filter(l=>l.title.toLowerCase().includes(query)&&['year','category'].every(k=>!by(k).value||by(k).value===String(l[k]))).map(l=>{
    const button=document.createElement('button');
    button.textContent=l.title+(!examCategories.includes(l.category)?'（カテゴリ要変更）':l.published?'（公開指定）':'（非公開）');
    button.onclick=()=>{if(mayReplace())selectLesson(l);};return button;
  }));
  if(!by('list').childElementCount)by('list').textContent='該当する教材はありません。';
}
function editScreen(title){navigate('edit');by('preview-area').replaceChildren();by('editor-heading').textContent=title;}
function selectLesson(l){staged=false;mode='lesson';selected=l.id;by('manage-lesson').value=l.id;editScreen('既存教材を編集');write(l);}
by('edit-managed').onclick=()=>{const l=data.lessons.find(x=>x.id===by('manage-lesson').value);if(l&&mayReplace())selectLesson(l);};
async function attempt(fn){try{await fn();}catch(e){message('入力を確認してください。\n'+e.message);}}

const slideChecks=[['approved','slide-approved'],['rightsApproved','slide-rights'],['published','slide-published']];
const slideForm=by('slide-form');
const slideLessonPicker=by('slide-lesson');
const slideIdField=by('slide-id');
const slideTitleField=by('slide-title');
const slideFile=by('slide-file');
const slideStatus=by('slide-status');
const slideIdPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
let slideLessonId='',editingSlide,slideHtml='',slideFileName='',slideReadVersion=0,slideReading=false;

function slideApprovals(item){return item?.approved===true&&item.rightsApproved===true&&item.published===true;}
function publishableLesson(lesson){return slideApprovals(lesson)&&examCategories.includes(examCategory(lesson.category));}
function slideLesson(){return data.lessons.find(lesson=>lesson.id===slideLessonId);}
function releasedSlide(lessonId,slideId){return released.lessons.find(lesson=>lesson.id===lessonId)?.slides?.some(slide=>slide.id===slideId);}
function slideHasChanges(){
  if(slideForm.hidden)return false;
  return slideReading||slideIdField.value!==(editingSlide?.id||'')||slideTitleField.value!==(editingSlide?.title||'')||
    slideHtml!==(editingSlide?.html||'')||slideChecks.some(([key,id])=>by(id).checked!==(editingSlide?.[key]===true));
}
function mayReplaceSlide(){return !saving&&(!slideHasChanges()||confirm('保存前のスライド編集を閉じますか？'));}
function closeSlidePreview(){by('slide-preview-content').replaceChildren();by('slide-preview').hidden=true;}
function syncSlideFile(){
  by('slide-file-state').textContent=slideReading?'HTMLを確認しています。':slideFileName?'読み込み済み '+slideFileName:
    slideHtml?'保存済みのHTMLを使用します。差し替える場合は新しいファイルを選んでください。':'登録するHTMLファイルを選んでください。';
  by('slide-preview-open').disabled=by('slide-start').disabled=by('slide-save').disabled=slideReading||!slideHtml;
}
function closeSlideForm(){
  slideReadVersion++;
  slideReading=false;
  editingSlide=undefined;
  slideHtml=slideFileName=slideFile.value='';
  slideForm.hidden=true;
  closeSlidePreview();
}
function editSlide(slide){
  closeSlideForm();
  editingSlide=slide;
  slideHtml=slide?.html||'';
  slideIdField.value=slide?.id||'';
  slideIdField.readOnly=Boolean(slide);
  slideTitleField.value=slide?.title||'';
  for(const [key,id] of slideChecks)by(id).checked=slide?.[key]===true;
  by('slide-form-title').textContent=slide?'解説スライドを編集する':'解説スライドを登録する';
  by('slide-delete').hidden=!slide;
  by('slide-continuity').hidden=!releasedSlide(slideLessonId,slide?.id);
  slideStatus.textContent='';
  slideForm.hidden=false;
  syncSlideFile();
  (slide?slideTitleField:slideIdField).focus();
}
function drawSlideList(){
  const lesson=slideLesson();
  const slides=lesson?.slides||[];
  const ready=publishableLesson(lesson);
  by('slide-new').disabled=!lesson;
  let status='登録済み教材がありません。先に生徒用教材を登録して保存してください。';
  if(lesson){
    status=slides.length?'登録済み '+slides.length+' 件。':'この教材のスライドは未登録です。';
    if(slides.length&&!ready)status+=' 教材の公開条件がそろうとスライドも書き出せます。';
  }
  by('slide-lesson-status').textContent=status;
  by('slide-list').replaceChildren(...slides.map(slide=>{
    const row=document.createElement('li');
    const information=document.createElement('div');
    const title=document.createElement('strong');
    title.textContent=slide.title;
    const state=document.createElement('small');
    state.textContent=slide.id+' ｜ '+(!slideApprovals(slide)?'公開条件を確認してください':ready?'書き出し対象':'スライドの公開条件を確認済み');
    information.append(title,state);
    const edit=document.createElement('button');
    edit.type='button';
    edit.dataset.tone='edit';
    edit.textContent='確認・編集';
    edit.setAttribute('aria-label',slide.title+'を確認・編集');
    edit.onclick=()=>{if(mayReplaceSlide())editSlide(slide);};
    const start=document.createElement('button');
    start.type='button';
    start.dataset.tone='primary';
    start.textContent='授業を開始する';
    start.setAttribute('aria-label',slide.title+'で授業を開始する');
    start.onclick=()=>slideAction(()=>presentSlide(slide));
    row.append(information,edit,start);
    return row;
  }));
}
function drawSlideLessons(){
  slideLessonPicker.replaceChildren(...data.lessons.map(lesson=>new Option(lesson.title,lesson.id)));
  if(!slideLesson()){
    slideLessonId=data.lessons[0]?.id||'';
    closeSlideForm();
  }
  slideLessonPicker.value=slideLessonId;
  slideLessonPicker.disabled=!slideLessonId;
  drawSlideList();
}
function openSlides(lessonId){
  if(unsaved()){message('先に編集中の教材を保存してから、解説スライドを登録してください。');return;}
  if(lessonId&&lessonId!==slideLessonId){
    if(!mayReplaceSlide())return;
    closeSlideForm();
    slideLessonId=lessonId;
  }
  navigate('slides');
  drawSlideLessons();
}
async function slideAction(fn){
  try{await fn();}catch(error){
    slideStatus.textContent=error.name==='QuotaExceededError'?'ブラウザーの保存容量が不足しています。HTMLを軽くしてから保存してください。':error.message;
  }
}
async function saveSlides(slides){
  const lesson=slideLesson();
  if(!lesson)throw Error('登録先の教材を選んでください。');
  const next={...lesson};
  if(slides.length)next.slides=slides;else delete next.slides;
  await persist({...data,lessons:data.lessons.map(item=>item.id===lesson.id?next:item)});
  if(mode==='lesson'&&selected===lesson.id&&!unsaved())write(next);
}
function retainSlides(next,previous){
  return !Object.hasOwn(next,'slides')&&previous?.slides?{...next,slides:structuredClone(previous.slides)}:next;
}

by('slides-from-lesson').onclick=()=>openSlides(selected);
by('slides-from-publish').onclick=()=>openSlides(by('manage-lesson').value);
by('slides-to-publish').onclick=()=>{
  if(slideLesson())by('manage-lesson').value=slideLessonId;
  go('publish');
};
slideLessonPicker.onchange=()=>{
  if(!mayReplaceSlide()){slideLessonPicker.value=slideLessonId;return;}
  slideLessonId=slideLessonPicker.value;
  closeSlideForm();
  slideStatus.textContent='';
  drawSlideList();
};
by('slide-new').onclick=()=>{if(mayReplaceSlide())editSlide();};
by('slide-cancel').onclick=()=>{if(mayReplaceSlide()){closeSlideForm();slideStatus.textContent='';by('slide-new').focus();}};
by('slide-preview-close').onclick=()=>{closeSlidePreview();by('slide-preview-open').focus();};
const currentSlide=()=>({title:slideTitleField.value.trim()||'解説スライド',html:slideHtml});
function presentSlide(slide){
  const frame=lessonSlideFrameHtml(slide);
  if(!frame)throw Error('検証済みのHTMLを選んでください。');
  closeSlidePreview();
  by('slide-presentation-title').textContent=slide.title;
  by('slide-presentation-content').innerHTML=frame;
  by('slide-presentation').showModal();
}
by('slide-start').onclick=()=>slideAction(()=>presentSlide(currentSlide()));
by('slide-presentation-close').onclick=()=>by('slide-presentation').close();
by('slide-presentation').onclose=()=>by('slide-presentation-content').replaceChildren();
by('slide-preview-open').onclick=()=>slideAction(()=>{
  const frame=lessonSlideFrameHtml(currentSlide());
  if(!frame)throw Error('検証済みのHTMLを選んでください。');
  by('slide-preview-content').innerHTML=frame;
  by('slide-preview').hidden=false;
  by('slide-preview-close').focus();
});
slideFile.onchange=async()=>{
  const file=slideFile.files[0];
  slideFile.value='';
  if(!file)return;
  const request=++slideReadVersion;
  slideReading=true;
  slideStatus.textContent='';
  syncSlideFile();
  try{
    if(!/\.html$/i.test(file.name))throw Error('完成した .html ファイルを選んでください。');
    if(file.size>slideHtmlMaxBytes)throw Error('HTMLが大きすぎます。16 MiB以内のファイルを選んでください。');
    const html=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    if(request!==slideReadVersion)return;
    const error=slideHtmlError(html);
    if(error)throw Error(error);
    const replacing=Boolean(slideHtml&&html!==slideHtml);
    if(html!==slideHtml)for(const [,id] of slideChecks)by(id).checked=false;
    slideHtml=html;
    slideFileName=file.name;
    closeSlidePreview();
    slideStatus.textContent=replacing?'HTMLを差し替えました。プレビューと公開条件を確認してください。':'HTMLを読み込みました。プレビューで確認できます。';
  }catch(error){
    if(request===slideReadVersion)slideStatus.textContent='HTMLを読み込めません。 '+error.message;
  }finally{
    if(request===slideReadVersion){slideReading=false;syncSlideFile();}
  }
};
slideForm.onsubmit=event=>{
  event.preventDefault();
  return slideAction(async ()=>{
    if(slideReading)throw Error('HTMLの確認が終わってから保存してください。');
    const id=slideIdField.value.trim(),title=slideTitleField.value.trim();
    if(!slideIdPattern.test(id)||!title)throw Error('スライドIDと表示名を確認してください。');
    const error=slideHtmlError(slideHtml);
    if(error)throw Error(error);
    const slides=slideLesson()?.slides||[];
    if(!editingSlide&&slides.some(slide=>slide.id===id))throw Error('この教材では同じスライドIDを使用済みです。');
    if(editingSlide&&editingSlide.id!==id)throw Error('保存済みのスライドIDは変更できません。');
    const next={id,title,html:slideHtml,...Object.fromEntries(slideChecks.map(([key,control])=>[key,by(control).checked]))};
    slideForm.inert=true;
    try{
      await saveSlides(editingSlide?slides.map(slide=>slide.id===id?next:slide):[...slides,next]);
    }finally{slideForm.inert=false;}
    closeSlideForm();
    slideStatus.textContent='解説スライドを保存しました。';
    by('slide-new').focus();
  });
};
by('slide-delete').onclick=()=>slideAction(async ()=>{
  if(!editingSlide)return;
  const warning=releasedSlide(slideLessonId,editingSlide.id)?'\n現在の公開版から外す変更は教材更新・公開の検証で停止します。':'';
  if(!confirm('このブラウザーの登録から「'+editingSlide.title+'」を削除しますか？'+warning))return;
  await saveSlides(slideLesson().slides.filter(slide=>slide.id!==editingSlide.id));
  closeSlideForm();
  slideStatus.textContent='解説スライドの登録を削除しました。';
  by('slide-new').focus();
});

function draft(){
  const x=JSON.parse(by('edit').value);
  if(mode==='settings')return {...data,settings:x};
  if(mode==='backup'){
    const errors=validate(x,{allowLegacyCategories:true});
    if(errors.length)throw Error(errors.join('\n'));
    const imported=new Set(x.lessons.map(lesson=>lesson.id));
    const restored=x.lessons.map(lesson=>retainSlides(lesson,data.lessons.find(item=>item.id===lesson.id)));
    return {...x,importBase:x.importBase===data.importBase?data.importBase:null,lessons:[...data.lessons.filter(lesson=>!imported.has(lesson.id)),...restored]};
  }
  if(!examCategories.includes(examCategory(x?.category)))throw Error('カテゴリは模試・模擬試験・定期考査から選択してください。');
  if(selected&&selected!==x?.id)throw Error('教材IDは変更できません。複製で新しい教材を作ってください。');
  if(!selected&&data.lessons.some(l=>l.id===x?.id))throw Error('既存の教材IDです。');
  return {...data,lessons:selected?data.lessons.map(l=>l.id===selected?retainSlides(x,l):l):[...data.lessons,x]};
}
function download(name,object,type='application/json'){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([typeof object==='string'?object:JSON.stringify(object,null,2)+'\n'],{type}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
by('file').onchange=async e=>{
  try{
    const file=e.target.files[0];if(!file)return;
    const x=JSON.parse(await file.text());
    if(x?.kind==='classroom-lesson')throw Error('授業用教材JSONです。教員用TOPの「授業モードを開く」からSTEP 1で読み込んでください。');
    if(x?.importBase&&Array.isArray(x.lessons)&&!x.lessons.some(lesson=>lesson?.approved!==undefined)){
      throw Error('公開用catalog.jsonです。「生徒用教材を公開・管理する」のSTEP 8で使います。');
    }
    const backup=x?.version!==undefined;
    const errors=validate(backup?x:{...data,lessons:[x]},{allowLegacyCategories:true});
    if(errors.length)throw Error(errors.join('\n'));
    if(backup&&x.lessons.length&&x.lessons.every(l=>!('published' in l||'approved' in l||'rightsApproved' in l))){
      throw Error('公開用catalog.jsonです。「生徒用教材を公開・管理する」のSTEP 8で使います。');
    }
    if(!mayReplace())return;
    const updating=!backup&&data.lessons.some(l=>l.id===x.id);
    const title=backup?'バックアップの復元確認':updating?'同じIDの教材を更新':'新しい教材を追加';
    mode=backup?'backup':'lesson';selected=updating?x.id:null;
    editScreen(title);write(updating?retainSlides(x,data.lessons.find(lesson=>lesson.id===x.id)):x);staged=true;
    message(backup?'同じIDの教材と設定を復元します。ほかの教材は保持します。':title+'：'+x.title+'（'+x.id+'）。内容を確認し、「検証して保存」を押してください。');
  }catch(e){message('JSONを読み込めません。 '+e.message);}
  finally{by('file').value='';}
};
by('save').onclick=()=>attempt(async ()=>{
  const next=draft();
  const errors=validate(next,{allowLegacyCategories:true});
  if(errors.length)throw Error(errors.join('\n'));
  const loss=catalogLoss(catalogInventory(data),catalogInventory(next));
  if(loss.length&&!confirm('このブラウザーの伴走が減ります。保存しますか？\n'+loss.join('\n')))return;
  if(mode==='backup'&&!confirm('同じIDの教材と設定を復元しますか？'))return;
  const savedValue=editor.value;
  const value=JSON.parse(savedValue);
  if(mode==='lesson'&&!confirm((selected?'既存教材を上書き更新':'新規教材を追加')+'しますか？\n'+value.title+'（'+value.id+'）\n変更前の状態をブラウザーにバックアップします。'))return;
  await persist(next);baseline=savedValue;staged=false;
  if(mode==='lesson'){lessonCounts(value);selected=value.id;by('manage-lesson').value=selected;by('editor-heading').textContent='保存済み教材を編集';by('slides-from-lesson').hidden=false;}
});
by('new').onclick=()=>{
  if(!mayReplace())return;editScreen('新規教材を手入力');staged=true;
  selected=null;mode='lesson';
  write({id:'',title:'',summary:'',year:new Date().getFullYear(),date:'',category:'模試',order:1,approved:false,rightsApproved:false,published:false,groups:[]});
  by('lesson-fields').querySelector('input').focus();
  message('教材情報を入力し、必要に応じて大問と小問を追加してください。');
};
by('settings').onclick=()=>{if(!mayReplace())return;editScreen('サイト設定');staged=false;mode='settings';selected=null;write(data.settings);};
by('copy').onclick=()=>attempt(()=>{
  if(mode!=='lesson')throw Error('複製する教材を選んでください。');
  if(!confirm('編集中の教材を複製しますか？'))return;
  const l=JSON.parse(by('edit').value);
  let index=1;while(data.lessons.some(x=>x.id===l.id+'-copy-'+index))index++;
  l.id+='-copy-'+index;l.title+='（複製）';l.published=false;l.approved=false;l.rightsApproved=false;
  selected=null;staged=true;editScreen('複製した教材を追加');write(l);message('複製内容を確認して保存してください。');
});
by('delete').onclick=()=>attempt(async ()=>{
  if(!selected)throw Error('保存済みの教材を選択してください。');
  if(confirm('選択した教材をこのブラウザーの一覧から削除しますか？')){
    await persist({...data,lessons:data.lessons.filter(l=>l.id!==selected)});
    selected=null;editor.value='';baseline='';staged=false;renderFields(false);navigate('library');
  }
});
by('backup').onclick=()=>download('teacher-backup.json',data);
by('merge-exercises').onclick=()=>attempt(async ()=>{
  const id=by('manage-lesson').value;
  const {result,added}=syncExercises(data.lessons.find(l=>l.id===id),released.lessons.find(l=>l.id===id));
  if(!added){message('追加できる未登録の類題はありません。');return;}
  if(!mayReplace()||!confirm(added+'問の類題を追加しますか？ 変更前の状態をバックアップします。'))return;
  await persist({...data,lessons:data.lessons.map(l=>l.id===id?result:l)});
  selected=null;baseline='';editor.value='';staged=false;message(added+'問の類題を追加しました。');
});
by('restore-release').onclick=()=>attempt(async ()=>{
  const published=released.lessons.find(lesson=>lesson.id===by('manage-lesson').value);
  if(!published)throw Error('公開版にある教材を一覧で選んでください。');
  if(!mayReplace()||!confirm('選択した教材の作業データを公開版で置き換えますか？ 現在の状態は変更直前のバックアップに残ります。'))return;
  const restored=retainSlides(toEditable(published),data.lessons.find(lesson=>lesson.id===published.id));
  await persist({...data,lessons:data.lessons.map(lesson=>lesson.id===published.id?restored:lesson)});
  selectLesson(restored);
  message('公開版から選択した教材を復元しました。');
});
by('previous-backup').onclick=()=>attempt(()=>{
  const previous=catalogStorage.previous();
  if(!previous)throw Error('変更直前のバックアップはまだありません。');
  download('teacher-backup-before-change.json',previous);
});
function exportCatalog(cloud){
  if(saving)throw Error('教材の保存が終わってから書き出してください。');
  if(unsaved())throw Error('先に「検証して保存」を押してください。');
  const candidate=publicCatalog(data);
  const loss=[...catalogLoss(catalogInventory(released),catalogInventory(candidate)),...missingExercises(released,candidate),...missingSlides(released,candidate)];
  if(cloud){
    if(!releaseBase)throw Error('HTTPSの生徒用サイトで公開用カタログを書き出してください。');
    if(data.importBase!==releaseBase&&!matchesRelease(candidate)){
      throw Error('作業データの更新元を確認できません。最新の公開版を開き直し、STEP8の「古い作業データから作り直す」を確認してください。');
    }
    if(loss.length)throw Error('現在の公開版から教材・伴走・類題・解説スライドが減ります。公開設定を確認してください。\n'+loss.join('\n'));
    downloadCatalog({...candidate,importBase:releaseBase});
    return;
  }
  if(loss.length&&!confirm('現在の公開版から教材・伴走・類題・解説スライドが減ります。意図した変更として確認用JSONを書き出しますか？\n'+loss.join('\n')))return;
  downloadCatalog(candidate);
}
function downloadCatalog(catalog){
  const json=JSON.stringify(catalog,null,2)+'\n';
  checkCatalogFileSize(new Blob([json]).size);
  download('catalog.json',json);
}
by('export').onclick=()=>attempt(()=>exportCatalog(true));
by('export-legacy').onclick=()=>attempt(()=>exportCatalog(false));
by('reset-from-release').onclick=()=>attempt(async ()=>{
  if(!releaseBase)throw Error('HTTPSの生徒用サイトを開いてください。');
  if(!mayReplace()||!confirm('このブラウザーの作業データを公開版で入れ替えますか？ 現在の状態は変更直前のバックアップに残ります。'))return;
  const next=editableRelease();
  if(data.settings.releaseTarget)next.settings={...next.settings,releaseTarget:data.settings.releaseTarget};
  await persist(next);
  selected=null;mode='lesson';staged=false;baseline='';editor.value='';
  navigate('publish');
  message('公開版を読み込みました。必要な追加・編集を行ってください。');
});
by('preview').onclick=()=>attempt(()=>{
  if(mode!=='lesson')throw Error('教材を選んでください。');
  const next=draft(), errors=validate(next,{allowLegacyCategories:true});if(errors.length)throw Error(errors.join('\n'));
  const l=next.lessons.find(item=>item.id===JSON.parse(editor.value).id);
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
function canonicalRepository(value){
  const match=/^https:\/\/github\.com\/([a-z0-9-]+)\/([a-z0-9_.-]+)\/?$/i.exec(value);
  if(!match)return '';
  const repo=match[2].replace(/\.git$/i,'');
  if(!repo||repo==='.'||repo==='..')return '';
  return 'https://github.com/'+match[1]+'/'+repo;
}
const defaultRelease={url:'https://github.com/toyoda-yk/T-DX-learning-lab',branch:'main',folder:'/'};
function syncReleaseGuide(){
  const saved=data.settings.releaseTarget;
  const urlIsDefault=!saved?.url||canonicalRepository(saved.url)===defaultRelease.url;
  const target={url:saved?.url||defaultRelease.url,branch:saved?.branch||(urlIsDefault?'main':''),folder:saved?.folder||(urlIsDefault?'/':'')};
  const url=canonicalRepository(target.url||'');
  by('repo-url').value=url;by('repo-branch').value=target.branch||'';by('repo-folder').value=target.folder||'';
  const link=by('open-repository');
  link.hidden=!url;
  if(url)link.href=url;else link.removeAttribute('href');
  const folder=by('repo-folder').value;
  const prefix=folder==='/'?'':folder;
  const ready=Boolean(url&&target.branch&&folder);
  const parts=folder.split('/').filter(Boolean).map(encodeURIComponent);
  const base=url+'/upload/'+encodeURIComponent(target.branch)+ (parts.length?'/'+parts.join('/'):'');
  for(const [id,sub] of [['data-destination','/data'],['system-destination','']]){
    const a=by(id);
    if(ready)a.href=base+sub;else a.removeAttribute('href');
    a.textContent=ready?(sub?'dataのアップロード画面を開く ↗':'公開元のアップロード画面を開く ↗'):'公開先を設定する';
    a.onclick=ready?null:e=>{e.preventDefault();by('configure-repository').click();};
    if(!ready){a.href='#repo-settings';a.target='_self';}else a.target='_blank';
  }
  const repo=url.split('/').pop();
  const locationLabel=repo+prefix;
  for(const label of document.querySelectorAll('[data-repo-tree]'))label.textContent=ready?locationLabel+'/':'公開元/';
  by('data-path').textContent=ready?locationLabel+'内のdataフォルダ':'公開先を設定してください';
  by('system-path').textContent=ready?(prefix?locationLabel+'の直下':repo+'の一番上の階層'):'公開先を設定してください';
  const visit=by('visit-student');
  visit.hidden=url!==defaultRelease.url;
  if(!visit.hidden)visit.href='https://toyoda-yk.github.io/T-DX-learning-lab/';
  by('release-path').textContent=(url?'登録先：'+url+'。':'公開先URLは未登録です。「公開先を設定・変更」から登録してください。')+
    (target.branch?' ブランチ：'+target.branch+'。':' ブランチはPagesの設定で確認してください。')+
    (folder?' 教材の保存先は '+prefix+'/data/ です。カタログと一覧用JSONを同じ場所に置きます。一式の保存先は '+(prefix||'/')+' です。':
    ' 教材の保存先は公開元の data フォルダです。一式は公開元の直下に配置します。');
}
by('step8-export').onclick=()=>{
  if(unsaved()){message('先に「保存前の編集に戻る」から教材を保存してください。');by('message').scrollIntoView();return;}
  by('export').click();
};
by('configure-repository').onclick=()=>{
  by('repo-settings').open=true;by('repo-url').focus();
};
by('repo-form').onsubmit=async e=>{
  e.preventDefault();
  const input=by('repo-url').value.trim(),url=canonicalRepository(input),branch=by('repo-branch').value.trim();
  const folder=by('repo-folder').value.trim().replace(/\/+$/,'');
  const root=by('repo-folder').value.trim()==='/';
  const status=by('repo-status');
  if(input&&!url){status.textContent='https://github.com/所有者/リポジトリ の形式で入力してください。';by('repo-url').focus();return;}
  if(folder&&(folder.split('/').filter(Boolean).some(part=>part==='.'||part==='..')||/[\\?#]/.test(folder))){
    status.textContent='公開元フォルダはリポジトリ内のパスを入力してください。';by('repo-folder').focus();return;
  }
  if(mode==='settings'&&unsaved()){status.textContent='先に編集中のサイト設定を保存してください。';return;}
  const settings={...data.settings};
  const directory=root?'/':folder?'/'+folder.split('/').filter(Boolean).join('/'):'';
  if(url||branch||directory)settings.releaseTarget={url,branch,folder:directory};else delete settings.releaseTarget;
  try{
    await persist({...data,settings});if(mode==='settings')write(settings);
    status.textContent='公開先を保存しました。';
  }catch(err){status.textContent='保存できませんでした。'+err.message;}
};
by('reset-release-checks').onclick=()=>{
  for(const item of by('release-checks').querySelectorAll('input'))item.checked=false;
};
syncReleaseGuide();draw();navigate('home');
