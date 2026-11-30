const pdfPageRect={x:0,y:0,width:1,height:1};

export function pdfBindingMatches(binding,file){
  return Boolean(binding&&file&&typeof binding.sha256==='string'&&binding.sha256===file.sha256&&
    Number.isInteger(binding.pageCount)&&binding.pageCount>0&&binding.pageCount===file.numPages);
}

export function roundPdfRect(rect){
  const {x,y,width,height}=rect;
  if(![x,y,width,height].every(Number.isFinite)||x<0||y<0||width<=0||height<=0||
    x+width>1+1e-9||y+height>1+1e-9)return null;
  const round=value=>Math.round(Math.min(value,1)*1e6)/1e6;
  const left=round(x),top=round(y);
  const w=round(round(x+width)-left),h=round(round(y+height)-top);
  return w&&h?{x:left,y:top,width:w,height:h}:null;
}

export function rotatePdfRect(rect,degrees){
  const turns=((degrees%360)+360)%360;
  const {x,y,width,height}=rect;
  if(turns===0)return {...rect};
  if(turns===90)return {x:Math.max(0,1-y-height),y:x,width:height,height:width};
  if(turns===180)return {x:Math.max(0,1-x-width),y:Math.max(0,1-y-height),width,height};
  if(turns===270)return {x:y,y:Math.max(0,1-x-width),width:height,height:width};
  throw new RangeError('PDFの回転は90度単位で指定してください。');
}

export function fitPdfCrop(rectangles,padding=0.025){
  if(!rectangles.length)return {...pdfPageRect};
  let left=1,top=1,right=0,bottom=0;
  for(const {x,y,width,height} of rectangles){
    left=Math.min(left,x);
    top=Math.min(top,y);
    right=Math.max(right,x+width);
    bottom=Math.max(bottom,y+height);
  }
  const x=Math.max(0,left-padding),y=Math.max(0,top-padding);
  right=Math.min(1,right+padding);
  bottom=Math.min(1,bottom+padding);
  return {x,y,width:right-x,height:bottom-y};
}

export function mountClassroomPdf(host,{loadPdf,getSources,saveBinding,saveRectangles,onChange}){
  host.innerHTML=`
    <div class="classroom-pdf-loader classroom-pdf-load" data-pdf-load>
      <div data-pdf-source-rows></div>
    </div>
    <div class="classroom-pdf classroom-pdf-check" data-pdf-teacher>
      <div class="classroom-pdf-tools row">
        <label class="classroom-pdf-long-field">資料 <select data-pdf-source></select></label>
        <p class="classroom-pdf-selection" data-pdf-source-name></p>
        <label class="classroom-pdf-long-field">着目箇所 <select data-pdf-check-reference></select></label>
        <p class="classroom-pdf-selection" data-pdf-reference-name></p>
        <label data-pdf-page-control hidden>PDFページ <input type="number" min="1" step="1" data-pdf-page></label>
        <button type="button" data-tone="edit" data-pdf-action="bind" hidden></button>
      </div>
      <p role="status" data-pdf-status></p>
      <p role="status" data-pdf-render-status></p>
      <div data-pdf-render-error hidden>
        <button type="button" data-tone="secondary" data-pdf-retry>PDF描画を再試行する</button>
        <details><summary>描画エラーの詳細</summary><p data-pdf-render-details></p></details>
      </div>
      <details class="classroom-pdf-adjust" data-pdf-adjust hidden>
        <summary>ページ表示・マーキングの調整</summary>
        <div class="classroom-pdf-tools row" data-pdf-display hidden>
          <label data-pdf-region-control hidden>確認する枠 <select data-pdf-region></select></label>
          <button type="button" data-tone="secondary" data-pdf-action="whole" aria-pressed="false">ページ全体を表示</button>
          <button type="button" data-tone="secondary" data-pdf-action="rotate">右に90度回転</button>
          <label>表示倍率 <select data-pdf-zoom><option value="1">標準</option><option value="1.5">150%</option><option value="2">200%</option></select></label>
          <button type="button" data-tone="edit" data-pdf-action="edit" hidden aria-expanded="false">マーキング位置を編集</button>
        </div>
        <section class="classroom-pdf-editor" data-pdf-editor hidden></section>
      </details>
      <p role="status" data-pdf-message></p>
      <div data-pdf-check-stage>
        <div class="classroom-pdf-stage" data-pdf-stage hidden>
          <div class="classroom-pdf-sheet" data-pdf-sheet></div>
          <div class="classroom-pdf-snippets" data-pdf-snippets data-layout="auto" hidden></div>
        </div>
      </div>
    </div>
    <div class="classroom-pdf classroom-pdf-presentation" data-pdf-presentation hidden>
      <div class="classroom-pdf-tools classroom-pdf-projection-tools row" data-pdf-view hidden>
        <label>着目箇所 <select data-pdf-reference></select></label>
        <button type="button" data-tone="secondary" data-pdf-action="compare" aria-pressed="true" hidden>1か所に絞る</button>
        <button type="button" data-tone="secondary" data-pdf-action="stack" aria-pressed="false" hidden>上下に並べる</button>
      </div>
      <p role="status" data-pdf-present-status></p>
      <button type="button" data-tone="secondary" data-pdf-retry hidden>PDF描画を再試行する</button>
      <div data-pdf-present-stage></div>
    </div>`;

  const loading=host.querySelector('[data-pdf-load]');
  const preparation=host.querySelector('[data-pdf-teacher]');
  const presentation=host.querySelector('[data-pdf-presentation]');
  const document=host.ownerDocument;
  const by=selector=>preparation.querySelector(selector);
  const present=selector=>presentation.querySelector(selector);
  const status=by('[data-pdf-status]'), presentStatus=present('[data-pdf-present-status]');
  const renderStatus=by('[data-pdf-render-status]'), renderError=by('[data-pdf-render-error]');
  const renderDetails=by('[data-pdf-render-details]');
  const retryButton=by('[data-pdf-retry]'), presentRetry=present('[data-pdf-retry]');
  const message=by('[data-pdf-message]');
  const sourcePicker=by('[data-pdf-source]');
  const checkReference=by('[data-pdf-check-reference]'), referencePicker=present('[data-pdf-reference]');
  const regionPicker=by('[data-pdf-region]');
  const pagePicker=by('[data-pdf-page]'), editor=by('[data-pdf-editor]');
  const stage=by('[data-pdf-stage]'), sheet=by('[data-pdf-sheet]'), snippets=by('[data-pdf-snippets]');
  const checkStage=by('[data-pdf-check-stage]'), presentStage=present('[data-pdf-present-stage]');
  const bindButton=by('[data-pdf-action="bind"]'), editButton=by('[data-pdf-action="edit"]');
  const wholeButton=by('[data-pdf-action="whole"]'), compareButton=present('[data-pdf-action="compare"]');
  const stackButton=present('[data-pdf-action="stack"]');
  const sourceRows=loading.querySelector('[data-pdf-source-rows]');
  const files=new Map(), fileRequests=new Map(), fileErrors=new Map(), rows=new Map(), renderTasks=new Set();
  let references=[],choices=[],current,sourceId,page=1;
  let projecting=false,whole=false,compare=true,stacked=false,rotation=0,zoom=1,regionIndex=-1;
  let draft,drag,layer,activeCrop=pdfPageRect;
  let epoch=0,renderId=0;
  let renderBarrier=Promise.resolve(), failures=[],retrying=false;

  const sources=()=>getSources().filter(source=>!source.kind||source.kind==='problem'||source.kind==='original-example');
  const source=()=>sources().find(item=>item.id===sourceId);
  const file=()=>files.get(sourceId)?.pdf;
  const binding=()=>source()?.pdfBinding;
  const trusted=()=>pdfBindingMatches(binding(),file());
  const matchesCurrentPage=choice=>choice?.location?.documentId===sourceId&&choice?.location?.pdfPage===page;
  const validPage=(loaded,number)=>Boolean(loaded&&number>=1&&number<=loaded.numPages);
  const canShow=()=>validPage(file(),page);

  function summary(){
    return sources().map(item=>{
      const loaded=files.get(item.id);
      return {id:item.id,label:item.label,name:loaded?.name,pageCount:loaded?.pdf.numPages,
        matched:pdfBindingMatches(item.pdfBinding,loaded?.pdf),loading:fileRequests.has(item.id),failed:fileErrors.has(item.id)};
    });
  }

  function renderSourceRows(){
    const infos=summary();
    let index=0;
    for(const info of infos){
      let row=rows.get(info.id);
      if(!row){
        const element=document.createElement('div');
        element.className='classroom-pdf-source-row';
        element.innerHTML=`<label class="classroom-pdf-long-field" data-tone="select"><span></span>
          <input type="file" accept="application/pdf,.pdf" data-pdf-file></label>
          <p class="classroom-pdf-selection" data-pdf-file-state role="status"></p>`;
        const picker=element.querySelector('input');
        picker.onchange=()=>{
          const selection=picker.files[0];
          picker.value='';
          if(selection)void readPdf(info.id,selection);
        };
        row={element,label:element.querySelector('span'),state:element.querySelector('[data-pdf-file-state]')};
        rows.set(info.id,row);
      }
      row.label.textContent=info.label;
      const parts=[];
      if(info.name)parts.push(info.name+'（'+info.pageCount+'ページ）');
      if(info.loading)parts.push('読み込み中');
      else if(info.failed)parts.push('読み込めませんでした。'+fileErrors.get(info.id));
      else if(info.name)parts.push(info.matched?'同一版を確認済み':'読み込み済み。STEP 3で版を確認');
      else parts.push('未読み込み');
      row.state.textContent=parts.join(' ｜ ');
      if(sourceRows.children[index]!==row.element)sourceRows.insertBefore(row.element,sourceRows.children[index]||null);
      index++;
    }
    while(sourceRows.children.length>index)sourceRows.lastElementChild.remove();
  }

  function setChoices(){
    choices=references.flatMap(ref=>ref.locations.length
      ? ref.locations.map((location,index)=>({ref,location,index}))
      : [{ref,location:null,index:-1}]);
  }

  function selectOptions(control,items,value){
    control.replaceChildren(...items.map(([key,label])=>{
      const option=document.createElement('option');
      option.value=key;
      option.textContent=label;
      return option;
    }));
    control.value=value;
  }

  function referenceLabel(choice){
    const {ref,location}=choice;
    return [ref.markers?.join('・'),ref.cue,location?.bookPage&&'冊子 '+location.bookPage,
      location?.pdfPage&&'PDF '+location.pdfPage+'ページ'].filter(Boolean).join(' ｜ ');
  }

  function locationOnPage(){
    if(matchesCurrentPage(current))return current;
    return choices.find(choice=>choice.ref===current?.ref&&matchesCurrentPage(choice));
  }

  function currentRects(){
    if(draft)return draft.rects;
    return locationOnPage()?.location.rects||[];
  }

  function selectChoice(choice,preserveSource=false){
    const previousSource=sourceId;
    current=choice;
    if(!preserveSource)sourceId=choice?.location?.documentId||sourceId||sources()[0]?.id;
    page=choice?.location?.documentId===sourceId?choice?.location?.pdfPage||1:1;
    if(previousSource!==sourceId)rotation=0;
    draft=undefined;
    regionIndex=-1;
    whole=false;
  }

  function knownLocation(choice){
    const location=choice?.location;
    if(!location)return false;
    const item=sources().find(source=>source.id===location.documentId);
    const loaded=files.get(location.documentId)?.pdf;
    return validPage(loaded,location.pdfPage)&&pdfBindingMatches(item?.pdfBinding,loaded);
  }

  function comparedChoices(){
    if(!knownLocation(current)||!current.location.rects?.length)return [];
    return [current,...choices.filter(choice=>choice!==current&&choice.location?.rects?.length&&knownLocation(choice))].slice(0,2);
  }

  function syncControls(){
    const available=sources();
    renderSourceRows();
    const loaded=file(), matched=trusted(), regions=currentRects();
    const hasPage=canShow();
    loading.hidden=!available.length;
    preparation.hidden=projecting||!available.length;
    presentation.hidden=!projecting||!choices.length||!available.length;
    present('[data-pdf-view]').hidden=choices.length<2;
    by('[data-pdf-adjust]').hidden=!hasPage;
    by('[data-pdf-display]').hidden=!hasPage;
    by('[data-pdf-page-control]').hidden=!loaded;
    by('[data-pdf-region-control]').hidden=whole||!matched||regions.length<2||Boolean(draft);
    bindButton.hidden=!loaded||matched;
    bindButton.textContent=binding()?'新しい版として設定':'参照資料の版を確認';
    editButton.hidden=!matched||!hasPage||!current;
    editButton.setAttribute('aria-expanded',String(Boolean(draft)));
    editButton.textContent=draft?'位置の編集を終了':'マーキング位置を編集';
    wholeButton.disabled=!matched||!hasPage||!regions.length||Boolean(draft);
    wholeButton.setAttribute('aria-pressed',String(whole||!regions.length||Boolean(draft)));
    wholeButton.textContent=whole&&regions.length?'着目箇所を拡大':'ページ全体を表示';
    by('[data-pdf-action="rotate"]').disabled=!hasPage;
    by('[data-pdf-zoom]').disabled=!hasPage;
    by('[data-pdf-zoom]').value=String(zoom);
    compareButton.hidden=comparedChoices().length<2;
    compareButton.setAttribute('aria-pressed',String(compare));
    compareButton.textContent=compare?'1か所に絞る':'2か所を並べる';
    stackButton.hidden=compareButton.hidden||!compare;
    stackButton.setAttribute('aria-pressed',String(stacked));
    stackButton.textContent=stacked?'自動で並べる':'上下に並べる';
    snippets.dataset.layout=stacked?'stack':'auto';
    selectOptions(sourcePicker,available.map(({id,label})=>[id,label]),sourceId||'');
    by('[data-pdf-source-name]').textContent=source()?.label||'';
    const choiceIndex=String(choices.indexOf(current));
    selectOptions(checkReference,choices.map((choice,index)=>[String(index),referenceLabel(choice)]),choiceIndex);
    selectOptions(referencePicker,choices.map((choice,index)=>[String(index),projectionReferenceLabel(choice,index)]),choiceIndex);
    by('[data-pdf-reference-name]').textContent=current?referenceLabel(current):'';
    selectOptions(regionPicker,[['-1','すべての枠'],...regions.map((_,index)=>[String(index),'枠 '+(index+1)])],String(regionIndex));
    pagePicker.max=String(loaded?.numPages||1);
    pagePicker.value=String(page);
    if(!loaded)status.textContent='PDFは未読み込みです。参照メモで進められます。';
    else if(!matched)status.textContent=binding()
      ?'設定した版と一致しないため、参照枠を保留しています。'
      :'資料の版を確認するまで、参照枠を保留しています。';
    else if(!hasPage)status.textContent='PDFページを確認してください。参照メモは引き続き使えます。';
    else status.textContent='同一版を確認済み ｜ PDF '+page+' / '+loaded.numPages+' ページ';
    const target=projecting?presentStage:checkStage;
    if(stage.parentNode!==target)target.append(stage);
    sheet.hidden=projecting;
    snippets.hidden=!projecting;
    renderEditor();
  }

  function projectionReferenceLabel(choice,index){
    const {ref,location}=choice;
    const cue=Array.from(ref.cue).slice(0,44).join('');
    const prefix=ref.markers?.length?ref.markers.join('・'):'着目 '+(index+1);
    return [prefix,location?.bookPage&&'冊子 '+location.bookPage,cue].filter(Boolean).join(' ｜ ');
  }

  function cancelRendering(){
    renderId++;
    const cancelled=[];
    for(const task of renderTasks){
      try{
        task.cancel();
        cancelled.push(task.promise);
      }catch{
        // A failed cancellation must not block the new request's independent canvas.
      }
    }
    if(cancelled.length)renderBarrier=Promise.allSettled([renderBarrier,...cancelled]);
    renderTasks.clear();
    layer=undefined;
    drag=undefined;
    stage.hidden=true;
    sheet.replaceChildren();
    snippets.replaceChildren();
  }

  function errorMessage(error){
    const name=typeof error?.name==='string'?error.name:'Error';
    const message=typeof error?.message==='string'?error.message:String(error);
    return (name+' ｜ '+message).replace(/\s+/g,' ').slice(0,600);
  }

  function renderNotice(text='',errors=[]){
    failures=errors;
    renderStatus.textContent=text;
    if(projecting)presentStatus.textContent=text;
    renderError.hidden=!errors.length;
    presentRetry.hidden=!projecting||!errors.length;
    retryButton.disabled=presentRetry.disabled=retrying;
    renderDetails.textContent=errors.map(({page,error})=>'PDF '+page+'ページ ｜ '+errorMessage(error)).join(' ／ ');
  }

  async function drawInto(target,loaded,number,{angle=0,magnification=1,crop=pdfPageRect}={},request=renderId){
    const pdfPage=await loaded.document.getPage(number);
    if(request!==renderId)return;
    const rotation=(((pdfPage.rotate||0)+angle)%360+360)%360;
    const unit=pdfPage.getViewport({scale:1,rotation});
    if(![unit.width,unit.height].every(size=>Number.isFinite(size)&&size>0)){
      throw Error('PDFページの寸法が無効です。');
    }
    const {x,y,width,height}=crop;
    const layoutWidth=(projecting?presentation:preparation).clientWidth||800;
    const side=Math.max(450,Math.min(layoutWidth,1200))*magnification;
    const scale=Math.min(side*Math.min(globalThis.devicePixelRatio||1,2)/(unit.width*width),
      2400/(unit.height*height),2400/(unit.width*width),12);
    const view=pdfPage.getViewport({scale,rotation});
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.ceil(view.width*width));
    canvas.height=Math.max(1,Math.ceil(view.height*height));
    canvas.setAttribute('aria-label','問題PDF');
    canvas.style.width='100%';
    if(!canvas.getContext('2d',{alpha:false,willReadFrequently:true})){
      throw Error('Canvasの2Dコンテキストを取得できません。');
    }
    const task=pdfPage.render({canvas,viewport:view,transform:[1,0,0,1,-view.width*x,-view.height*y]});
    renderTasks.add(task);
    try{await task.promise;}finally{renderTasks.delete(task);}
    if(request!==renderId)return;
    const overlayLayer=document.createElement('div');
    overlayLayer.className='classroom-pdf-layer';
    overlayLayer.setAttribute('aria-hidden','true');
    target.style.width=magnification*100+'%';
    target.style.maxWidth=magnification>1?'none':'100%';
    target.replaceChildren(canvas,overlayLayer);
    return overlayLayer;
  }

  async function drawSnippet(choice,request){
    const {ref,location}=choice;
    const figure=document.createElement('figure');
    figure.className='classroom-pdf-snippet';
    const target=document.createElement('div');
    target.className='classroom-pdf-sheet';
    figure.append(target);
    if(ref.markers?.length||location.bookPage){
      const caption=document.createElement('figcaption');
      caption.className='classroom-pdf-caption';
      for(const [index,marker] of (ref.markers||[]).entries()){
        const label=document.createElement('strong');
        label.className='classroom-marker';
        label.dataset.tone=ref.markerTones?.[index]??ref.tone??0;
        label.textContent=marker;
        caption.append(label);
      }
      if(location.bookPage){
        const pageLabel=document.createElement('span');
        pageLabel.className='classroom-pdf-caption-page';
        pageLabel.textContent='冊子 '+location.bookPage;
        caption.append(pageLabel);
      }
      figure.append(caption);
    }
    const rects=location.rects||[],crop=fitPdfCrop(rects);
    const marks=await drawInto(target,files.get(location.documentId).pdf,location.pdfPage,{crop},request);
    if(!marks)return;
    rects.forEach(rect=>overlay(marks,crop,rect,'active',ref.tone));
    return figure;
  }

  async function drawPage(){
    cancelRendering();
    const request=renderId;
    if(projecting?!knownLocation(current):!canShow()){
      renderNotice(projecting?'該当するPDFを表示できません。':'');
      return;
    }
    renderNotice('PDFを描画中です。');
    await renderBarrier;
    if(request!==renderId)return;
    if(projecting){
      const compared=compare?comparedChoices():[];
      const selected=compared.length>1?compared:[current];
      const figures=[],errors=[];
      for(const choice of selected){
        try{
          const figure=await drawSnippet(choice,request);
          if(figure)figures.push(figure);
        }catch(error){
          errors.push({id:choice.location.documentId,page:choice.location.pdfPage,error});
        }
        if(request!==renderId)return;
      }
      snippets.dataset.count=String(figures.length);
      snippets.replaceChildren(...figures);
      stage.hidden=!figures.length;
      renderNotice(errors.length?(figures.length?'一部のPDFを描画できませんでした。':'PDFを描画できませんでした。'):'',errors);
      return;
    }
    try{
      const regions=currentRects();
      const cropRects=regionIndex===-1?regions:[regions[regionIndex]].filter(Boolean);
      const crop=trusted()&&!whole&&!draft?fitPdfCrop(cropRects.map(rect=>rotatePdfRect(rect,rotation))):pdfPageRect;
      const preparedLayer=await drawInto(sheet,file(),page,{angle:rotation,magnification:zoom,crop},request);
      if(request!==renderId||!preparedLayer)return;
      layer=preparedLayer;
      activeCrop=crop;
      sheet.style.touchAction=draft?'none':'';
      stage.hidden=false;
      drawRects();
      renderNotice('PDFを描画しました。');
    }catch(error){
      if(request===renderId)renderNotice('PDFを描画できません。参照メモで進めてください。',[{id:sourceId,page,error}]);
    }
  }

  async function retryRendering(){
    if(retrying||!failures.length)return;
    const request=renderId;
    const retries=[...new Map(failures.map(entry=>[entry.id,entry])).values()];
    const errors=failures;
    retrying=true;
    renderNotice('保存済みのPDFで描画を再試行しています。',errors);
    const reopened=await Promise.all(retries.map(async entry=>{
      const original=files.get(entry.id);
      if(!original?.pdf.reopen)return null;
      try{
        const pdf=await original.pdf.reopen();
        if(pdf.sha256!==original.pdf.sha256||pdf.numPages!==original.pdf.numPages){
          disposePdf(pdf);
          throw Error('選択済みPDFの指紋またはページ数が変わりました。');
        }
        return {original,pdf,id:entry.id};
      }catch(error){
        return {...entry,error};
      }
    }));
    retrying=false;
    for(const replacement of reopened){
      if(!replacement?.pdf)continue;
      if(request!==renderId||files.get(replacement.id)!==replacement.original){
        disposePdf(replacement.pdf);
        continue;
      }
      files.set(replacement.id,{...replacement.original,pdf:replacement.pdf});
      disposePdf(replacement.original.pdf);
    }
    if(request!==renderId){retryButton.disabled=presentRetry.disabled=false;return;}
    const retryErrors=reopened.filter(result=>result?.error);
    if(retryErrors.length){
      renderNotice('PDFの再読み込みに失敗しました。',retryErrors);
      return;
    }
    redraw();
  }

  function overlay(layer,crop,rect,kind,tone){
    const {x,y,width,height}=crop;
    if(rect.x>=x+width||rect.y>=y+height||rect.x+rect.width<=x||rect.y+rect.height<=y)return;
    const mark=document.createElement('span');
    mark.className='classroom-pdf-rect';
    mark.dataset.kind=kind;
    if(tone!==undefined)mark.dataset.tone=tone;
    mark.style.left=(rect.x-x)*100/width+'%';
    mark.style.top=(rect.y-y)*100/height+'%';
    mark.style.width=rect.width*100/width+'%';
    mark.style.height=rect.height*100/height+'%';
    layer.append(mark);
  }

  function drawRects(){
    if(!layer)return;
    layer.replaceChildren();
    if(!trusted())return;
    const mark=(rect,kind,tone)=>overlay(layer,activeCrop,rect,kind,tone);
    for(const choice of choices.filter(item=>item.location?.documentId===sourceId&&item.location.pdfPage===page)){
      if(draft&&choice.ref===current.ref&&choice.index===draft.index)continue;
      const kind=choice===current?'active':'related';
      (choice.location.rects||[]).forEach(rect=>mark(rotatePdfRect(rect,rotation),kind,choice.ref.tone));
    }
    draft?.rects.forEach((rect,index)=>mark(rotatePdfRect(rect,rotation),index===draft.selected?'active':'related'));
    if(drag?.rect)mark(drag.rect,'active');
  }

  function redraw(){
    syncControls();
    void drawPage();
  }

  function startEdit(){
    const existing=locationOnPage()||(current.location?.documentId===sourceId&&!current.location.pdfPage?current:null);
    draft={index:existing?.index??-1,bookPage:existing?.location.bookPage||'',rects:(existing?.location.rects||[]).slice(),selected:0};
    redraw();
  }

  function renderEditor(){
    editor.hidden=projecting||!draft;
    if(editor.hidden){editor.replaceChildren();return;}
    editor.innerHTML=`<h5>参照位置を編集</h5>
      <p>ページ上をドラッグして枠を追加できます。座標入力では回転前のページの左上を原点とした0〜1の値を使います。</p>
      <label>冊子のページ番号 <input data-pdf-book maxlength="120"></label>
      <div class="row"><label>調整する枠 <select data-pdf-rect></select></label>
        <button type="button" data-tone="danger" data-pdf-action="remove">選択した枠を削除</button></div>
      <div class="classroom-pdf-coordinates row">${[['x','左'],['y','上'],['width','幅'],['height','高さ']].map(([key,label])=>
        `<label>${label} <input type="number" min="0" max="1" step="any" data-pdf-value="${key}"></label>`).join('')}</div>
      <div class="row"><button type="button" data-tone="edit" data-pdf-action="adjust">座標を適用</button>
        <button type="button" data-tone="save" data-pdf-action="save">ページと位置を保存</button></div>`;
    by('[data-pdf-book]').value=draft.bookPage;
    selectOptions(by('[data-pdf-rect]'),draft.rects.map((_,index)=>[String(index),'枠 '+(index+1)]),String(draft.selected));
    by('[data-pdf-action="remove"]').disabled=!draft.rects.length;
    for(const input of editor.querySelectorAll('[data-pdf-value]'))input.value=draft.rects[draft.selected]?.[input.dataset.pdfValue]??'';
  }

  function fail(error){
    message.textContent=error instanceof Error?error.message:'PDFの編集を完了できませんでした。';
  }

  function applyCoordinates(){
    const rect=roundPdfRect(Object.fromEntries([...editor.querySelectorAll('[data-pdf-value]')].map(input=>[input.dataset.pdfValue,input.valueAsNumber])));
    if(!rect)throw new Error('幅・高さを正の値にして、枠の右端・下端を1以内にしてください。');
    draft.rects[draft.selected]=rect;
    renderEditor();
    drawRects();
  }

  function savePosition(){
    const {index,bookPage,rects}=draft;
    const location={documentId:sourceId,pdfPage:page};
    if(bookPage.trim())location.bookPage=bookPage.trim();
    if(rects.length)location.rects=rects;
    const anchorId=current.ref.anchorId;
    saveRectangles(anchorId,index,location);
    references=references.map(ref=>{
      if(ref.anchorId!==anchorId)return ref;
      const locations=ref.locations.slice();
      if(index===-1)locations.push(location);else locations[index]=location;
      return {...ref,locations};
    });
    setChoices();
    current=choices.find(choice=>choice.location===location);
    draft=undefined;
    regionIndex=-1;
    whole=false;
    message.textContent='参照位置を反映しました。授業用JSONに書き出せます。';
    redraw();
    onChange?.();
  }

  function bind(){
    const replace=Boolean(binding());
    if(!globalThis.confirm(replace
      ?'新しい版として設定しますか。旧版の枠を外し、このPDFで参照位置を設定し直します。'
      :'このPDFが参照先の版と一致し、冊子番号と位置を照合しましたか。PDFに存在しないページ番号とその枠は解除します。'))return;
    saveBinding(sourceId,{sha256:file().sha256,pageCount:file().numPages},{replace});
    const previous=current, maxPage=file().numPages;
    references=references.map(ref=>({...ref,locations:ref.locations.map(location=>{
      if(location.documentId!==sourceId)return location;
      const updated={...location};
      if(replace||updated.pdfPage>maxPage)delete updated.rects;
      if(updated.pdfPage>maxPage)delete updated.pdfPage;
      return updated;
    })}));
    setChoices();
    current=choices.find(choice=>choice.ref.anchorId===previous?.ref.anchorId&&choice.index===previous.index)||choices[0];
    page=Math.min(page,maxPage);
    message.textContent='PDFの版を設定しました。';
    redraw();
    onChange?.();
  }

  function point(event){
    const bounds=layer.getBoundingClientRect();
    const unit=value=>Math.max(0,Math.min(1,value));
    return {x:unit((event.clientX-bounds.left)/bounds.width),y:unit((event.clientY-bounds.top)/bounds.height)};
  }

  sheet.onpointerdown=event=>{
    if(!draft||!layer||!event.isPrimary||event.button!==0)return;
    drag={id:event.pointerId,start:point(event)};
    sheet.setPointerCapture(event.pointerId);
  };
  sheet.onpointermove=event=>{
    if(drag?.id!==event.pointerId)return;
    const end=point(event),start=drag.start;
    drag.rect={x:Math.min(start.x,end.x),y:Math.min(start.y,end.y),width:Math.abs(start.x-end.x),height:Math.abs(start.y-end.y)};
    drawRects();
  };
  sheet.onpointerup=event=>{
    if(drag?.id!==event.pointerId)return;
    sheet.onpointermove(event);
    const rect=roundPdfRect(rotatePdfRect(drag.rect,-rotation));
    drag=undefined;
    if(rect&&rect.width>=0.005&&rect.height>=0.005){
      draft.selected=draft.rects.length;
      draft.rects.push(rect);
      renderEditor();
    }
    drawRects();
  };
  sheet.onpointercancel=()=>{drag=undefined;drawRects();};

  sourcePicker.onchange=()=>{
    sourceId=sourcePicker.value;
    rotation=0;
    selectChoice(choices.find(choice=>choice.location?.documentId===sourceId)||current,true);
    redraw();
  };
  const chooseReference=event=>{selectChoice(choices[Number(event.target.value)]);redraw();};
  checkReference.onchange=referencePicker.onchange=chooseReference;
  regionPicker.onchange=()=>{regionIndex=Number(regionPicker.value);redraw();};
  by('[data-pdf-zoom]').onchange=event=>{zoom=Number(event.target.value);redraw();};
  pagePicker.onchange=()=>{
    if(!Number.isInteger(pagePicker.valueAsNumber)||!pagePicker.checkValidity()){pagePicker.value=String(page);return;}
    page=pagePicker.valueAsNumber;
    whole=true;
    draft=undefined;
    regionIndex=-1;
    redraw();
  };
  editor.oninput=event=>{if(event.target.matches('[data-pdf-book]'))draft.bookPage=event.target.value;};
  editor.onchange=event=>{
    if(!event.target.matches('[data-pdf-rect]'))return;
    draft.selected=Number(event.target.value);
    renderEditor();
    drawRects();
  };

  const disposePdf=pdf=>{if(pdf?.dispose)void Promise.resolve().then(()=>pdf.dispose()).catch(()=>{});};
  async function readPdf(id,selection){
    const request=Symbol(),session=epoch;
    fileRequests.set(id,request);
    fileErrors.delete(id);
    renderSourceRows();
    onChange?.();
    try{
      const pdf=await loadPdf(selection);
      if(session!==epoch||fileRequests.get(id)!==request){disposePdf(pdf);return;}
      cancelRendering();
      disposePdf(files.get(id)?.pdf);
      files.set(id,{pdf,name:selection.name||'問題PDF'});
      if(id===sourceId)draft=undefined;
    }catch(error){
      if(session!==epoch||fileRequests.get(id)!==request)return;
      fileErrors.set(id,error instanceof Error?error.message:'PDFを読み込めませんでした。');
    }
    if(session===epoch&&fileRequests.get(id)===request){
      fileRequests.delete(id);
      redraw();
      onChange?.();
    }
  }

  preparation.onclick=event=>{
    const button=event.target.closest('button[data-pdf-action]');
    if(!button||button.disabled)return;
    message.textContent='';
    try{
      switch(button.dataset.pdfAction){
        case 'bind': if(!projecting&&file()&&!trusted())bind();break;
        case 'edit':
          if(projecting||!trusted())break;
          if(draft){draft=undefined;redraw();}else startEdit();
          break;
        case 'whole': whole=!whole;redraw();break;
        case 'rotate': rotation=(rotation+90)%360;redraw();break;
        case 'remove':
          if(projecting||!draft)break;
          draft.rects.splice(draft.selected,1);
          draft.selected=Math.max(0,Math.min(draft.selected,draft.rects.length-1));
          renderEditor();
          drawRects();
          break;
        case 'adjust': if(!projecting&&draft)applyCoordinates();break;
        case 'save': if(!projecting&&draft)savePosition();break;
      }
    }catch(error){fail(error);}
  };
  compareButton.onclick=()=>{compare=!compare;redraw();};
  stackButton.onclick=()=>{stacked=!stacked;syncControls();};
  retryButton.onclick=presentRetry.onclick=()=>{void retryRendering();};

  return {
    place({load,check,view}){
      if(load&&loading.parentNode!==load)load.append(loading);
      if(check&&preparation.parentNode!==check)check.append(preparation);
      const target=view||host;
      if(presentation.parentNode!==target)target.append(presentation);
    },
    summary,
    show(nextReferences,selected,nextProjecting=false){
      const prior=current;
      const unchanged=JSON.stringify(references)===JSON.stringify(nextReferences);
      const enteringProjection=!projecting&&nextProjecting;
      references=nextReferences;
      projecting=nextProjecting;
      setChoices();
      const anchorId=selected||(unchanged&&prior?.ref.anchorId);
      const preferred=choices.filter(choice=>choice.ref.anchorId===anchorId);
      const wanted=(unchanged&&preferred.find(choice=>choice.index===prior?.index))
        ||(projecting&&(preferred.find(knownLocation)||choices.find(knownLocation)))||preferred[0]||choices[0];
      if(enteringProjection||!unchanged||wanted?.ref.anchorId!==prior?.ref.anchorId||wanted?.index!==prior?.index)selectChoice(wanted);
      else current=wanted;
      if(projecting)draft=undefined;
      redraw();
    },
    reset(){
      epoch++;
      cancelRendering();
      renderNotice();
      for(const {pdf} of files.values())disposePdf(pdf);
      files.clear();
      fileRequests.clear();
      fileErrors.clear();
      rows.clear();
      sourceRows.replaceChildren();
      references=[];
      choices=[];
      current=sourceId=draft=undefined;
      page=zoom=1;
      rotation=0;
      regionIndex=-1;
      projecting=whole=false;
      compare=true;
      stacked=false;
      message.textContent='';
      loading.hidden=preparation.hidden=presentation.hidden=true;
    }
  };
}
