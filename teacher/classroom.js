import {esc} from '../core.js?v=20261129124528536';
import {parseClassroom} from './classroom-data.js?v=20261129124528536';
import {classroomModelView,mountClassroomModel} from './classroom-models.js?v=20261129124528536';
import {mountClassroomPdf} from './classroom-pdf.js?v=20261129124528536';

export function mountClassroom(root,sample,lessons=[],{loadPdf,exportJson}={}){
  root.innerHTML=`
    <div class="classroom-controls">
      <h2>授業用教材</h2>
      <div class="row">
        <label>授業用JSONを選ぶ <input type="file" accept=".json,application/json" data-classroom-file></label>
        <button type="button" data-classroom-action="sample">独自例のサンプルを開く</button>
      </div>
      <p role="status" data-classroom-status></p>
      <div class="classroom-pickers row" data-classroom-pickers></div>
      <div class="row" data-classroom-tools hidden>
        <button type="button" data-classroom-action="project" aria-pressed="false">投影表示</button>
        <button type="button" data-classroom-action="notes" aria-expanded="false">教員用メモを開く</button>
      </div>
    </div>
    <aside class="classroom-teacher-notes" data-classroom-notes hidden></aside>
    <section class="classroom-projection" aria-label="授業の投影内容" data-classroom-projection hidden></section>`;

  const status=root.querySelector('[data-classroom-status]');
  const pickers=root.querySelector('[data-classroom-pickers]');
  const tools=root.querySelector('[data-classroom-tools]');
  const notes=root.querySelector('[data-classroom-notes]');
  const projection=root.querySelector('[data-classroom-projection]');
  const fileInput=root.querySelector('[data-classroom-file]');
  const projectButton=root.querySelector('[data-classroom-action="project"]');
  const notesButton=root.querySelector('[data-classroom-action="notes"]');
  const documents=new Map();
  let activeDocument,groupLabel,targetId,themeId;
  let stepIndex=0,loadId=0;
  let revealed=false,notesOpen=false,projecting=false;

  const anchorKinds={text:'本文',figure:'図',table:'表',choice:'選択肢',code:'プログラム'};
  const targetKey=target=>JSON.stringify([target.groupLabel,target.partLabel||'',target.questionLabel,target.coachId||'']);
  const targetLabel=target=>[target.groupLabel,target.partLabel,target.questionLabel,target.coachId].filter(Boolean).join(' ');
  const matchesTarget=(candidate,reference)=>candidate.groupLabel===reference.groupLabel
    && candidate.partLabel===reference.partLabel&&candidate.questionLabel===reference.questionLabel
    && (!reference.coachId||candidate.coachId===reference.coachId);
  const active=()=>documents.get(activeDocument);
  const lesson=()=>active().lesson;
  const theme=()=>lesson().themes.find(item=>item.id===themeId);
  const session=()=>active().sessions.get(themeId);
  const uniqueTargets=()=>[...new Map(lesson().themes.flatMap(item=>item.targets).map(target=>[targetKey(target),target])).values()];
  const themeOptions=()=>lesson().themes.filter(item=>item.targets.some(target=>targetKey(target)===targetId));
  const pdfHost=loadPdf?document.createElement('div'):null;
  const pdfView=pdfHost?mountClassroomPdf(pdfHost,{
    loadPdf,
    getSources:()=>lesson().sources,
    saveBinding,
    saveRectangles,
    exportJson:()=>{if(!projecting)exportJson(lesson());}
  }):null;

  function editLesson(edit){
    if(projecting)throw Error('位置を編集するときは投影表示を終了してください。');
    const draft=structuredClone(lesson());
    edit(draft);
    active().lesson=parseClassroom(JSON.stringify(draft));
    updateReferences();
  }

  function saveBinding(documentId,binding,{replace=false}={}){
    editLesson(draft=>{
      const source=draft.sources.find(item=>item.id===documentId&&['problem','original-example'].includes(item.kind));
      if(!source)throw Error('問題PDFの資料IDを選んでください。');
      if(source.pdfBinding&&!replace&&(source.pdfBinding.sha256!==binding.sha256||source.pdfBinding.pageCount!==binding.pageCount)){
        throw Error('異なる版は既存の強調位置を引き継げません。');
      }
      source.pdfBinding=binding;
      for(const item of draft.themes){
        const citations=[item.reveal.citation,...(item.analysisNotes||[]).map(note=>note.citation),
          ...item.steps.flatMap(step=>step.teacherNotes?.citations||[])].filter(Boolean);
        const locations=[...item.anchors.flatMap(anchor=>anchor.locations||(anchor.location?[anchor.location]:[])),
          ...citations.flatMap(citation=>citation.locations||[])];
        for(const location of locations){
          if(location.documentId!==documentId)continue;
          if(replace)delete location.rects;
          if(location.pdfPage>binding.pageCount){
            delete location.pdfPage;
            delete location.rects;
          }
        }
      }
    });
  }

  function saveRectangles(anchorId,locationIndex,location){
    editLesson(draft=>{
      const anchor=draft.themes.find(item=>item.id===themeId).anchors.find(item=>item.id===anchorId);
      if(!anchor)throw Error('編集する着目箇所を選んでください。');
      const locations=anchor.locations||(anchor.location?[anchor.location]:[]);
      if(locationIndex===-1)locations.push(location);
      else if(locations[locationIndex]?.documentId===location.documentId)locations[locationIndex]=location;
      else throw Error('編集する資料が一致しません。');
      delete anchor.location;
      anchor.locations=locations;
    });
  }

  function select(label,key,entries,selected){
    const options=entries.map(([value,name])=>`<option value="${esc(value)}"${value===selected?' selected':''}>${esc(name)}</option>`).join('');
    return `<label>${label} <select data-classroom-pick="${key}">${options}</select></label>`;
  }

  function setSelection(level,value){
    if(level==='lesson'&&activeDocument!==value)pdfView?.reset();
    if(level==='lesson')activeDocument=value;
    if(level==='lesson'||level==='group')groupLabel=level==='group'?value:uniqueTargets()[0].groupLabel;
    if(level!=='theme')targetId=level==='target'?value:targetKey(uniqueTargets().find(target=>target.groupLabel===groupLabel));
    themeId=level==='theme'?value:themeOptions()[0].id;
    if(!session())startSession();
    stepIndex=0;
    revealed=false;
    notesOpen=false;
    renderPickers();
    renderStage();
  }

  function startSession(){
    active().sessions.set(themeId,{anchors:new Set(),conditions:new Set(),models:new Map(),results:new Map()});
  }

  function renderPickers(){
    const targets=uniqueTargets();
    pickers.innerHTML=select('試験','lesson',[...documents].map(([key,{lesson:entry}])=>{
      const registered=lessons.find(item=>item.id===entry.lessonId);
      return [key,entry.materialType==='original-example'?entry.title:(registered?.title||entry.title)];
    }),activeDocument)
      +select('大問','group',[...new Set(targets.map(target=>target.groupLabel))].map(label=>[label,label]),groupLabel)
      +select('小問','target',targets.filter(target=>target.groupLabel===groupLabel).map(target=>[
        targetKey(target),[target.partLabel,target.questionLabel,target.coachId].filter(Boolean).join(' ')
      ]),targetId)
      +select('テーマ','theme',themeOptions().map(item=>[item.id,item.title]),themeId);
  }

  function sourceName(id){
    return lesson().sources.find(source=>source.id===id)?.label||id;
  }

  function locationText(location){
    return [sourceName(location.documentId),location.bookPage&&'冊子 '+location.bookPage,
      location.pdfPage&&'PDF '+location.pdfPage+' ページ'].filter(Boolean).join(' ｜ ');
  }

  function marker(condition){
    return `<strong class="classroom-marker" data-tone="${tone(condition.marker)}">${esc(condition.marker)}</strong>`;
  }
  const tone=label=>Array.from(label).reduce((sum,char)=>sum+char.codePointAt(0),0)%4;

  function markers(item,ids){
    return ids.map(id=>marker(item.conditions.find(condition=>condition.id===id))).join(' ');
  }

  function sourceList(anchor){
    const locations=[...(anchor.location?[anchor.location]:[]),...(anchor.locations||[])];
    return locations.map(location=>`<small class="classroom-location">${esc(locationText(location))}</small>`).join('');
  }

  function checkButton(kind,id,isChecked,label){
    return `<button type="button" data-classroom-check="${kind}" data-classroom-id="${esc(id)}" aria-pressed="${isChecked}">${label}</button>`;
  }

  function anchorsMarkup(item,step){
    const {anchors,conditions}=session();
    const linked=item.conditions.filter(condition=>step.conditionIds.includes(condition.id)||conditions.has(condition.id))
      .flatMap(condition=>condition.anchorIds);
    const visible=new Set([...step.anchorIds,...anchors,...linked]);
    return item.anchors.filter(anchor=>visible.has(anchor.id)).map(anchor=>{
      const checked=anchors.has(anchor.id);
      return `<li class="classroom-anchor" data-collected="${checked}">
        <strong>${anchorKinds[anchor.kind]} ｜ ${esc(anchor.cue)}</strong>
        ${sourceList(anchor)}
        <p>${esc(anchor.why)}</p>
        ${pdfView?'<button type="button" data-classroom-action="pdf-anchor" data-classroom-id="'+esc(anchor.id)+'">PDFで見る</button>':''}
        ${checkButton('anchors',anchor.id,checked,checked?'確認済み':'着目箇所を確認')}
      </li>`;
    }).join('');
  }

  function conditionsMarkup(item,step){
    const {conditions}=session();
    return item.conditions.filter(condition=>step.conditionIds.includes(condition.id)||conditions.has(condition.id)).map(condition=>{
      const checked=conditions.has(condition.id);
      const references=item.anchors.filter(anchor=>condition.anchorIds.includes(anchor.id));
      return `<li class="classroom-condition" data-collected="${checked}">
        <h5>${marker(condition)} ${esc(condition.information)}</h5>
        <p>${esc(condition.use)}</p>
        <small>着目箇所 ${references.map(anchor=>esc(anchor.cue)).join(' ／ ')}</small>
        ${checkButton('conditions',condition.id,checked,checked?'記録済み':'条件を記録')}
      </li>`;
    }).join('');
  }

  function updateReferences(){
    const item=theme(),step=item.steps[stepIndex];
    projection.querySelector('[data-classroom-anchors]').innerHTML=anchorsMarkup(item,step);
    projection.querySelector('[data-classroom-conditions]').innerHTML=conditionsMarkup(item,step);
    const panel=projection.querySelector('[data-classroom-knowledge]');
    const relevant=item.knowledge.filter(knowledge=>knowledge.conditionIds.some(id=>
      step.conditionIds.includes(id)||session().conditions.has(id)));
    panel.hidden=!relevant.length;
    panel.querySelector('ul').innerHTML=relevant.map(knowledge=>`<li><b>${esc(knowledge.concept)}</b>
      ${markers(item,knowledge.conditionIds)}<br>${esc(knowledge.why)}</li>`).join('');
  }

  function updatePdf(selected){
    if(!pdfView)return;
    const item=theme(),step=item.steps[stepIndex];
    const linked=item.conditions.filter(condition=>step.conditionIds.includes(condition.id));
    const gathered=item.conditions.filter(condition=>session().conditions.has(condition.id));
    const ids=[...new Set([...step.anchorIds,...linked.flatMap(condition=>condition.anchorIds),
      ...session().anchors,...gathered.flatMap(condition=>condition.anchorIds)])];
    const references=ids.map(anchorId=>{
      const anchor=item.anchors.find(entry=>entry.id===anchorId);
      const markers=item.conditions.filter(condition=>condition.anchorIds.includes(anchorId)).map(condition=>condition.marker);
      return {anchorId,cue:anchor.cue,markers,tone:markers.length?tone(markers[0]):0,
        locations:anchor.locations||(anchor.location?[anchor.location]:[])};
    });
    pdfView.show(references,selected,projecting);
  }

  function earlierResults(item){
    const related=item.prerequisites||[];
    const fromPrevious=related.map(prerequisite=>{
      const matches=lesson().themes.filter(other=>other.id!==item.id&&other.targets.some(target=>matchesTarget(target,prerequisite.target)));
      const id=prerequisite.themeId||(matches.length===1?matches[0].id:undefined);
      const previous=active().sessions.get(id);
      const carried=lesson().themes.find(other=>other.id===id)?.conditions.filter(condition=>previous?.conditions.has(condition.id))||[];
      const prior=[...carried.map(condition=>`<li>${marker(condition)} ${esc(condition.information)}</li>`),
        ...[...(previous?.results.values()||[])].map(result=>`<li>${esc(result)}</li>`)];
      return `<li><b>${esc(targetLabel(prerequisite.target))}</b> ${esc(prerequisite.carry)}
        ${prior.length?`<ul>${prior.join('')}</ul>`:''}</li>`;
    });
    const prior=item.steps.slice(0,stepIndex).map(step=>session().results.get(step.id)).filter(Boolean)
      .map(result=>`<li>${esc(result)}</li>`);
    return fromPrevious.length||prior.length?`<section class="classroom-box classroom-focus">
      <h4>前の問い・段階から使うこと</h4><ul>${[...fromPrevious,...prior].join('')}</ul></section>`:'';
  }

  function renderStage(){
    const item=theme(),step=item.steps[stepIndex],last=stepIndex===item.steps.length-1;
    const activeTarget=uniqueTargets().find(target=>targetKey(target)===targetId);
    const representations=(step.representations||[]).map(view=>`<figure data-representation="${esc(view.kind)}">
      <figcaption>${esc(view.title)} ${markers(item,view.conditionIds)}</figcaption><pre>${esc(view.text)}</pre>
    </figure>`).join('');
    projection.hidden=false;
    projection.innerHTML=`
      <header class="classroom-track">
        <div><p>${esc(targetLabel(activeTarget))}</p><h3>${esc(item.title)}</h3><p>${esc(item.objective)}</p></div>
        <p><strong>段階 ${stepIndex+1} / ${item.steps.length}</strong></p>
      </header>
      ${earlierResults(item)}
      <div class="classroom-layout" data-layout="${step.layout||'split'}">
        <section class="classroom-references classroom-box classroom-focus">
          <h4>問題の着目箇所と理由</h4>${pdfView?'<div data-classroom-pdf></div>':''}<ul data-classroom-anchors></ul>
        </section>
        <div class="classroom-main">
          <section class="classroom-box classroom-ask">
            <h4 tabindex="-1" data-classroom-prompt>発問</h4><p>${esc(step.prompt)}</p>
          </section>
          <section class="classroom-box">
            <h4>取り出した条件と使い方</h4><ul class="classroom-conditions" data-classroom-conditions></ul>
          </section>
          <section class="classroom-box classroom-focus" data-classroom-knowledge>
            <h4>必要な知識と選ぶ理由</h4><ul></ul>
          </section>
          <section class="classroom-box classroom-check">
            <h4>この段階の考え方 ${markers(item,step.conditionIds)}</h4><p>${esc(step.reasoning)}</p>
            ${representations}
            ${step.model?'<div data-classroom-model></div>':''}
          </section>
        </div>
      </div>
      ${last?`<section class="classroom-box classroom-check">
        <h4>つまずいたときの戻り方</h4>
        <ul>${item.pitfalls.map(pitfall=>`<li><b>${esc(pitfall.symptom)}</b><br>${esc(pitfall.recover)}</li>`).join('')}</ul>
        <h4>別の問題に使える考え方</h4><p>${esc(item.transfer)}</p>
      </section>`:''}
      <div class="classroom-track row">
        <button type="button" data-classroom-action="previous"${stepIndex===0?' disabled':''}>前の段階</button>
        <button type="button" data-classroom-action="next"${last?' disabled':''}>次の段階</button>
        ${last?`<button type="button" data-classroom-action="reveal" aria-expanded="${revealed}">${revealed?'正解と根拠を閉じる':'正解と根拠を表示する'}</button>`:''}
        <button type="button" data-classroom-action="reset">このテーマを最初から</button>
      </div>
      <div data-classroom-answer></div>`;
    updateReferences();
    if(pdfView){
      projection.querySelector('[data-classroom-pdf]').append(pdfHost);
      updatePdf();
    }
    renderAnswer();
    if(step.model)attachModel(step);
    renderNotes();
  }

  function attachModel(step){
    const state=session();
    let panel=state.models.get(step.id);
    if(!panel){
      panel=document.createElement('div');
      panel.className='classroom-model';
      panel.innerHTML=classroomModelView(step.model);
      mountClassroomModel(panel,step.model,result=>{
        if(result===null)state.results.delete(step.id);
        else state.results.set(step.id,result);
      });
      state.models.set(step.id,panel);
    }
    projection.querySelector('[data-classroom-model]').append(panel);
  }

  function renderAnswer(){
    const answer=projection.querySelector('[data-classroom-answer]');
    const button=projection.querySelector('[data-classroom-action="reveal"]');
    if(button){
      button.setAttribute('aria-expanded',String(revealed));
      button.textContent=revealed?'正解と根拠を閉じる':'正解と根拠を表示する';
    }
    if(revealed){
      const item=theme();
      answer.innerHTML=`<section class="classroom-reveal classroom-box" role="status"><h4>正解と根拠</h4>
        <p class="classroom-answer"><strong>${esc(item.reveal.answer)}</strong></p><p>${esc(item.reveal.rationale)}</p></section>`;
    }else answer.replaceChildren();
  }

  function citationText(citation){
    return [sourceName(citation.sourceId),citation.locator,...(citation.locations||[]).map(locationText)].join(' ｜ ');
  }

  function renderNotes(){
    tools.hidden=false;
    notesButton.hidden=projecting;
    notesButton.setAttribute('aria-expanded',String(notesOpen&&!projecting));
    notesButton.textContent=notesOpen?'教員用メモを閉じる':'教員用メモを開く';
    projectButton.setAttribute('aria-pressed',String(projecting));
    projectButton.textContent=projecting?'投影表示を終了':'投影表示';
    root.classList.toggle('classroom-projecting',projecting);
    notes.hidden=projecting||!notesOpen;
    if(notes.hidden){notes.replaceChildren();return;}
    const item=theme(),step=item.steps[stepIndex],memo=step.teacherNotes;
    const list=(label,entries)=>entries?.length?`<h4>${label}</h4><ul>${entries.map(entry=>`<li>${esc(entry)}</li>`).join('')}</ul>`:'';
    notes.innerHTML=`<h3>教員用メモ</h3>
      ${memo?.intention?`<p><b>発問の意図</b> ${esc(memo.intention)}</p>`:''}
      ${list('想定される反応',memo?.anticipated)}
      ${list('追加のヒント',memo?.extraHints)}
      ${list('授業・投影時の注意',memo?.cautions)}
      ${list('出典・参照位置',memo?.citations?.map(citationText))}
      ${item.reveal.citation?`<p><b>正解の照合位置</b> ${esc(citationText(item.reveal.citation))}</p>`:''}
      ${list('小問別分析',item.analysisNotes?.map(note=>note.observation+' ｜ '+citationText(note.citation)))}
      ${!memo&&!item.reveal.citation&&!item.analysisNotes?.length?'<p>この段階の教員用メモはありません。</p>':''}`;
  }

  function load(key,contents){
    const parsed=parseClassroom(typeof contents==='string'?contents:JSON.stringify(contents));
    const documentKey=key==='sample'?'sample':'imported:'+parsed.lessonId;
    if(activeDocument===documentKey)pdfView?.reset();
    documents.set(documentKey,{lesson:parsed,sessions:new Map()});
    setSelection('lesson',documentKey);
    status.textContent=parsed.materialType==='original-example'?'独自例を開きました。':'授業用教材を読み込みました。';
  }

  function reportError(error){
    status.textContent='読み込めませんでした。 '+(error.message||'授業用JSONを確認してください。');
  }

  fileInput.onchange=async()=>{
    const file=fileInput.files[0];
    fileInput.value='';
    if(!file)return;
    const request=++loadId;
    try{
      const text=await file.text();
      if(request===loadId)load('imported',text);
    }catch(error){
      if(request===loadId)reportError(error);
    }
  };

  pickers.onchange=event=>{
    const {classroomPick}=event.target.dataset;
    if(!classroomPick)return;
    setSelection(classroomPick,event.target.value);
    pickers.querySelector('[data-classroom-pick="'+classroomPick+'"]').focus();
  };

  root.onclick=event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled)return;
    const {classroomAction:action,classroomCheck:check,classroomId:id}=button.dataset;
    if(check){
      const entries=session()[check];
      if(entries.has(id))entries.delete(id);else entries.add(id);
      updateReferences();
      projection.querySelector(`[data-classroom-check="${check}"][data-classroom-id="${id}"]`)
        ?.focus({preventScroll:true});
      return;
    }
    if(action==='sample'){
      ++loadId;
      try{load('sample',sample);}catch(error){reportError(error);}
    }else if(action==='previous'||action==='next'||action==='reset'){
      if(action==='reset'){startSession();stepIndex=0;notesOpen=false;}
      else stepIndex+=action==='next'?1:-1;
      revealed=false;
      renderStage();
      projection.querySelector('[data-classroom-prompt]').focus();
    }else if(action==='reveal'){
      revealed=!revealed;
      renderAnswer();
    }else if(action==='notes'){
      notesOpen=!notesOpen;
      renderNotes();
    }else if(action==='project'){
      projecting=!projecting;
      notesOpen=false;
      renderNotes();
      updatePdf();
    }else if(action==='pdf-anchor'){
      updatePdf(id);
    }
  };
}
