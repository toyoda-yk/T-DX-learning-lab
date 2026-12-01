import {esc} from '../core.js?v=20261201205555864';
import {parseClassroom} from './classroom-data.js?v=20261201205555864';
import {classroomModelView,mountClassroomModel} from './classroom-models.js?v=20261201205555864';
import {mountClassroomPdf} from './classroom-pdf.js?v=20261201205555864';
import {renderClassroomVisual} from './classroom-visuals.js?v=20261201205555864';

export function mountClassroom(root,sample,lessons=[],{loadPdf,exportJson,onProjectionChange}={}){
  const prepareStep=(number,title,body)=>`
    <section class="classroom-wizard-step" data-classroom-step="${number}">
      <h3 class="classroom-step-heading"><button type="button" data-tone="secondary"
        data-classroom-action="step" data-step="${number}" aria-expanded="false">
        <span class="classroom-step-number">STEP ${number}</span><span>${title}</span>
        <small class="classroom-step-state" data-step-state></small>
      </button></h3>
      <p class="classroom-step-summary" data-step-summary></p>
      <div class="classroom-step-body" data-step-body hidden>${body}</div>
    </section>`;
  root.innerHTML=`
    <div class="classroom-preparation" data-classroom-preparation>
      <header class="classroom-preparation-heading">
        <div><h2>授業の準備</h2><p>端末の授業用JSONから、授業の投影画面を開きます。</p></div>
        <button type="button" data-tone="save" data-classroom-action="export" disabled>授業用JSONを書き出す</button>
      </header>
      <p role="status" data-classroom-status></p>
      <div class="classroom-wizard">
        ${prepareStep(1,'授業用JSONを読み込む',`
          <p>授業の発問・思考段階・参照位置が入った <strong>授業用教材JSON</strong> を選びます。
            生徒用教材JSONは教員用TOPの「生徒用教材JSONを登録する」で扱います。</p>
          <label class="classroom-file-control" data-tone="select">端末から授業用JSONを選ぶ
            <input type="file" accept=".json,application/json" data-classroom-file></label>
          <details class="classroom-helper"><summary>独自例で試す</summary>
            <button type="button" data-tone="secondary" data-classroom-action="sample">独自例のサンプルを開く</button></details>`)}
        ${prepareStep(2,'問題PDFを読み込む',`
          <p>資料ごとに端末の<strong>問題用紙PDF</strong>を選びます。解説・解答PDFは読み込みません。</p>
          <div data-classroom-pdf-load></div>
          <button type="button" data-tone="primary" data-classroom-action="pdf-next">PDFなしで進む</button>`)}
        ${prepareStep(3,'問題PDFとマーキング位置を確認する',`
          <p>冊子番号とPDFページの対応、着目箇所の枠を確認します。位置の変更が必要なときだけ編集を開きます。</p>
          <div data-classroom-pdf-check></div>
          <button type="button" data-tone="primary" data-classroom-action="preparation-next">授業のテーマ選択へ</button>`)}
        ${prepareStep(4,'授業を開始する',`
          <div class="classroom-pickers row" data-classroom-pickers></div>
          <p data-classroom-ready></p>
          <div class="row">
            <button type="button" data-tone="primary" data-classroom-action="start">授業を開始する</button>
            <button type="button" data-tone="secondary" data-classroom-action="notes" aria-expanded="false">教員用メモを開く</button>
          </div>
          <aside class="classroom-teacher-notes" data-classroom-notes hidden></aside>`)}
      </div>
    </div>
    <section class="classroom-presentation" aria-label="授業の投影画面" data-classroom-projection hidden></section>`;

  const by=selector=>root.querySelector(selector);
  const doc=root.ownerDocument||globalThis.document;
  const status=by('[data-classroom-status]'),pickers=by('[data-classroom-pickers]');
  const preparation=by('[data-classroom-preparation]'),notes=by('[data-classroom-notes]');
  const projection=by('[data-classroom-projection]'),fileInput=by('[data-classroom-file]');
  const notesButton=by('[data-classroom-action="notes"]');
  const pdfMounts={load:by('[data-classroom-pdf-load]'),check:by('[data-classroom-pdf-check]')};
  const setup=[1,2,3,4].map(number=>by('[data-classroom-step="'+number+'"]'));
  const documents=new Map();
  let activeDocument,groupLabel,targetId,themeId;
  let preparationStep=1,reachedStep=1,loadId=0;
  let revealed=false,notesOpen=false,projecting=false,choosingTheme=false;

  const anchorKinds={text:'本文',figure:'図',table:'表',choice:'選択肢',code:'プログラム'};
  const targetKey=target=>JSON.stringify([target.groupLabel,target.partLabel||'',target.questionLabel,target.coachId||'']);
  const targetLabel=target=>[target.groupLabel,target.partLabel,target.questionLabel,target.coachId].filter(Boolean).join(' ');
  const matchesTarget=(candidate,reference)=>candidate.groupLabel===reference.groupLabel
    && candidate.partLabel===reference.partLabel&&candidate.questionLabel===reference.questionLabel
    && (!reference.coachId||candidate.coachId===reference.coachId);
  const active=()=>documents.get(activeDocument);
  const lesson=()=>active().lesson;
  const theme=()=>lesson().themes.find(item=>item.id===themeId);
  const session=()=>active()?.sessions.get(themeId);
  const uniqueTargets=()=>[...new Map(lesson().themes.flatMap(item=>item.targets).map(target=>[targetKey(target),target])).values()];
  const themeOptions=()=>lesson().themes.filter(item=>item.targets.some(target=>targetKey(target)===targetId));
  const pdfHost=loadPdf?doc.createElement('div'):null;
  const pdfView=pdfHost?mountClassroomPdf(pdfHost,{
    loadPdf,
    getSources:()=>active()?.lesson.sources||[],
    saveBinding,
    saveRectangles,
    onChange:()=>renderPreparation(),
    exportJson:()=>{if(!projecting)exportJson?.(lesson());}
  }):null;

  function editLesson(edit){
    if(projecting)throw Error('位置を編集するときは投影表示を終了してください。');
    const draft=structuredClone(lesson());
    edit(draft);
    active().lesson=parseClassroom(JSON.stringify(draft));
    renderPreparation();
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

  function saveRectangles(referenceId,locationIndex,location){
    editLesson(draft=>{
      const [refTheme,anchorId]=referenceId.split(':');
      const anchor=draft.themes.find(item=>item.id===refTheme)?.anchors.find(item=>item.id===anchorId);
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
    if(level==='lesson'&&activeDocument!==value){
      pdfView?.reset();
      activeDocument=value;
      preparationStep=reachedStep=2;
    }
    if(level==='lesson'||level==='group')groupLabel=level==='group'?value:uniqueTargets()[0].groupLabel;
    if(level!=='theme')targetId=level==='target'?value:targetKey(uniqueTargets().find(target=>target.groupLabel===groupLabel));
    themeId=level==='theme'?value:themeOptions()[0].id;
    if(!session())startSession();
    revealed=false;
    notesOpen=false;
    if(projecting){
      session().started=true;
      renderStage();
    }
    else{
      renderPickers();
      renderPreparation();
      updatePdf();
    }
  }

  function startSession(){
    active().sessions.set(themeId,{stage:0,started:false,finished:false,models:new Map(),results:new Map()});
  }

  function pickerMarkup(includeExam){
    const targets=uniqueTargets();
    return (includeExam?select('試験','lesson',[...documents].map(([key,{lesson:entry}])=>[key,examName(entry)]),activeDocument):'')
      +select('大問','group',[...new Set(targets.map(target=>target.groupLabel))].map(label=>[label,label]),groupLabel)
      +select('小問','target',targets.filter(target=>target.groupLabel===groupLabel).map(target=>[
        targetKey(target),[target.partLabel,target.questionLabel,target.coachId].filter(Boolean).join(' ')
      ]),targetId)
      +select('テーマ','theme',themeOptions().map(item=>[item.id,item.title]),themeId);
  }

  function examName(entry=lesson()){
    const registered=lessons.find(item=>item.id===entry.lessonId);
    return entry.materialType==='original-example'?entry.title:(registered?.title||entry.title);
  }

  function renderPickers(){
    pickers.innerHTML=pickerMarkup(true);
  }

  function renderPreparation(){
    const loaded=active();
    const summary=loaded&&pdfView?pdfView.summary():[];
    const fileCount=summary.filter(source=>source.pageCount).length;
    const matched=summary.filter(source=>source.matched).length;
    const targetCount=loaded?uniqueTargets().length:0;
    const statuses=[
      loaded?[loaded.lesson.title,`${loaded.lesson.themes.length}テーマ・対象${targetCount}小問`,loaded.name].filter(Boolean).join(' ｜ '):'',
      fileCount?`${summary.length}資料中${fileCount}資料を読み込み済み`:reachedStep>=3?'問題PDFなし・参照メモで進行':'',
      matched?`${matched}資料の版を確認済み`:fileCount?'版を確認できない箇所は参照メモで表示':reachedStep>=4?'参照メモで進行':'',
      session()?.started?`${theme().title} ｜ 段階 ${session().stage+1} / ${theme().steps.length}`:'',
    ];
    for(const [index,panel] of setup.entries()){
      const number=index+1,open=number===preparationStep;
      const complete=number===1?Boolean(loaded):number===4?Boolean(session()?.started):reachedStep>number;
      panel.dataset.state=open?'active':complete?'complete':'pending';
      panel.querySelector('[data-step-state]').textContent=complete?'完了':open?'準備中':'未完了';
      const button=panel.querySelector('[data-classroom-action="step"]');
      button.disabled=number>reachedStep;
      button.setAttribute('aria-expanded',String(open));
      panel.querySelector('[data-step-summary]').textContent=statuses[index];
      panel.querySelector('[data-step-body]').hidden=!open;
    }
    by('[data-classroom-action="export"]').disabled=!loaded||!exportJson;
    by('[data-classroom-action="pdf-next"]').textContent=fileCount?'PDFとマーキングの確認へ':'PDFなしで進む';
    by('[data-classroom-action="start"]').textContent=session()?.started?'授業を再開する':'授業を開始する';
    by('[data-classroom-ready]').textContent=matched
      ?`${matched}資料を投影できます。${matched<summary.length?'確認できていない箇所は参照メモで進めます。':''}`
      :'参照メモを使って、PDFなしで授業を進めます。';
    if(!pdfView){
      pdfMounts.load.textContent='このプレビューでは参照メモを使います。';
      pdfMounts.check.textContent='教材の冊子番号と着目箇所のメモを使って進行できます。';
    }
    renderNotes();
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

  function shownConditions(item,index){
    const ids=new Set(item.steps.slice(0,index+1).flatMap(step=>step.conditionIds));
    return item.conditions.filter(condition=>ids.has(condition.id));
  }

  function currentAnchors(item){
    const index=session().stage;
    const current=item.steps[index];
    const linked=new Set(current.anchorIds);
    for(const condition of item.conditions.filter(entry=>current.conditionIds.includes(entry.id))){
      for(const id of condition.anchorIds)linked.add(id);
    }
    return [...linked].map(id=>item.anchors.find(anchor=>anchor.id===id));
  }

  function locationsOf(anchor){
    return anchor.locations||(anchor.location?[anchor.location]:[]);
  }

  function anchorsMarkup(item){
    return currentAnchors(item).map(anchor=>{
      const pages=[...new Set(locationsOf(anchor).map(location=>location.bookPage).filter(Boolean))];
      return `<li class="classroom-anchor">
        <strong>${anchorKinds[anchor.kind]} ｜ ${esc(anchor.cue)}</strong>
        ${pages.length?`<span class="classroom-location">冊子 ${esc(pages.join('・'))}</span>`:''}</li>`;
    }).join('');
  }

  function conditionsMarkup(conditions){
    return conditions.map(condition=>`<li class="classroom-condition">
      ${marker(condition)} <strong>${esc(condition.shortLabel||condition.information)}</strong></li>`).join('');
  }

  function pdfReference(item,anchor,cue,conditionIds){
    const markers=item.conditions.filter(condition=>condition.anchorIds.includes(anchor.id)
      &&(!conditionIds||conditionIds.includes(condition.id))).map(condition=>condition.marker);
    return {anchorId:item.id+':'+anchor.id,cue,markers,markerTones:markers.map(tone),tone:markers.length?tone(markers[0]):0,locations:locationsOf(anchor)};
  }

  function updatePdf(){
    if(!pdfView)return;
    const view=projecting?projection.querySelector('[data-classroom-pdf]'):undefined;
    pdfView.place({...pdfMounts,view});
    const item=theme();
    const references=projecting
      ?currentAnchors(item).map(anchor=>pdfReference(item,anchor,anchor.cue,item.steps[session().stage].conditionIds))
      :lesson().themes.flatMap(entry=>entry.anchors.map(anchor=>pdfReference(entry,anchor,entry.title+' ｜ '+anchor.cue)));
    const first=projecting?item.id+':'+item.steps[session().stage].anchorIds[0]:undefined;
    pdfView.show(references,first,projecting);
  }

  function earlierResults(item){
    const related=item.prerequisites||[];
    const fromPrevious=related.map(prerequisite=>{
      const matches=lesson().themes.filter(other=>other.id!==item.id&&other.targets.some(target=>matchesTarget(target,prerequisite.target)));
      const id=prerequisite.themeId||(matches.length===1?matches[0].id:undefined);
      const previous=active().sessions.get(id);
      const priorTheme=lesson().themes.find(other=>other.id===id);
      const carried=previous?.started?shownConditions(priorTheme,previous.stage):[];
      const prior=[...carried.map(condition=>`<li>${marker(condition)} ${esc(condition.shortLabel||condition.information)}</li>`),
        ...[...(previous?.results.values()||[])].map(result=>`<li>${esc(result)}</li>`)];
      return `<li><b>${esc(targetLabel(prerequisite.target))}</b> ${esc(prerequisite.carry)}
        ${prior.length?`<ul>${prior.join('')}</ul>`:''}</li>`;
    });
    const prior=item.steps.slice(0,session().stage).map(step=>session().results.get(step.id)).filter(Boolean)
      .map(result=>`<li>${esc(result)}</li>`);
    return [...fromPrevious,...prior].join('');
  }

  function renderStage(){
    const stepIndex=session().stage;
    const item=theme(),step=item.steps[stepIndex],last=stepIndex===item.steps.length-1;
    const activeTarget=uniqueTargets().find(target=>targetKey(target)===targetId);
    const conditions=item.conditions.filter(condition=>step.conditionIds.includes(condition.id));
    const previous=shownConditions(item,stepIndex).filter(condition=>!step.conditionIds.includes(condition.id));
    const results=earlierResults(item);
    const references=anchorsMarkup(item);
    const representations=(step.representations||[]).map(view=>`<figure data-representation="${esc(view.kind)}">
      <figcaption>${esc(view.title)} ${markers(item,view.conditionIds)}</figcaption><pre>${esc(view.text)}</pre>
    </figure>`).join('');
    const visuals=(step.visuals||[]).map(visual=>renderClassroomVisual(visual,
      (visual.conditionIds||[]).map(id=>{
        const label=item.conditions.find(condition=>condition.id===id).marker;
        return {label,tone:tone(label)};
      }))).join('');
    const next=last?nextTheme():undefined;
    projection.innerHTML=`
      <header class="classroom-slide-header">
        <div><p class="classroom-slide-exam">${esc(examName())}</p>
          <p class="classroom-slide-target">${esc([activeTarget.groupLabel,activeTarget.partLabel,activeTarget.questionLabel].filter(Boolean).join(' '))}</p>
          <h2>${esc(item.title)}</h2></div>
        <strong class="classroom-slide-progress">段階 ${stepIndex+1} / ${item.steps.length}</strong>
      </header>
      <div class="classroom-slide-scroll" data-classroom-slide-scroll>
        <section class="classroom-slide-prompt classroom-box classroom-ask">
          <h3>発問</h3><p tabindex="-1" data-classroom-prompt>${esc(step.projection?.prompt||step.prompt)}</p>
        </section>
        <div class="classroom-layout classroom-slide-body" data-layout="${step.layout||'split'}">
          <section class="classroom-references classroom-box classroom-focus">
            <h3>問題の着目箇所</h3>${pdfView?'<div data-classroom-pdf></div>':''}
            ${references?`<details class="classroom-anchor-notes"${pdfView?'':' open'}><summary>参照メモ</summary>
              <ul data-classroom-anchors>${references}</ul></details>`:''}
          </section>
          <div class="classroom-main">
            <section class="classroom-box">
              <h3>この段階で使う条件</h3><ul class="classroom-conditions" data-classroom-conditions>${conditionsMarkup(conditions)}</ul>
            </section>
            <section class="classroom-box classroom-check">
              <h3>考え方</h3>
              ${step.projection?.takeaway?`<p class="classroom-takeaway">${esc(step.projection.takeaway)}</p>`:''}
              ${visuals}${representations}
              ${step.model?'<div data-classroom-model></div>':''}
              ${!step.projection?.takeaway&&!visuals&&!representations&&!step.model?`<details><summary>判断の手掛かり</summary><p>${esc(step.reasoning)}</p></details>`:''}
            </section>
            ${previous.length||results?`<details class="classroom-box classroom-history">
              <summary>これまでの条件・結果 ${previous.map(marker).join(' ')}</summary>
              ${previous.length?`<ul class="classroom-conditions">${conditionsMarkup(previous)}</ul>`:''}
              ${results?`<ul>${results}</ul>`:''}</details>`:''}
          </div>
        </div>
        <div data-classroom-answer></div>
      </div>
      <section class="classroom-theme-picker" aria-label="小問・テーマの選択" data-classroom-theme-picker ${choosingTheme?'':'hidden'}>
        <div class="classroom-pickers row">${pickerMarkup(false)}</div>
      </section>
      <footer class="classroom-slide-footer">
        <div class="classroom-slide-actions">
          <button type="button" data-tone="secondary" data-classroom-action="previous"${stepIndex===0?' disabled':''}>前の段階</button>
          ${last?`<button type="button" data-tone="${next?'secondary':'primary'}" data-classroom-action="reveal" aria-expanded="${revealed}">正解と根拠を表示する</button>`
            :'<button type="button" data-tone="primary" data-classroom-action="next">次の段階</button>'}
          ${next?`<button type="button" data-tone="primary" data-classroom-action="next-theme">次のテーマ <small>${esc(next.title)}</small></button>`:''}
        </div>
        <div class="classroom-slide-tools">
          <button type="button" data-tone="secondary" data-classroom-action="choose-theme" aria-expanded="${choosingTheme}">小問・テーマを選ぶ</button>
          ${projection.requestFullscreen?`<button type="button" data-tone="secondary" data-classroom-action="fullscreen">${doc.fullscreenElement===projection?'全画面を終了':'全画面表示'}</button>`:''}
          <button type="button" data-tone="secondary" data-classroom-action="end">${last&&!next?'授業を終了する':'投影表示を終了'}</button>
        </div>
        <p data-classroom-presentation-status role="status"></p>
      </footer>`;
    updatePdf();
    renderAnswer();
    if(step.model)attachModel(step);
  }

  function nextTheme(){
    const items=lesson().themes;
    const index=items.findIndex(item=>item.id===themeId);
    return items.slice(index+1).find(item=>!active().sessions.get(item.id)?.finished);
  }

  function moveToNextTheme(){
    if(session().stage!==theme().steps.length-1)return;
    const next=nextTheme();
    if(!next)return;
    session().finished=true;
    const [target]=next.targets;
    groupLabel=target.groupLabel;
    targetId=targetKey(target);
    themeId=next.id;
    if(!session())startSession();
    session().started=true;
    choosingTheme=revealed=false;
    renderStage();
    focusPrompt();
  }

  function attachModel(step){
    const state=session();
    let panel=state.models.get(step.id);
    if(!panel){
      panel=doc.createElement('div');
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
      answer.innerHTML=`<section class="classroom-reveal classroom-box" role="status" tabindex="-1"><h3>正解と根拠</h3>
        <p class="classroom-answer"><strong>${esc(item.reveal.answer)}</strong></p><p>${esc(item.reveal.rationale)}</p>
        <details><summary>別の問題への応用</summary><p>${esc(item.transfer)}</p></details></section>`;
    }else answer.replaceChildren();
  }

  function citationText(citation){
    return [sourceName(citation.sourceId),citation.locator,...(citation.locations||[]).map(locationText)].join(' ｜ ');
  }

  function renderNotes(){
    notesButton.setAttribute('aria-expanded',String(notesOpen&&!projecting));
    notesButton.textContent=notesOpen?'教員用メモを閉じる':'教員用メモを開く';
    notes.hidden=projecting||!notesOpen||!session();
    if(notes.hidden){notes.replaceChildren();return;}
    const item=theme(),step=item.steps[session().stage],memo=step.teacherNotes;
    const list=(label,entries)=>entries?.length?`<h4>${label}</h4><ul>${entries.map(entry=>`<li>${esc(entry)}</li>`).join('')}</ul>`:'';
    notes.innerHTML=`<h3>教員用メモ</h3>
      ${step.projection?.prompt?`<p><b>発問の全文</b> ${esc(step.prompt)}</p>`:''}
      <p><b>この段階の思考過程</b> ${esc(step.reasoning)}</p>
      ${list('着目箇所と理由',currentAnchors(item).map(anchor=>anchor.cue+' ｜ '+anchor.why))}
      ${list('条件と使い方',item.conditions.filter(condition=>step.conditionIds.includes(condition.id))
        .map(condition=>condition.marker+' ｜ '+condition.information+' ｜ '+condition.use))}
      ${list('必要な知識と選ぶ理由',item.knowledge.filter(entry=>entry.conditionIds.some(id=>step.conditionIds.includes(id)))
        .map(entry=>entry.concept+' ｜ '+entry.why))}
      ${list('つまずいたときの戻り方',item.pitfalls.map(pitfall=>pitfall.symptom+' ｜ '+pitfall.recover))}
      ${memo?.intention?`<p><b>発問の意図</b> ${esc(memo.intention)}</p>`:''}
      ${list('想定される反応',memo?.anticipated)}
      ${list('追加のヒント',memo?.extraHints)}
      ${list('授業・投影時の注意',memo?.cautions)}
      ${list('出典・参照位置',memo?.citations?.map(citationText))}
      ${item.reveal.citation?`<p><b>正解の照合位置</b> ${esc(citationText(item.reveal.citation))}</p>`:''}
      ${list('小問別分析',item.analysisNotes?.map(note=>note.observation+' ｜ '+citationText(note.citation)))}`;
  }

  function load(key,contents,name){
    const text=typeof contents==='string'?contents:JSON.stringify(contents);
    let input;
    try{input=JSON.parse(text.replace(/^\uFEFF/,''));}catch{}
    if(input?.kind!=='classroom-lesson'){
      if(Array.isArray(input?.lessons)){
        if(input.lessons.some(lesson=>lesson&&Object.hasOwn(lesson,'published'))){
          throw Error('教員用バックアップは、教員用TOPの「生徒用教材JSONを登録する」から読み込んでください。');
        }
        throw Error('公開用catalog.jsonは、教員用TOPの「生徒用教材を公開・管理する」の公開手順で使います。');
      }
      if(input?.id&&Array.isArray(input.groups)){
        throw Error('生徒用教材JSONは、教員用TOPの「生徒用教材JSONを登録する」から読み込んでください。');
      }
    }
    const parsed=parseClassroom(text);
    const documentKey=key==='sample'?'sample':'imported:'+parsed.lessonId;
    pdfView?.reset();
    activeDocument=undefined;
    documents.set(documentKey,{lesson:parsed,sessions:new Map(),name});
    setSelection('lesson',documentKey);
    status.textContent=parsed.materialType==='original-example'?'独自例を開きました。':'授業用教材を読み込みました。';
    setup[1].querySelector('[data-classroom-action="step"]').focus();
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
      if(request===loadId)load('imported',text,file.name);
    }catch(error){
      if(request===loadId)reportError(error);
    }
  };

  function showPreparationStep(number){
    preparationStep=number;
    reachedStep=Math.max(reachedStep,number);
    renderPreparation();
    if(active())updatePdf();
    setup[number-1].querySelector('[data-classroom-action="step"]').focus();
  }

  function focusPrompt(){
    projection.querySelector('[data-classroom-prompt]').focus();
  }

  function setProjection(open){
    projecting=open;
    choosingTheme=revealed=notesOpen=false;
    preparation.hidden=open;
    projection.hidden=!open;
    root.classList.toggle('classroom-projecting',open);
    onProjectionChange?.(open);
    if(open){
      session().started=true;
      renderNotes();
      renderStage();
      focusPrompt();
    }else{
      if(doc.fullscreenElement===projection)doc.exitFullscreen?.().catch(()=>{});
      projection.replaceChildren();
      renderPickers();
      showPreparationStep(4);
      by('[data-classroom-action="start"]').focus();
    }
  }

  async function toggleFullscreen(){
    try{
      if(doc.fullscreenElement===projection)await doc.exitFullscreen();
      else if(projection.requestFullscreen)await projection.requestFullscreen();
    }catch{
      if(projecting)projection.querySelector('[data-classroom-presentation-status]').textContent='全画面に切り替えられませんでした。この表示で授業を続けられます。';
    }
  }

  projection.onfullscreenchange=()=>{
    if(!projecting)return;
    const button=projection.querySelector('[data-classroom-action="fullscreen"]');
    if(button)button.textContent=doc.fullscreenElement===projection?'全画面を終了':'全画面表示';
  };

  root.onchange=event=>{
    const {classroomPick}=event.target.dataset;
    if(!classroomPick)return;
    setSelection(classroomPick,event.target.value);
    if(projecting)projection.querySelector('[data-classroom-pick="'+classroomPick+'"]').focus();
    else if(classroomPick!=='lesson')pickers.querySelector('[data-classroom-pick="'+classroomPick+'"]').focus();
    else setup[1].querySelector('[data-classroom-action="step"]').focus();
  };

  root.onclick=event=>{
    const button=event.target.closest('button[data-classroom-action]');
    if(!button||button.disabled)return;
    const {classroomAction:action,step}=button.dataset;
    if(projecting){
      switch(action){
        case 'previous':
        case 'next': {
          const stage=session().stage+(action==='next'?1:-1);
          if(stage<0||stage>=theme().steps.length)return;
          session().stage=stage;
          revealed=choosingTheme=false;
          renderStage();
          focusPrompt();
          break;
        }
        case 'reveal':
          if(session().stage!==theme().steps.length-1)return;
          revealed=!revealed;
          renderAnswer();
          if(revealed)projection.querySelector('.classroom-reveal').focus();
          break;
        case 'choose-theme':
          choosingTheme=!choosingTheme;
          projection.querySelector('[data-classroom-theme-picker]').hidden=!choosingTheme;
          button.setAttribute('aria-expanded',String(choosingTheme));
          if(choosingTheme)projection.querySelector('[data-classroom-pick="group"]').focus();
          break;
        case 'next-theme': moveToNextTheme();break;
        case 'fullscreen': void toggleFullscreen();break;
        case 'end':
          if(session().stage===theme().steps.length-1&&!nextTheme())session().finished=true;
          setProjection(false);
          break;
      }
    }else{
      switch(action){
        case 'sample':
          ++loadId;
          try{load('sample',sample);}catch(error){reportError(error);}
          break;
        case 'step': if(Number(step)<=reachedStep)showPreparationStep(Number(step));break;
        case 'pdf-next': if(active())showPreparationStep(3);break;
        case 'preparation-next': if(active())showPreparationStep(4);break;
        case 'export': if(active())exportJson?.(lesson());break;
        case 'start': if(reachedStep===4&&session())setProjection(true);break;
        case 'notes':
          notesOpen=!notesOpen;
          renderNotes();
          break;
      }
    }
  };
  renderPreparation();
}
