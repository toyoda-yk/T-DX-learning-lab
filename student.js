import {esc,makePrompt,stepBoard,safeUrl} from './core.js?v=20261231142319888';
import {interactiveLab,selectableLabs} from './interactive-labs.js?v=20261231142319888';
import {experiment} from './experiment.js?v=20261231142319888';
import {lessonSlideFrameHtml} from './lesson-slides.js?v=20261231142319888';

import {studyPanel,labStart,labFinish,hintSteps,numberedProgram} from './learning-ui.js?v=20261231142319888';

export const learningViews=[
  {id:'coach',label:'AI伴走型やり直し',feature:'first',art:'coach',description:'どこでつまずいたかを見つけ、ヒントを頼りに一歩ずつ考える。'},
  {id:'lab',label:'解説Webアプリ',feature:'lab',art:'try',description:'結果を予想し、操作して、仕組みを確かめる。'},
  {id:'practice',label:'確認・類題演習',feature:'practice',art:'check',description:'別の問題を自力で解き、答えの理由を説明する。'}
];
export const activityQuestions=(group,view,lessonId)=>view==='coach'
  ? group.questions.flatMap(q=>q.coachUnits||[q])
  : view==='lab'
    ? group.questions.flatMap(q=>selectableLabs(q,lessonId).map(lab=>({...q,lab})))
    : group.questions.flatMap(q=>{
      if(!q.exercises?.length)return [q];
      const units=q.coachUnits||[q];
      const rows=units.map(unit=>{
        const items=q.exercises.filter(e=>e.coachId===unit.coachId).sort((a,b)=>a.level-b.level);
        if(units.length===1&&q.practice)items.unshift(q.practice);
        return {...unit,items,practice:items[0],parent:q};
      });
      if(units.length>1&&q.practice)rows.push({...q,goal:'小問全体の確認',items:[q.practice]});
      return rows;
    });

export function lessonView(app,lesson,view,onNavigate,target=new URLSearchParams(location.search)){
  if(view==='slides'&&!onNavigate){
    showLessonSlides(app,lesson,target.get('slide'));
    return;
  }
  const current=learningViews.find(item=>item.id===view)
    || learningViews.find(item=>lesson.groups.some(g=>activityQuestions(g,item.id,lesson.id).some(q=>q[item.feature])))
    || learningViews[0];
  const artBase=onNavigate && /\/teacher\/(?:index\.html)?$/.test(location.pathname)?'../art/':'./art/';
  app.innerHTML=`<section class="sub learning-page"><div class="crumb"><a href="./">TOPへ戻る</a> / ${esc(lesson.title)}</div><h1>${esc(lesson.title)}</h1><p>${esc(lesson.summary)}</p>
  <p>STEP1から順に取り組むのがおすすめです。必要なステップから始められます。</p>
  <nav class="actions" aria-label="復習メニュー">${learningViews.map(({id,label,art,description},index)=>`<a class="action-card" ${id===current.id?'aria-current="page"':''} href="?lesson=${encodeURIComponent(lesson.id)}&amp;view=${id}"><img src="${artBase}${art}.webp" alt=""><span class="action-title"><span class="step-label">STEP${index+1}</span>${label}</span><span class="action-description">${description}</span></a>`).join('')}</nav>
  ${!onNavigate&&lesson.slides?.length?slideReviewEntry(lesson):''}
  <div class="panel"><h2>${current.label}</h2><div class="row activity-selectors"><label>大問 <select id="group"></select></label><label>学習単位 <select id="question"></select></label></div><div id="activity"></div></div></section>`;
  if(onNavigate)app.querySelectorAll('nav a').forEach((link,index)=>{
    link.onclick=event=>{event.preventDefault();onNavigate(learningViews[index].id);};
  });
  const group=app.querySelector('#group'), question=app.querySelector('#question'), activity=app.querySelector('#activity');
  const opts=(items,label)=>items.map((x,i)=>`<option value="${i}">${esc(label(x))}</option>`).join('');
  const {id,feature}=current;
  const groups=id==='lab'?lesson.groups.filter(g=>activityQuestions(g,id,lesson.id).length):lesson.groups;
  group.innerHTML=opts(groups,x=>x.label);
  if(id==='lab'&&!groups.length){
    app.querySelector('.activity-selectors').hidden=true;
    activity.textContent='この試験には解説Webアプリの登録がありません。';
    return;
  }
  const readyGroup=groups.findIndex(g=>activityQuestions(g,id,lesson.id).some(q=>q[feature]));
  if(readyGroup>=0)group.value=String(readyGroup);
  function changeGroup(){
    const g=groups[group.value];
    const questions=g?activityQuestions(g,id,lesson.id):[];
    question.innerHTML=opts(questions,x=>x.label+'（'+x.symbols+'）'+(id!=='lab'?'｜'+x.goal:id==='lab'?'｜'+(x.lab.title||x.goal):''));
    const ready=questions.findIndex(q=>q[feature]);
    if(ready>=0)question.value=String(ready);
    if(target.get('group')===g?.label){
      const index=questions.findIndex(x=>id==='lab'
        ?x.label===target.get('question')&&x.lab.model===target.get('model')
        :x.coachId===target.get('unit'));
      if(index>=0)question.value=String(index);
    }
    render(target.get('mode')==='4'?4:target.get('mode')==='all'?'all':undefined);
  }
  function render(initial){
    const g=groups[group.value], q=g&&activityQuestions(g,id,lesson.id)[question.value];
    if(!q){activity.innerHTML='<p>教材を準備中です。</p>';return;}
    activity.innerHTML=`<header class="study-heading"><p class="study-ref">${esc(g.label)} ${esc(q.label)}（${esc(q.symbols)}） ・ 問題冊子 ${esc(q.pages)}</p><h3>${esc(id==='lab'?(q.lab.title||q.goal):q.goal)}</h3></header><div id="body"></div>`;
    const body=activity.querySelector('#body');
    if(id==='coach') coach(body,lesson,g,q);
    if(id==='lab'){
      if(q.lab?.type==='experiment'){
        const switchMode=mode=>{
          const last=q.lab.model==='byteFlow'?3:4;
          const index=activityQuestions(g,'lab',lesson.id).findIndex(item=>item.lab.model===q.lab.model&&item.lab.cases[0].values[0]===Math.min(last,mode));
          if(index>=0){question.value=String(index);render(mode);}
        };
        if(!interactiveLab(body,q.lab,switchMode,initial))experiment(body,q.lab);
      }
      else if(q.lab?.type==='board') board(body);
      else if(q.lab?.type==='prediction') prediction(body,q.lab);
      else if(q.lab?.type==='link' && safeUrl(q.lab.url)) externalLab(body,q);
      else body.textContent='体験教材を準備中です。';
    }
    if(id==='practice'){
      const items=q.items||(q.practice?[q.practice]:[]);
      if(!items.length){body.textContent='類題を準備中です。';return;}
      const levels=['','基礎確認','類題演習','実践演習'];
      body.innerHTML='<label>取り組む演習<select data-exercise>'+opts(items,(e)=>e.level?'LEVEL '+e.level+' '+levels[e.level]+' ｜ '+e.prompt:'基本演習 ｜ '+e.prompt)+'</select></label><div data-task></div><nav class="row" aria-label="関連する復習"></nav>';
      const chooser=body.querySelector('[data-exercise]'),nav=body.querySelector('nav');
      const display=()=>{
        const e=items[Number(chooser.value)];
        practice(body.querySelector('[data-task]'),e,lesson.id==='2026-12-yoyogi-pack');
        nav.replaceChildren();
        function link(view,label,extra){
          const params=new URLSearchParams({lesson:lesson.id,view,group:g.label,...extra});
          const a=document.createElement('a');a.href='?'+params;a.textContent=label;
          if(onNavigate)a.onclick=event=>{event.preventDefault();lessonView(app,lesson,view,onNavigate,params);};
          nav.append(a);
        }
        if(q.first&&q.coachId)link('coach','STEP1でこの単位を復習',{unit:q.coachId});
        const parent=q.parent||q;
        if(e.labModel==='byteFlow'&&e.level===3)link('lab','STEP2で規則の変更を試す',{question:'問3',model:e.labModel,mode:'4'});
        else if(e.id==='t3-3-1-20-e3')link('lab','STEP2で重なりを含めて探す',{question:parent.label,model:e.labModel,mode:'all'});
        else if(e.labModel&&selectableLabs(parent,lesson.id).some(l=>l.model===e.labModel))link('lab','STEP2で動かして確かめる',{question:parent.label,model:e.labModel});
      };
      if(items.some(e=>['devices','byteFlow'].includes(e.labModel))){
        const filters=document.createElement('div');
        filters.innerHTML='<p>全部解く必要はありません。基本を確かめる、条件を変えて練習する、別の題材に挑む、の中から選ぼう。</p><div class="row">'+levels.slice(1).map((name,i)=>'<button type="button" data-level="'+(i+1)+'">'+name+'</button>').join('')+'</div>';
        body.prepend(filters);
        filters.onclick=event=>{
          const level=Number(event.target.dataset.level);
          if(!level)return;
          chooser.innerHTML=items.map((e,i)=>e.level===level?'<option value="'+i+'">'+esc(levels[level]+' ｜ '+e.prompt)+'</option>':'').join('');
          for(const button of filters.querySelectorAll('button'))button.setAttribute('aria-pressed',String(Number(button.dataset.level)===level));
          chooser.value=String(items.findIndex(e=>e.level===level));
          display();
        };
      }
      const requestedItem=items.findIndex(e=>e.id===target.get('exercise'));
      if(requestedItem>=0)chooser.value=String(requestedItem);
      chooser.onchange=display;display();
    }
  }
  group.onchange=changeGroup;
  question.onchange=render;
  const requested=groups.findIndex(g=>g.label===target.get('group'));
  if(requested>=0)group.value=String(requested);
  changeGroup();
  target=new URLSearchParams();
}

function lessonSlidesUrl(lessonId,slideId){
  const params=new URLSearchParams({lesson:lessonId,view:'slides'});
  if(slideId)params.set('slide',slideId);
  return esc('?'+params);
}

const slideReviewText='授業で使用した解説を、自分のペースでもう一度確認しよう。';

// 公開済みの授業スライドだけが生徒用カタログに含まれる。STEP1～3とは別の復習用コンテンツとして案内する。
function slideReviewEntry(lesson){
  const slides=lesson.slides;
  return `<section class="slide-review" aria-labelledby="slide-review-title">
    <h2 id="slide-review-title">授業スライドで復習する</h2>
    <p>${slideReviewText}</p>
    <nav class="slide-review-list" aria-label="授業スライドを選ぶ">${slides.map(item=>
      `<a class="button" href="${lessonSlidesUrl(lesson.id,item.id)}">${esc(item.title)}</a>`).join('')}</nav>
  </section>`;
}

function showLessonSlides(app,lesson,slideId){
  const slides=lesson.slides||[];
  const slide=slideId?slides.find(item=>item.id===slideId):slides[0];
  const frame=slide&&lessonSlideFrameHtml(slide);
  app.innerHTML=`<section class="sub learning-page slide-review-page">
    <div class="crumb"><a href="./">TOPへ戻る</a> / <a href="?lesson=${encodeURIComponent(lesson.id)}">${esc(lesson.title)}</a></div>
    <h1>授業スライドで復習する</h1>
    <p>${slideReviewText}</p>
    ${slides.length>1?`<nav class="row" aria-label="授業スライド一覧">${slides.map(item=>
      `<a class="button" href="${lessonSlidesUrl(lesson.id,item.id)}"${item===slide?' aria-current="page"':''}>${esc(item.title)}</a>`).join('')}</nav>`:''}
    ${frame?`<h2 class="slide-review-current">${esc(slide.title)}</h2><div class="slide-review-tools"><button type="button" data-slide-restart>最初から表示し直す</button></div>${frame}`:'<p>表示できる授業スライドがありません。</p>'}
  </section>`;
  const restart=frame&&app.querySelector?.('[data-slide-restart]');
  if(restart)restart.onclick=()=>{
    const current=app.querySelector('.lesson-slide-frame');
    if(current)current.outerHTML=lessonSlideFrameHtml(slide);
  };
}

function coach(body,lesson,g,q){
  if(!q.first){body.textContent='伴走教材を準備中です。';return;}
  body.innerHTML=studyPanel('Geminiでの進め方','focus',`<ol class="coach-guide"><li>手元の問題冊子を準備する。</li><li>専用プロンプトをコピーする。</li><li>Geminiを開く。</li><li>プロンプトを貼り付けて送信する。</li><li>AIからの問いかけに自分の言葉で答える。</li></ol>`)+studyPanel('冊子と利用上の注意','paper',`
  ${q.dependency?`<p>関連する学習単位：${esc(q.dependency)}</p>`:''}
  ${q.materialsRequired===true?`<aside class="coach-materials" aria-label="追加参照資料"><strong>追加参照資料が必要です</strong><p>${esc(q.materialsNote || '冊子の該当ページを手元で確認してください。')}</p><p>問題や公式解説の画像を添付せず、確認した条件を自分の言葉で伝えてください。</p></aside>`:''}
  <p>ブラウザー版Geminiをログインなしで使える場合は、テキストだけで進めます。利用できるかどうかは端末や利用条件によって異なります。ファイルの添付は不要です。</p>
  <ul><li>氏名・学校名・成績などの個人情報を入力しないでください。</li><li>聞かれたことを一つずつ、冊子のどこを見てどう考えたかも含めて自分の言葉で伝えてください。</li></ul>
  <p>考え方を振り返ったら、対応する演習がある場合はSTEP3「確認・類題演習」を自力で解いてみましょう。</p>
  <p class="muted">Geminiには利用回数の制限や誤答、指示どおりに応答しない場合があります。会話は学習LABに保存されません。</p>
  `)+studyPanel('専用プロンプトで始める','ask',`<label>伴走プロンプト<textarea readonly class="prompt"></textarea></label><div class="row"><button type="button">プロンプトをコピー</button><a class="button" href="https://gemini.google.com/" target="_blank" rel="noopener noreferrer">Geminiを開く</a></div><p role="status" class="status"></p>`);
  const field=body.querySelector('textarea'), status=body.querySelector('[role=status]');
  field.value=makePrompt(lesson,g,q);
  body.querySelector('button').onclick=async()=>{
    try{await navigator.clipboard.writeText(field.value);status.textContent='コピーしました。';}
    catch{field.focus();field.select();status.textContent='手動コピー用に文章を選択しました。コピー操作を行ってください。';}
  };
}
function board(body){
  let occupied=[], attempts=0;
  const coords=[0,0,5,5,7];
  body.innerHTML=labStart('<p>同じマスが選ばれたときの盤面と、二つのカウントに注目しよう。</p>',
    '<div class="study-pair"><div class="board" aria-label="配置盤面"></div><div><p id="counts"></p><p id="next"></p></div></div>',
    '<label>次に配置成功数はどうなる？ <select required><option value="">選ぶ</option><option value="more">1増える</option><option value="same">変わらない</option></select></label>'+hintSteps('次の座標を、行と列の順に探そう。','そのマスにすでに印はありますか。'),
    '<div class="row"><button>予想して実行</button><button type="button" class="secondary" id="reset">最初から</button></div><p class="feedback" role="status"></p>');
  const form=body.querySelector('form'), select=form.querySelector('select'), next=body.querySelector('#next'), feedback=body.querySelector('.feedback');
  function draw(){
    body.querySelector('.board').innerHTML=Array.from({length:9},(_,i)=>occupied.includes(i)?'<span class="cell marked" aria-label="配置済み">×</span>':'<span class="cell" aria-label="空き">・</span>').join('');
    body.querySelector('#counts').textContent=`試行 ${attempts}回 ／ 配置成功 ${occupied.length}回`;
    const i=coords[attempts];
    next.textContent=i===undefined?'練習終了。試行と成功に差が生まれた理由を自分の言葉で説明しよう。':`次に選ばれるマスは上から${Math.floor(i/3)+1}行、左から${i%3+1}列です。`;
    form.querySelector('button').disabled=i===undefined;
  }
  form.onsubmit=e=>{
    e.preventDefault();
    if(!select.value || attempts>=coords.length)return;
    const result=stepBoard(occupied,attempts,coords[attempts]);
    const before=occupied.length;
    labFinish(body,`<p>予想：${esc(select.selectedOptions[0].textContent)}</p><div class="study-metrics"><div>実行前<strong>${before}</strong></div><div>実行後<strong>${result.occupied.length}</strong></div></div>`,
      '<p>今回選んだマスの、配置前の印に注目しよう。</p>',
      '<p>'+(result.duplicate?'すでに配置済みだったので試行回数だけが増えました。':'空きマスに置けたので、試行回数と成功数がともに増えました。')+'</p>');
    feedback.textContent='盤面を更新しました。';
    ({occupied,attempts}=result);select.value='';draw();
  };
  body.querySelector('#reset').onclick=()=>{occupied=[];attempts=0;select.value='';feedback.textContent='';body.querySelector('.study-outcome').hidden=true;body.querySelectorAll('details').forEach(el=>el.open=false);draw();};
  draw();
}
function prediction(body,lab){
  const table=`<div class="lab-table" tabindex="0"><table><thead><tr>${lab.columns.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${lab.rows.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  let index=0;
  function show(){
    const p=lab.steps[index];
    body.innerHTML=labStart('<p>'+esc(lab.intro)+'</p>',table,
      '<p>予想 '+(index+1)+' / '+lab.steps.length+'</p>'+exerciseInputs(p)+hintSteps('比較する行と列を選んでみよう。',p.hint||'条件を一つずつ言い換えてみよう。'),
      '<button>予想を確かめる</button><p role="status"></p>');
    const form=body.querySelector('form'),status=form.querySelector('[role=status]');
    form.oninput=()=>{body.querySelector('.study-outcome').hidden=true;status.textContent='';};
    form.onsubmit=e=>{
      e.preventDefault();
      if(!hasReason(form,status))return;
      const selected=Number(new FormData(form).get('answer'));
      if(selected!==p.answer){status.textContent='予想と結果が異なります。ヒントを開いて表に戻ってみよう。';return;}
      status.textContent='判定しました。';
      labFinish(body,'<p>予想「'+esc(p.options[selected])+'」と結果が一致しました。</p>',
        '<p>'+esc(p.hint||'選択の根拠にした行と列を確認しよう。')+'</p>','<p>'+esc(p.explanation)+'</p>',
        '<button type="button">'+(index+1<lab.steps.length?'次の予想へ':'最初から')+'</button>');
      body.querySelector('.study-outcome button').onclick=()=>{index=(index+1)%lab.steps.length;show();body.querySelector('input').focus();};
    };
  }
  show();
}
function externalLab(body,q){
  body.innerHTML=labStart('<p>'+esc(q.goal)+'</p>','<p>冊子 '+esc(q.pages)+' の図や条件を確認しよう。</p>',
    '<label>何が起きると予想しますか。<textarea required></textarea></label>'+hintSteps('変える条件を一つ選ぼう。','その条件に応じて何が変わるか考えよう。'),
    `<a class="button" href="${esc(q.lab.url)}" target="_blank" rel="noopener noreferrer">体験教材を開く</a> <button>操作後に予想を振り返る</button>`);
  body.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    labFinish(body,'<p>予想：'+esc(body.querySelector('textarea').value)+'</p><label>実際にはどうなりましたか。<textarea></textarea></label>',
      '<p>操作した条件と、それに応じて変わった場所を確かめよう。</p>','<p>外部教材の図や表をもう一度見て、変化の理由を説明してみよう。</p>');
  };
}
function exerciseInputs(p){
  return `<fieldset><legend>${esc(p.prompt)}</legend>${p.options.map((x,i)=>`<label><input type="radio" name="answer" value="${i}" required> ${esc(x)}</label>`).join('')}</fieldset><label>その答えを選んだ理由<textarea required rows="2"></textarea></label>`;
}
function hasReason(form,status){
  const reason=form.querySelector('textarea');
  if(reason.value.trim())return true;
  status.textContent='答えを選んだ理由を一言書いてみよう。';reason.focus();return false;
}
function practicePlot(table){
  const [header,...rows]=table;
  function scale(column,start,end){
    const values=rows.map(row=>Number(row[column]));
    const min=Math.min(...values),max=Math.max(...values);
    return value=>max===min?(start+end)/2:start+(Number(value)-min)/(max-min)*(end-start);
  }
  const x=scale(1,72,282),y=scale(2,135,34);
  const points=rows.map(row=>`<g><circle cx="${x(row[1])}" cy="${y(row[2])}" r="5"/><text x="${x(row[1])+7}" y="${y(row[2])-6}">${esc(row[0])}</text></g>`).join('');
  return `<figure class="practice-plot"><svg viewBox="0 0 340 195" role="img" aria-label="各点は表の1行に対応する散布図"><path d="M50 26V150H315" fill="none" stroke="currentColor"/><text x="12" y="17">${esc(header[2])}</text><text x="170" y="187" text-anchor="middle">${esc(header[1])}</text>${points}
  <text x="72" y="167" text-anchor="middle">${Math.min(...rows.map(r=>Number(r[1])))}</text><text x="282" y="167" text-anchor="middle">${Math.max(...rows.map(r=>Number(r[1])))}</text>
  <text x="45" y="138" text-anchor="end">${Math.min(...rows.map(r=>Number(r[2])))}</text><text x="45" y="37" text-anchor="end">${Math.max(...rows.map(r=>Number(r[2])))}</text></svg></figure>`;
}
export function practice(body,p,numberLines=false){
  if(!p){body.textContent='類題を準備中です。';return;}
  const table=p.table?'<div class="lab-table"><table>'+p.table.map((row,i)=>'<tr>'+row.map(cell=>i?'<td>'+esc(cell)+'</td>':'<th scope="col">'+esc(cell)+'</th>').join('')+'</tr>').join('')+'</table></div>':'';
  const code=!p.code?'':numberLines?numberedProgram(p.code):
    '<ol class="practice-code" aria-label="プログラム">'+p.code.split('\n').map(line=>'<li><code>'+esc(line)+'</code></li>').join('')+'</ol>';
  let misses=0,previousAttempt=null;
  body.innerHTML='<form class="practice-task">'+studyPanel('自分の力で解いてみよう','check','<p class="practice-question">'+esc(p.prompt)+'</p>'+table+(p.plot?practicePlot(p.table):'')+code+exerciseInputs({...p,prompt:'解答を選ぶ'})+'<button>解答を確認する</button>')+'</form><p class="feedback" role="status"></p><div class="practice-review"></div><div class="reflection" hidden>'+studyPanel('つまずきを振り返る','check','<label>どこで迷ったか。次の問題では何を確かめるか。<textarea rows="2"></textarea></label>')+'</div>';
  const form=body.querySelector('form'), feedback=body.querySelector('.feedback'), reflection=body.querySelector('.reflection');
  form.oninput=()=>{feedback.textContent='';reflection.hidden=true;body.querySelector('.practice-review').replaceChildren();};
  form.onsubmit=e=>{
    e.preventDefault();
    if(!hasReason(form,feedback))return;
    const selected=form.querySelector('input[name=answer]:checked');
    if(!selected){feedback.textContent='解答を選んでください。';return;}
    const answer=Number(selected.value);
    const correct=answer===p.answer;
    const review=body.querySelector('.practice-review');
    if(!correct){
      const attempt=JSON.stringify([answer,form.querySelector('textarea').value.trim()]);
      if(attempt===previousAttempt){feedback.textContent='ヒントを読み、選択肢か理由を見直して再挑戦しよう。 '+(p.hint||'');return;}
      previousAttempt=attempt;misses++;
    }
    feedback.textContent=correct?'正解。書いた理由と解答根拠を比べよう。':'再挑戦しよう。ヒント：'+(p.hint||'条件を一つずつ読み、途中をメモしてみよう。');
    const detail='<p>正解：'+esc(p.options[p.answer])+'</p><p>'+esc(p.explanation)+'</p>';
    review.innerHTML=correct?studyPanel('解答根拠','paper',detail):misses>=2?'<details><summary>詳しい解説を確認する</summary>'+detail+'</details>':'';
    reflection.hidden=!correct;
    if(!correct&&misses>=2)review.querySelector('details').ontoggle=event=>{reflection.hidden=!event.target.open;};
  };
}
