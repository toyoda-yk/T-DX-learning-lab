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

export function mountClassroomPdf(host,{loadPdf,getSources,saveBinding,saveRectangles,exportJson}){
  host.classList.add('classroom-pdf');
  host.innerHTML=`
    <h4>PDF資料</h4>
    <details class="classroom-pdf-preparation" data-pdf-teacher>
      <summary>授業準備 · PDFの読み込み・位置編集</summary>
      <div class="classroom-pdf-tools row">
        <label class="classroom-pdf-long-field">資料 <select data-pdf-source aria-describedby="classroom-pdf-source-name"></select></label>
        <p id="classroom-pdf-source-name" class="classroom-pdf-selection" data-pdf-source-name></p>
        <label class="classroom-pdf-long-field">端末のPDFを選ぶ <input type="file" accept="application/pdf,.pdf" data-pdf-file></label>
        <label data-pdf-page-control hidden>PDFページ <input type="number" min="1" step="1" data-pdf-page></label>
        <button type="button" data-pdf-action="bind" hidden></button>
        <button type="button" data-pdf-action="edit" hidden aria-expanded="false">参照位置を編集</button>
        <button type="button" data-pdf-action="export">授業用JSONを書き出す</button>
      </div>
      <p role="status" data-pdf-message></p>
      <section class="classroom-pdf-editor" data-pdf-editor hidden></section>
    </details>
    <p role="status" data-pdf-status></p>
    <div class="classroom-pdf-tools row" data-pdf-view hidden>
      <label class="classroom-pdf-long-field">着目箇所 <select data-pdf-reference aria-describedby="classroom-pdf-reference-name"></select></label>
      <p id="classroom-pdf-reference-name" class="classroom-pdf-selection" data-pdf-reference-name></p>
      <div class="classroom-pdf-tools classroom-pdf-display" data-pdf-display hidden>
      <label data-pdf-region-control hidden>表示する範囲 <select data-pdf-region></select></label>
      <button type="button" data-pdf-action="whole" aria-pressed="false">ページ全体を表示</button>
      <button type="button" data-pdf-action="wide" aria-pressed="false">PDFを全幅表示</button>
      <button type="button" data-pdf-action="rotate">右に90度回転</button>
      <label>表示倍率 <select data-pdf-zoom><option value="1">標準</option><option value="1.5">150%</option><option value="2">200%</option></select></label>
      </div>
    </div>
    <div class="classroom-pdf-stage" data-pdf-stage hidden>
      <div class="classroom-pdf-sheet" data-pdf-sheet></div>
    </div>`;

  const document=host.ownerDocument;
  const by=selector=>host.querySelector(selector);
  const status=by('[data-pdf-status]'), message=by('[data-pdf-message]');
  const sourcePicker=by('[data-pdf-source]'), filePicker=by('[data-pdf-file]');
  const referencePicker=by('[data-pdf-reference]'), regionPicker=by('[data-pdf-region]');
  const pagePicker=by('[data-pdf-page]'), editor=by('[data-pdf-editor]');
  const stage=by('[data-pdf-stage]'), sheet=by('[data-pdf-sheet]');
  const bindButton=by('[data-pdf-action="bind"]'), editButton=by('[data-pdf-action="edit"]');
  const wholeButton=by('[data-pdf-action="whole"]');
  const files=new Map(), fileRequests=new Map();
  let references=[],choices=[],current,sourceId,page=1;
  let projecting=false,whole=false,wide=false,rotation=0,zoom=1,regionIndex=-1;
  let draft,drag,layer,activeCrop=pdfPageRect;
  let epoch=0,renderId=0,renderTask;

  const sources=()=>getSources().filter(source=>!source.kind||source.kind==='problem'||source.kind==='original-example');
  const source=()=>sources().find(item=>item.id===sourceId);
  const file=()=>files.get(sourceId);
  const binding=()=>source()?.pdfBinding;
  const trusted=()=>pdfBindingMatches(binding(),file());
  const matchesCurrentPage=choice=>choice?.location?.documentId===sourceId&&choice?.location?.pdfPage===page;
  const canShow=()=>Boolean(file()&&page>=1&&page<=file().numPages&&(!projecting||(trusted()&&matchesCurrentPage(current))));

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

  function syncControls(){
    const loaded=file(), matched=trusted(), regions=currentRects();
    const hasPage=canShow();
    host.hidden=!references.length||!sources().length;
    by('[data-pdf-teacher]').hidden=projecting;
    if(projecting)by('[data-pdf-teacher]').open=false;
    by('[data-pdf-view]').hidden=!loaded&&choices.length<2;
    by('[data-pdf-display]').hidden=!hasPage;
    by('[data-pdf-page-control]').hidden=projecting||!loaded;
    by('[data-pdf-region-control]').hidden=whole||!matched||regions.length<2||Boolean(draft);
    bindButton.hidden=!loaded||matched;
    bindButton.textContent=binding()?'新しい版として設定':'参照資料の版を確認';
    editButton.hidden=!loaded||!matched||!hasPage||!current;
    editButton.setAttribute('aria-expanded',String(Boolean(draft)));
    editButton.textContent=draft?'位置の編集を終了':'参照位置を編集';
    wholeButton.disabled=!matched||!hasPage||!regions.length||Boolean(draft);
    wholeButton.setAttribute('aria-pressed',String(whole||!regions.length||Boolean(draft)));
    wholeButton.textContent=whole&&regions.length?'着目箇所を拡大':'ページ全体を表示';
    const wideButton=by('[data-pdf-action="wide"]');
    wideButton.disabled=!hasPage&&!wide;
    wideButton.setAttribute('aria-pressed',String(wide));
    wideButton.textContent=wide?'通常の幅で表示':'PDFを全幅表示';
    host.classList.toggle('classroom-pdf-wide',wide);
    by('[data-pdf-action="rotate"]').disabled=!hasPage;
    by('[data-pdf-zoom]').disabled=!hasPage;
    by('[data-pdf-zoom]').value=String(zoom);
    selectOptions(sourcePicker,sources().map(({id,label})=>[id,label]),sourceId||'');
    by('[data-pdf-source-name]').textContent=source()?.label||'';
    selectOptions(referencePicker,choices.map((choice,index)=>[String(index),referenceLabel(choice)]),String(choices.indexOf(current)));
    by('[data-pdf-reference-name]').textContent=current?referenceLabel(current):'';
    selectOptions(regionPicker,[['-1','すべての枠'],...regions.map((_,index)=>[String(index),'枠 '+(index+1)])],String(regionIndex));
    pagePicker.max=String(loaded?.numPages||1);
    pagePicker.value=String(page);
    if(!loaded)status.textContent='PDFを使わず参照メモで進められます。';
    else if(!matched)status.textContent=binding()
      ?'設定した版と一致しないため、参照枠を保留しています。'
      :'資料の版を確認するまで、参照枠を保留しています。';
    else if(!hasPage)status.textContent='PDFページを確認してください。参照メモは引き続き使えます。';
    else status.textContent='PDF '+page+' / '+loaded.numPages+' ページ';
    renderEditor();
  }

  function cancelRendering(){
    renderId++;
    renderTask?.cancel();
    renderTask=undefined;
    layer=undefined;
    drag=undefined;
    stage.hidden=true;
    sheet.replaceChildren();
  }

  async function drawPage(){
    cancelRendering();
    if(!canShow())return;
    const request=renderId;
    const loaded=file();
    try{
      const pdfPage=await loaded.document.getPage(page);
      if(request!==renderId)return;
      const angle=(((pdfPage.rotate||0)+rotation)%360+360)%360;
      const unit=pdfPage.getViewport({scale:1,rotation:angle});
      const regions=currentRects();
      const cropRects=regionIndex===-1?regions:[regions[regionIndex]].filter(Boolean);
      activeCrop=trusted()&&!whole&&!draft?fitPdfCrop(cropRects.map(rect=>rotatePdfRect(rect,rotation))):pdfPageRect;
      const {x,y,width,height}=activeCrop;
      const side=Math.max(450,Math.min(host.clientWidth||800,1200))*zoom;
      const scale=Math.min(side*Math.min(globalThis.devicePixelRatio||1,2)/(unit.width*width),
        2400/(unit.height*height),2400/(unit.width*width),12);
      const view=pdfPage.getViewport({scale,rotation:angle});
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.ceil(view.width*width));
      canvas.height=Math.max(1,Math.ceil(view.height*height));
      canvas.setAttribute('aria-label','PDF '+page+' ページ');
      canvas.style.cssText='display:block;width:100%;height:auto';
      renderTask=pdfPage.render({canvas,viewport:view,transform:[1,0,0,1,-view.width*x,-view.height*y]});
      await renderTask.promise;
      if(request!==renderId)return;
      renderTask=undefined;
      layer=document.createElement('div');
      layer.className='classroom-pdf-layer';
      layer.style.cssText='position:absolute;inset:0;overflow:hidden';
      layer.setAttribute('aria-hidden','true');
      sheet.style.position='relative';
      sheet.style.width=zoom*100+'%';
      sheet.style.maxWidth=zoom>1?'none':'100%';
      sheet.style.touchAction=draft?'none':'';
      sheet.replaceChildren(canvas,layer);
      stage.hidden=false;
      drawRects();
    }catch{
      if(request===renderId)status.textContent='PDFを描画できません。参照メモで進めてください。';
    }
  }

  function overlay(rect,label,kind,tone){
    const {x,y,width,height}=activeCrop;
    if(rect.x>=x+width||rect.y>=y+height||rect.x+rect.width<=x||rect.y+rect.height<=y)return;
    const mark=document.createElement('span');
    mark.className='classroom-pdf-rect';
    mark.dataset.kind=kind;
    if(tone!==undefined)mark.dataset.tone=tone;
    mark.style.left=(rect.x-x)*100/width+'%';
    mark.style.top=(rect.y-y)*100/height+'%';
    mark.style.width=rect.width*100/width+'%';
    mark.style.height=rect.height*100/height+'%';
    const tag=document.createElement('b');
    tag.textContent=label;
    mark.append(tag);
    layer.append(mark);
  }

  function drawRects(){
    if(!layer)return;
    layer.replaceChildren();
    if(!trusted())return;
    for(const choice of choices.filter(item=>item.location?.documentId===sourceId&&item.location.pdfPage===page)){
      if(draft&&choice.ref===current.ref&&choice.index===draft.index)continue;
      const kind=choice===current?'active':'related';
      (choice.location.rects||[]).forEach((rect,index)=>
        overlay(rotatePdfRect(rect,rotation),choice.ref.markers?.join('・')||String(index+1),kind,choice.ref.tone));
    }
    draft?.rects.forEach((rect,index)=>overlay(rotatePdfRect(rect,rotation),String(index+1),index===draft.selected?'active':'related'));
    if(drag?.rect)overlay(drag.rect,'新しい枠','active');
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
        <button type="button" data-pdf-action="remove">選択した枠を削除</button></div>
      <div class="classroom-pdf-coordinates row">${[['x','左'],['y','上'],['width','幅'],['height','高さ']].map(([key,label])=>
        `<label>${label} <input type="number" min="0" max="1" step="any" data-pdf-value="${key}"></label>`).join('')}</div>
      <div class="row"><button type="button" data-pdf-action="adjust">座標を適用</button>
        <button type="button" data-pdf-action="save">ページと位置を保存</button></div>`;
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
  referencePicker.onchange=()=>{selectChoice(choices[Number(referencePicker.value)]);redraw();};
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
  filePicker.onchange=async()=>{
    const selection=filePicker.files[0],id=sourceId;
    filePicker.value='';
    if(!selection||!id)return;
    const request=Symbol(),session=epoch;
    fileRequests.set(id,request);
    message.textContent='PDFを開いています。';
    try{
      const pdf=await loadPdf(selection);
      if(session!==epoch||fileRequests.get(id)!==request){disposePdf(pdf);return;}
      if(id===sourceId)cancelRendering();
      disposePdf(files.get(id));
      files.set(id,pdf);
      message.textContent='PDFを読み込みました。';
      if(id===sourceId){draft=undefined;redraw();}
    }catch(error){
      if(session===epoch&&fileRequests.get(id)===request)fail(error);
    }
  };

  host.onclick=event=>{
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
        case 'wide': wide=!wide;redraw();break;
        case 'rotate': rotation=(rotation+90)%360;redraw();break;
        case 'export': if(!projecting)exportJson();break;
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

  return {
    show(nextReferences,selected,nextProjecting=false){
      const prior=current;
      const unchanged=JSON.stringify(references)===JSON.stringify(nextReferences);
      const enteringProjection=!projecting&&nextProjecting;
      references=nextReferences;
      projecting=nextProjecting;
      setChoices();
      const anchorId=selected||(unchanged&&prior?.ref.anchorId);
      const wanted=choices.find(choice=>choice.ref.anchorId===anchorId&&choice.index===prior?.index&&unchanged)
        ||choices.find(choice=>choice.ref.anchorId===anchorId)||choices[0];
      if(enteringProjection||!unchanged||wanted?.ref.anchorId!==prior?.ref.anchorId||wanted?.index!==prior?.index)selectChoice(wanted);
      else current=wanted;
      if(projecting)draft=undefined;
      redraw();
    },
    reset(){
      epoch++;
      cancelRendering();
      for(const pdf of files.values())disposePdf(pdf);
      files.clear();
      fileRequests.clear();
      references=[];
      choices=[];
      current=sourceId=draft=undefined;
      page=zoom=1;
      rotation=0;
      regionIndex=-1;
      projecting=whole=wide=false;
      host.classList.remove('classroom-pdf-wide');
      message.textContent='';
      host.hidden=true;
    }
  };
}
