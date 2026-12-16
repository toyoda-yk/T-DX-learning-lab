import {mountPlannerEditor} from './planner.js?v=20261216145541516';
import {validate,publicCatalog,syncExercises,missingExercises,missingSlides,checkCatalogFileSize} from '../catalog.js?v=20261216145541516';
import {examCategory,examCategories} from '../core.js?v=20261216145541516';
import {catalogInventory,catalogLoss} from '../catalog-inventory.js?v=20261216145541516';
import {lessonSlideFrameHtml,slideHtmlError,slideHtmlMaxBytes} from '../lesson-slides.js?v=20261216145541516';
import {slideIdPattern,slideApproved,editableLesson,normalizeSlideId,slideIdFromFileName,slideTitleFromHtml,fileStem,teacherOnlyWords,lessonSlideChoices,rebaseOnRelease} from './slide-workspace.js?v=20261216145541516';
import {openTeacherCatalogStorage} from './catalog-storage.js?v=20261216145541516';
import {mountGuide} from './guide.js?v=20261216145541516';
const local=location.protocol==='file:' || ['localhost','127.0.0.1'].includes(location.hostname);
const keySuffix=local?'':':'+new URL('../',location.href).pathname;
const key='learning-lab-teacher-v1'+keySuffix;
// 教材制作・運用ガイドのチェック状況は教材の作業データと別のキーに保存する。
const guideKey='learning-lab-teacher-guide-v1'+keySuffix;
const by=id=>document.getElementById(id);
const releasedAt=new Date();
const released=await fetch('../data/catalog.json',{cache:'no-store'}).then(r=>r.json());
const releaseBase=globalThis.crypto?.subtle
  ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(released)))),byte=>byte.toString(16).padStart(2,'0')).join('')
  : null;
const editableRelease=()=>({...released,lessons:released.lessons.map(editableLesson),importBase:releaseBase});
function matchesRelease(candidate){
  return JSON.stringify(candidate)===JSON.stringify(publicCatalog(editableRelease()));
}
const catalogStorage=await openTeacherCatalogStorage(key,{localStorage,indexedDB:globalThis.indexedDB});
let data=catalogStorage.current||editableRelease();
data.lessons.forEach(lesson=>{lesson.category=examCategory(lesson.category);});
try{
  if(matchesRelease(publicCatalog(data)))data.importBase=releaseBase;
}catch{
  // Keep older drafts usable even when they need validation before export.
}
// GitHubで教材が追加・更新された後も、この端末の古い作業データで公開版を上書きしないよう、
// 失う項目がない場合は最新の公開版を基準にした作業データへ切り替える（保存は次の変更時）。
if(releaseBase&&data.importBase!==releaseBase){
  try{
    const plan=rebaseOnRelease(data,released,releaseBase);
    if(!plan.replaced.length&&!validate(plan.next,{allowLegacyCategories:true}).length)data=plan.next;
  }catch{
    // The notice on the management screens offers the explicit update.
  }
}
let saving=false;
const message=t=>{by('message').textContent=t;};

// ガイドのSTEPから別の画面を開いたときは、そのSTEPへ戻るボタンを表示する。
let screenNow='home';
let guideReturn='';
function navigate(next){
  document.querySelectorAll('[data-screen]').forEach(el=>{el.hidden=!el.dataset.screen.split(' ').includes(next);});
  by('admin-home').hidden=next==='home';
  screenNow=next;
  if(next==='home'||next==='guide')guideReturn='';
  by('guide-back').hidden=!guideReturn;
  if(next==='planner')mountPlannerEditor(by('planner-editor'));
  if(next==='publish')drawReleaseOverview();
  if(next==='lesson')drawLessonLauncher();
  message('');
  window.scrollTo(0,0);
}
function go(next){
  if(saving)return;
  if(!by('slides-panel').hidden&&next!=='slides'){
    if(!mayReplaceSlide())return;
    closeSlideForm();
  }
  if(next==='slides'){openSlides();return;}
  navigate(next);
}
document.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>{
  go(button.dataset.go);
  const back=button.dataset.guideReturn;
  if(back&&screenNow===button.dataset.go&&screenNow!=='guide'){
    guideReturn=back;
    by('guide-back').hidden=false;
  }
});
by('admin-home').onclick=()=>go('home');
by('guide-back').onclick=()=>{
  const target=guideReturn;
  go('guide');
  if(screenNow==='guide')by(target)?.scrollIntoView?.();
};

function publishableLesson(lesson){return slideApproved(lesson)&&examCategories.includes(examCategory(lesson.category));}
function releaseIsCurrent(){
  if(!releaseBase||data.importBase===releaseBase)return true;
  try{return matchesRelease(publicCatalog(data));}catch{return false;}
}
function syncReleaseNotice(){
  const current=releaseIsCurrent();
  for(const box of document.querySelectorAll('.release-sync')){
    box.hidden=current;
    box.querySelector('[data-release-sync]').textContent='このブラウザーの作業データは、最新の公開版より前の内容を基準にしています。GitHubで追加・更新された教材やスライドを失わないよう、書き出しの前に最新の公開版を取り込んでください。この端末だけに保存したスライドは引き継がれます。';
  }
}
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
  const managed=by('manage-lesson');
  const last=managed.value;
  managed.replaceChildren(...data.lessons.map(l=>new Option(l.title+'（'+(publishableLesson(l)?'公開対象':'書き出し対象外')+'）',l.id)));
  if(data.lessons.some(l=>l.id===last))managed.value=last;
  syncManagedButtons();
  drawSlideLessons();
  drawReleaseOverview();
  syncReleaseNotice();
  if(!by('lesson-picker').closest('[data-screen]').hidden)drawLessonLauncher();
}
function syncManagedButtons(){
  const id=by('manage-lesson').value;
  const inRelease=released.lessons.some(lesson=>lesson.id===id);
  by('merge-exercises').disabled=!inRelease;
  by('restore-release').disabled=!inRelease;
}
by('manage-lesson').onchange=syncManagedButtons;
async function attempt(fn){try{await fn();}catch(e){message('入力を確認してください。\n'+e.message);by('message').scrollIntoView?.();}}

function rebaseSummary(plan){
  const list=(label,items)=>items.length?'\n\n'+label+'\n'+items.map(item=>'・'+item).join('\n'):'';
  return list('公開版から追加される教材',plan.added)+list('この端末から引き継ぐもの',plan.carried)+
    list('公開版の内容を優先するもの（変更前の状態は「変更直前のバックアップ」に残ります）',plan.replaced);
}
async function rebaseToRelease(){
  if(!releaseBase)throw Error('HTTPSの生徒用サイトで教員用画面を開いてください。');
  const plan=rebaseOnRelease(data,released,releaseBase);
  if(!confirm('最新の公開版を取り込みますか？'+rebaseSummary(plan)))return;
  await persist(plan.next);
  message('最新の公開版を取り込みました。'+(plan.carried.length?' この端末だけのスライドなどを引き継いでいます。':''));
}
for(const button of document.querySelectorAll('[data-release-rebase]'))button.onclick=()=>attempt(rebaseToRelease);

// 授業スライドを開く：原則として最新の公開版から表示し、この端末だけのスライドは別枠にする。
let lessonCatalog=released, lessonCatalogAt=releasedAt, lessonExamId='', lessonReturnFocus=null;
function lessonButton(slide,detail,tone){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.tone=tone;
  const text=document.createElement('span');
  const title=document.createElement('strong');
  title.textContent=slide.title;
  const note=document.createElement('small');
  note.textContent=detail;
  text.append(title,note);
  button.append(text);
  button.setAttribute('aria-label',slide.title+'（'+detail+'）で授業を開始する');
  button.onclick=()=>{lessonReturnFocus=button;slideAction(()=>presentSlide(slide),message);};
  const item=document.createElement('li');
  item.append(button);
  return item;
}
function drawLessonLauncher(){
  const time=new Intl.DateTimeFormat('ja-JP',{dateStyle:'medium',timeStyle:'short'}).format(lessonCatalogAt);
  by('lesson-source').textContent='生徒用サイトの最新の公開版（'+time+' に読み込み）を表示しています。';
  const rows=lessonSlideChoices(lessonCatalog,data).map(row=>({...row,local:row.local.filter(item=>!slideHtmlError(item.slide.html))}))
    .filter(row=>row.published.length||row.local.length);
  by('lesson-empty').hidden=rows.length>0;
  by('lesson-picker').hidden=!rows.length;
  if(!rows.some(row=>row.lesson.id===lessonExamId))lessonExamId=rows[0]?.lesson.id||'';
  by('lesson-exams').replaceChildren(...rows.map(row=>{
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-pressed',String(row.lesson.id===lessonExamId));
    const title=document.createElement('strong');
    title.textContent=row.lesson.title;
    const count=document.createElement('small');
    count.textContent='公開済み '+row.published.length+' 件'+(row.local.length?' ／ この端末だけ '+row.local.length+' 件':'');
    button.append(title,count);
    button.onclick=()=>{lessonExamId=row.lesson.id;drawLessonLauncher();by('lesson-published').querySelector('button')?.focus();};
    return button;
  }));
  const row=rows.find(item=>item.lesson.id===lessonExamId);
  by('lesson-selected').textContent=row?row.lesson.title+' の授業スライド':'';
  by('lesson-published').replaceChildren(...(row?.published||[]).map(slide=>lessonButton(slide,'公開済み','primary')));
  by('lesson-published').hidden=!row?.published.length;
  by('lesson-local').hidden=!row?.local.length;
  by('lesson-local-list').replaceChildren(...(row?.local||[]).map(({slide,kind})=>
    lessonButton(slide,kind==='local'?'この端末だけ（未公開）':'この端末に保存された別の版（未公開）','select')));
}
by('lesson-refresh').onclick=async()=>{
  const button=by('lesson-refresh');
  button.disabled=true;
  try{
    const next=await fetch('../data/catalog.json',{cache:'no-store'}).then(r=>{
      if(!r.ok)throw Error('status');
      return r.json();
    });
    if(!Array.isArray(next?.lessons))throw Error('format');
    lessonCatalog=next;lessonCatalogAt=new Date();
    drawLessonLauncher();
    message('最新の公開版を読み込みました。');
  }catch{
    message('最新の公開版を読み込めませんでした。通信状態を確認して、もう一度お試しください。');
  }finally{button.disabled=false;}
};

const slideChecks=[['approved','slide-approved'],['rightsApproved','slide-rights'],['published','slide-published']];
const slideForm=by('slide-form');
const slideLessonPicker=by('slide-lesson');
const slideIdField=by('slide-id');
const slideTitleField=by('slide-title');
const slideFile=by('slide-file');
const slideStatus=by('slide-status');
const slideIdNote='ファイル名から作成します。半角の小文字、数字、ハイフンに整えます。保存後は変更できません。';
let slideLessonId='',editingSlide,slideHtml='',slideFileName='',slideReadVersion=0,slideReading=false,autoFilled={id:'',title:''};

function slideLesson(){return data.lessons.find(lesson=>lesson.id===slideLessonId);}
function releasedSlide(lessonId,slideId){return released.lessons.find(lesson=>lesson.id===lessonId)?.slides?.some(slide=>slide.id===slideId);}
function slideHasChanges(){
  if(slideForm.hidden)return false;
  return slideReading||slideIdField.value!==(editingSlide?.id||'')||slideTitleField.value!==(editingSlide?.title||'')||
    slideHtml!==(editingSlide?.html||'')||slideChecks.some(([key,id])=>by(id).checked!==(editingSlide?.[key]===true));
}
function mayReplaceSlide(){return !saving&&(!slideHasChanges()||confirm('保存前のスライド編集を閉じますか？'));}
function closeSlidePreview(){by('slide-preview-content').replaceChildren();by('slide-preview').hidden=true;}
function syncTeacherWords(){
  const words=teacherOnlyWords(slideHtml);
  const note=by('slide-teacher-words');
  note.hidden=!words.length;
  note.textContent=words.length?'HTML内に「'+words.map(([word,count])=>word+'（'+count+'か所）').join('、')+'」があります。生徒に見せない情報が含まれていないか、公開前に確認してください。':'';
}
function syncSlideFile(){
  by('slide-file-state').textContent=slideReading?'HTMLを確認しています。':slideFileName?'読み込み済み '+slideFileName:
    slideHtml?'保存済みのHTMLを使用します。差し替える場合は新しいファイルを選んでください。':'登録するHTMLファイルを選んでください。';
  by('slide-preview-open').disabled=by('slide-start').disabled=by('slide-save').disabled=slideReading||!slideHtml;
  syncTeacherWords();
}
function closeSlideForm(){
  slideReadVersion++;
  slideReading=false;
  editingSlide=undefined;
  slideHtml=slideFileName=slideFile.value='';
  autoFilled={id:'',title:''};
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
  by('slide-form-title').textContent=slide?'解説スライドを確認・差し替える':'解説スライドを登録する';
  by('slide-id-note').textContent=slide?'保存済みのスライドIDです。HTMLを差し替えても同じIDと登録先の教材を使います。':slideIdNote;
  by('slide-delete').hidden=!slide;
  by('slide-continuity').hidden=!releasedSlide(slideLessonId,slide?.id);
  slideStatus.textContent='';
  slideForm.hidden=false;
  syncSlideFile();
  (slide?slideTitleField:slideFile).focus();
}
function drawSlideList(){
  const lesson=slideLesson();
  const slides=lesson?.slides||[];
  const ready=publishableLesson(lesson);
  by('slide-new').disabled=!lesson;
  let status='登録先の教材がありません。教材の公開・管理で最新の公開版を取り込んでください。';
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
    state.textContent=slide.id+' ｜ '+(!slideApproved(slide)?'公開条件を確認してください':ready?'書き出し対象':'スライドの公開条件を確認済み');
    information.append(title,state);
    const edit=document.createElement('button');
    edit.type='button';
    edit.dataset.tone='edit';
    edit.textContent='確認・差し替え';
    edit.setAttribute('aria-label',slide.title+'を確認・差し替え');
    edit.onclick=()=>{if(mayReplaceSlide())editSlide(slide);};
    const start=document.createElement('button');
    start.type='button';
    start.dataset.tone='primary';
    start.textContent='授業を開始する';
    start.setAttribute('aria-label',slide.title+'で授業を開始する');
    start.onclick=()=>{lessonReturnFocus=start;return slideAction(()=>presentSlide(slide));};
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
  if(lessonId&&lessonId!==slideLessonId){
    if(!mayReplaceSlide())return;
    closeSlideForm();
    slideLessonId=lessonId;
  }
  navigate('slides');
  drawSlideLessons();
}
async function slideAction(fn,report=text=>{slideStatus.textContent=text;}){
  try{await fn();}catch(error){
    report(error.name==='QuotaExceededError'?'ブラウザーの保存容量が不足しています。HTMLを軽くしてから保存してください。':error.message);
  }
}
async function saveSlides(slides){
  const lesson=slideLesson();
  if(!lesson)throw Error('登録先の教材を選んでください。');
  const next={...lesson};
  if(slides.length)next.slides=slides;else delete next.slides;
  await persist({...data,lessons:data.lessons.map(item=>item.id===lesson.id?next:item)});
}
function retainSlides(next,previous){
  return !Object.hasOwn(next,'slides')&&previous?.slides?{...next,slides:structuredClone(previous.slides)}:next;
}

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

// 授業表示：完成HTMLをそのまま隔離して全面に表示し、終了すると元の一覧に戻る。
const presentation=by('slide-presentation');
let presentedSlide=null;
const requestFullscreen=presentation.requestFullscreen||presentation.webkitRequestFullscreen;
const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
const exitFullscreen=()=>(document.exitFullscreen||document.webkitExitFullscreen)?.call(document);
function showSlideFrame(slide){
  const frame=lessonSlideFrameHtml(slide);
  if(!frame)throw Error('検証済みのHTMLを選んでください。');
  by('slide-presentation-content').innerHTML=frame;
}
function presentSlide(slide){
  showSlideFrame(slide);
  closeSlidePreview();
  presentedSlide=slide;
  by('slide-presentation-title').textContent=slide.title;
  by('slide-presentation-fullscreen').hidden=typeof requestFullscreen!=='function';
  presentation.showModal();
}
by('slide-start').onclick=()=>{lessonReturnFocus=by('slide-start');return slideAction(()=>presentSlide(currentSlide()));};
by('slide-presentation-restart').onclick=()=>slideAction(()=>{if(presentedSlide)showSlideFrame(presentedSlide);},message);
by('slide-presentation-fullscreen').onclick=()=>{
  if(fullscreenElement())exitFullscreen();
  else Promise.resolve(requestFullscreen?.call(presentation)).catch(()=>{});
};
by('slide-presentation-close').onclick=()=>presentation.close();
presentation.onclose=()=>{
  if(fullscreenElement())Promise.resolve(exitFullscreen()).catch(()=>{});
  by('slide-presentation-content').replaceChildren();
  presentedSlide=null;
  lessonReturnFocus?.focus?.();
  lessonReturnFocus=null;
};
by('slide-preview-open').onclick=()=>slideAction(()=>{
  const frame=lessonSlideFrameHtml(currentSlide());
  if(!frame)throw Error('検証済みのHTMLを選んでください。');
  by('slide-preview-content').innerHTML=frame;
  by('slide-preview').hidden=false;
  by('slide-preview-close').focus();
});
function usedSlideIds(){return (slideLesson()?.slides||[]).map(slide=>slide.id);}
slideIdField.onchange=()=>{
  if(editingSlide)return;
  const typed=slideIdField.value.trim();
  const id=normalizeSlideId(typed);
  if(id&&id!==typed){
    slideIdField.value=id;
    by('slide-id-note').textContent='スライドIDを「'+id+'」に整えました。';
  }else{
    by('slide-id-note').textContent=usedSlideIds().includes(id)?'この教材では使用済みのIDです。別のIDにしてください。':slideIdNote;
  }
};
slideFile.onchange=async()=>{
  const file=slideFile.files[0];
  slideFile.value='';
  if(!file)return;
  const request=++slideReadVersion;
  slideReading=true;
  slideStatus.textContent='';
  syncSlideFile();
  try{
    if(!/\.html?$/i.test(file.name))throw Error('完成した .html ファイルを選んでください。');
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
    const filled=[];
    if(!editingSlide&&(!slideIdField.value.trim()||slideIdField.value===autoFilled.id)){
      slideIdField.value=autoFilled.id=slideIdFromFileName(file.name,usedSlideIds());
      by('slide-id-note').textContent=slideIdNote;
      filled.push('スライドID');
    }
    if(!slideTitleField.value.trim()||(!editingSlide&&slideTitleField.value===autoFilled.title)){
      slideTitleField.value=autoFilled.title=slideTitleFromHtml(html)||fileStem(file.name);
      filled.push('表示名');
    }
    slideStatus.textContent=(replacing?'HTMLを差し替えました。プレビューと公開条件を確認してください。':'HTMLを読み込みました。プレビューで確認できます。')+
      (filled.length?' '+filled.join('と')+'を自動入力しました。必要に応じて修正してください。':'');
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
    const id=editingSlide?editingSlide.id:normalizeSlideId(slideIdField.value),title=slideTitleField.value.trim();
    if(!slideIdPattern.test(id)||!title)throw Error('スライドIDと表示名を確認してください。');
    slideIdField.value=id;
    const error=slideHtmlError(slideHtml);
    if(error)throw Error(error);
    const slides=slideLesson()?.slides||[];
    if(!editingSlide&&slides.some(slide=>slide.id===id))throw Error('この教材では同じスライドIDを使用済みです。別のIDにしてください。');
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

// 教材の公開・管理
function slideReleaseState(lessonId,slide,ready){
  const published=released.lessons.find(lesson=>lesson.id===lessonId)?.slides?.find(item=>item.id===slide.id);
  if(!ready||!slideApproved(slide)){
    return published?['stop','公開版から外れるため書き出しで停止します']:['','未公開（書き出しに含めません）'];
  }
  if(!published)return ['change','書き出しで追加'];
  return published.html===slide.html&&published.title===slide.title?['ready','公開中（変更なし）']:['change','書き出しで更新'];
}
function drawReleaseOverview(){
  const list=by('release-overview');
  const state=(code,text)=>{
    const mark=document.createElement('span');
    mark.className='release-state';
    if(code)mark.dataset.state=code;
    mark.textContent=text;
    return mark;
  };
  list.replaceChildren(...data.lessons.map(lesson=>{
    const ready=publishableLesson(lesson);
    const item=document.createElement('li');
    const title=document.createElement('strong');
    title.textContent=lesson.title;
    const inRelease=released.lessons.some(entry=>entry.id===lesson.id);
    item.append(state(ready?'ready':inRelease?'stop':'',ready?'公開対象':inRelease?'公開版から外れるため書き出しで停止します':'書き出し対象外'),title);
    const slides=lesson.slides||[];
    const rows=document.createElement('ul');
    rows.append(...slides.map(slide=>{
      const row=document.createElement('li');
      const [code,text]=slideReleaseState(lesson.id,slide,ready);
      row.append(state(code,text),document.createTextNode('授業スライド：'+slide.title));
      return row;
    }));
    if(!slides.length){
      const row=document.createElement('li');
      row.textContent='授業スライドの登録はありません。';
      rows.append(row);
    }
    item.append(rows);
    return item;
  }));
  if(!data.lessons.length){
    const item=document.createElement('li');
    item.textContent='教材がありません。最新の公開版を取り込んでください。';
    list.append(item);
  }
  by('release-base-status').textContent=releaseIsCurrent()
    ? '更新元：最新の公開版を基準にしています。'
    : '更新元：最新の公開版より前の作業データです。上の「最新の公開版を取り込む」を押してから書き出してください。';
}
function download(name,object,type='application/json'){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([typeof object==='string'?object:JSON.stringify(object,null,2)+'\n'],{type}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
by('restore-file').onchange=async e=>{
  const input=e.target;
  try{
    const file=input.files[0];if(!file)return;
    let x;
    try{x=JSON.parse(await file.text());}catch{throw Error('JSONとして読み込めません。');}
    if(x?.kind==='classroom-lesson')throw Error('旧授業用教材JSONは使用しません。授業スライドは完成HTMLを「完成した解説スライドを登録・管理する」で登録します。');
    if(x?.version===undefined)throw Error('生徒用教材JSONは教員用画面では登録しません。GitHubの開発用リポジトリで作成・更新します。教員用バックアップを選んでください。');
    if(x.importBase&&Array.isArray(x.lessons)&&!x.lessons.some(lesson=>lesson?.approved!==undefined)){
      throw Error('公開用catalog.jsonです。STEP2の①でGitHubの incoming/ にアップロードします。');
    }
    const errors=validate(x,{allowLegacyCategories:true});
    if(errors.length)throw Error(errors.join('\n'));
    if(x.lessons.length&&x.lessons.every(l=>!('published' in l||'approved' in l||'rightsApproved' in l))){
      throw Error('公開用catalog.jsonです。STEP2の①でGitHubの incoming/ にアップロードします。');
    }
    const imported=new Set(x.lessons.map(lesson=>lesson.id));
    const restored=x.lessons.map(lesson=>retainSlides(lesson,data.lessons.find(item=>item.id===lesson.id)));
    const next={...x,importBase:x.importBase===data.importBase?data.importBase:null,lessons:[...data.lessons.filter(lesson=>!imported.has(lesson.id)),...restored]};
    const loss=catalogLoss(catalogInventory(data),catalogInventory(next));
    if(loss.length&&!confirm('このブラウザーの伴走が減ります。復元しますか？\n'+loss.join('\n')))return;
    if(!confirm('バックアップから同じIDの教材 '+x.lessons.length+' 件と設定を復元しますか？ 現在の状態は「変更直前のバックアップ」に残ります。'))return;
    await persist(next);
    message('バックアップから復元しました。ほかの教材は保持しています。'+(releaseIsCurrent()?'':' 書き出しの前に最新の公開版を取り込んでください。'));
  }catch(error){message('バックアップを読み込めません。 '+error.message);}
  finally{input.value='';}
};
by('backup').onclick=()=>download('teacher-backup.json',data);
by('merge-exercises').onclick=()=>attempt(async ()=>{
  const id=by('manage-lesson').value;
  const {result,added}=syncExercises(data.lessons.find(l=>l.id===id),released.lessons.find(l=>l.id===id));
  if(!added){message('追加できる未登録の類題はありません。');return;}
  if(!confirm(added+'問の類題を追加しますか？ 変更前の状態をバックアップします。'))return;
  await persist({...data,lessons:data.lessons.map(l=>l.id===id?result:l)});
  message(added+'問の類題を追加しました。');
});
by('restore-release').onclick=()=>attempt(async ()=>{
  const published=released.lessons.find(lesson=>lesson.id===by('manage-lesson').value);
  if(!published)throw Error('公開版にある教材を選んでください。');
  if(!confirm('選択した教材の作業データを公開版で置き換えますか？ 登録した授業スライドは保持し、現在の状態は変更直前のバックアップに残ります。'))return;
  const restored=retainSlides(editableLesson(published),data.lessons.find(lesson=>lesson.id===published.id));
  await persist({...data,lessons:data.lessons.map(lesson=>lesson.id===published.id?restored:lesson)});
  message('公開版から選択した教材を復元しました。');
});
by('previous-backup').onclick=()=>attempt(()=>{
  const previous=catalogStorage.previous();
  if(!previous)throw Error('変更直前のバックアップはまだありません。');
  download('teacher-backup-before-change.json',previous);
});
function exportCatalog(cloud){
  if(saving)throw Error('教材の保存が終わってから書き出してください。');
  if(slideHasChanges())throw Error('保存前のスライド編集があります。先に保存するか、編集を閉じてください。');
  const candidate=publicCatalog(data);
  const loss=[...catalogLoss(catalogInventory(released),catalogInventory(candidate)),...missingExercises(released,candidate),...missingSlides(released,candidate)];
  if(cloud){
    if(!releaseBase)throw Error('HTTPSの生徒用サイトで公開用カタログを書き出してください。');
    if(data.importBase!==releaseBase&&!matchesRelease(candidate)){
      throw Error('作業データの更新元が最新の公開版と一致しません。「最新の公開版を取り込む」を押してから、もう一度書き出してください。');
    }
    if(loss.length)throw Error('現在の公開版から教材・伴走・類題・解説スライドが減ります。公開設定を確認してください。\n'+loss.join('\n'));
    downloadCatalog({...candidate,importBase:releaseBase});
    message('公開用 catalog.json を書き出しました。STEP2の①でGitHubにアップロードしてください。');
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
  if(!confirm('このブラウザーの作業データを公開版で入れ替えますか？ この端末だけのスライドも外れます。現在の状態は変更直前のバックアップに残ります。'))return;
  const next=editableRelease();
  if(data.settings.releaseTarget)next.settings={...next.settings,releaseTarget:data.settings.releaseTarget};
  await persist(next);
  navigate('publish');
  message('公開版を読み込みました。');
});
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
  const settings={...data.settings};
  const directory=root?'/':folder?'/'+folder.split('/').filter(Boolean).join('/'):'';
  if(url||branch||directory)settings.releaseTarget={url,branch,folder:directory};else delete settings.releaseTarget;
  try{
    await persist({...data,settings});
    status.textContent='公開先を保存しました。';
  }catch(err){status.textContent='保存できませんでした。'+err.message;}
};
by('reset-release-checks').onclick=()=>{
  for(const item of by('release-checks').querySelectorAll('input'))item.checked=false;
};
mountGuide({by,all:selector=>[...document.querySelectorAll(selector)],storage:localStorage,key:guideKey,
  clipboard:globalThis.navigator?.clipboard,confirm:text=>confirm(text),makeOption:(label,value)=>new Option(label,value)});
syncReleaseGuide();draw();navigate('home');
