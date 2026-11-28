import {esc,makePrompt,stepBoard,safeUrl} from './core.js';
import {experiment} from './experiment.js';

export const learningViews=[
  {id:'coach',label:'AI伴走型やり直し',feature:'first',art:'coach',description:'どこでつまずいたかを見つけ、ヒントを頼りに一歩ずつ考える。'},
  {id:'lab',label:'解説Webアプリ',feature:'lab',art:'try',description:'結果を予想し、操作して、仕組みを確かめる。'},
  {id:'practice',label:'確認・類題演習',feature:'practice',art:'check',description:'別の問題を自力で解き、答えの理由を説明する。'}
];
const activityQuestions=(group,view)=>view==='coach'
  ? group.questions.flatMap(q=>q.coachUnits||[q])
  : view==='lab'
    ? group.questions.flatMap(q=>[...(q.labUnits||[]),q.lab].filter(Boolean).map(lab=>({...q,lab})))
    : group.questions;

export function lessonView(app,lesson,view,onNavigate){
  const current=learningViews.find(item=>item.id===view)
    || learningViews.find(item=>lesson.groups.some(g=>activityQuestions(g,item.id).some(q=>q[item.feature])))
    || learningViews[0];
  app.innerHTML=`<section class="sub"><div class="crumb"><a href="./">TOPへ戻る</a> / ${esc(lesson.title)}</div><h1>${esc(lesson.title)}</h1><p>${esc(lesson.summary)}</p>
  <p>STEP1から順に取り組むのがおすすめです。必要なステップから始められます。</p>
  <nav class="actions" aria-label="復習メニュー">${learningViews.map(({id,label,art,description},index)=>`<a class="action-card" ${id===current.id?'aria-current="page"':''} href="?lesson=${encodeURIComponent(lesson.id)}&amp;view=${id}"><img src="./art/${art}.webp" alt=""><span class="action-title"><span class="step-label">STEP${index+1}</span>${label}</span><span class="action-description">${description}</span></a>`).join('')}</nav>
  <div class="panel"><h2>${current.label}</h2><div class="row activity-selectors"><label>大問 <select id="group"></select></label><label>${current.id==='practice'?'小問':'学習単位'} <select id="question"></select></label></div><div id="activity"></div></div></section>`;
  if(onNavigate)app.querySelectorAll('nav a').forEach((link,index)=>{
    link.onclick=event=>{event.preventDefault();onNavigate(learningViews[index].id);};
  });
  const group=app.querySelector('#group'), question=app.querySelector('#question'), activity=app.querySelector('#activity');
  const opts=(items,label)=>items.map((x,i)=>`<option value="${i}">${esc(label(x))}</option>`).join('');
  const {id,feature}=current;
  const groups=id==='lab'?lesson.groups.filter(g=>activityQuestions(g,id).length):lesson.groups;
  group.innerHTML=opts(groups,x=>x.label);
  if(id==='lab'&&!groups.length){
    app.querySelector('.activity-selectors').hidden=true;
    activity.textContent='この試験には解説Webアプリの登録がありません。';
    return;
  }
  const readyGroup=groups.findIndex(g=>activityQuestions(g,id).some(q=>q[feature]));
  if(readyGroup>=0)group.value=String(readyGroup);
  function changeGroup(){
    const g=groups[group.value];
    const questions=g?activityQuestions(g,id):[];
    question.innerHTML=opts(questions,x=>x.label+'（'+x.symbols+'）'+(id==='coach'?'｜'+x.goal:id==='lab'?'｜'+(x.lab.title||x.goal):''));
    const ready=questions.findIndex(q=>q[feature]);
    if(ready>=0)question.value=String(ready);
    render();
  }
  function render(){
    const g=groups[group.value], q=g&&activityQuestions(g,id)[question.value];
    if(!q){activity.innerHTML='<p>教材を準備中です。</p>';return;}
    activity.innerHTML=`<h3>${esc(g.label)} ${esc(q.label)} <small>${esc(q.symbols)}</small></h3><p>問題冊子 ${esc(q.pages)} ・ ${esc(g.topic)}</p><p>${esc(q.goal)}</p><div id="body"></div>`;
    const body=activity.querySelector('#body');
    if(id==='coach') coach(body,lesson,g,q);
    if(id==='lab'){
      if(q.lab?.type==='experiment') experiment(body,q.lab);
      else if(q.lab?.type==='board') board(body);
      else if(q.lab?.type==='prediction') prediction(body,q.lab);
      else if(q.lab?.type==='link' && safeUrl(q.lab.url)) body.innerHTML=`<p>開く前に、学習目標を見て結果を一つ予想し、理由を自分の言葉で説明してみよう。操作したら予想と比べよう。</p><a class="button" href="${esc(q.lab.url)}" target="_blank" rel="noopener noreferrer">体験教材を開く</a>`;
      else body.textContent='体験教材を準備中です。';
    }
    if(id==='practice') practice(body,q.practice);
  }
  group.onchange=changeGroup;
  question.onchange=render;
  changeGroup();
}
function coach(body,lesson,g,q){
  if(!q.first){body.textContent='伴走教材を準備中です。';return;}
  body.innerHTML=`<ol><li>手元の問題冊子を準備する。</li><li>専用プロンプトをコピーする。</li><li>Geminiを開く。</li><li>プロンプトを貼り付けて送信する。</li><li>AIからの問いかけに自分の言葉で答える。</li></ol>
  ${q.dependency?`<p>関連する学習単位：${esc(q.dependency)}</p>`:''}
  ${q.materialsRequired===true?`<aside class="coach-materials" aria-label="追加参照資料"><strong>追加参照資料が必要です</strong><p>${esc(q.materialsNote || '冊子の該当ページを手元で確認してください。')}</p><p>問題や公式解説の画像を添付せず、確認した条件を自分の言葉で伝えてください。</p></aside>`:''}
  <p>ブラウザー版Geminiをログインなしで使える場合は、テキストだけで進めます。利用できるかどうかは端末や利用条件によって異なります。ファイルの添付は不要です。</p>
  <ul><li>氏名・学校名・成績などの個人情報を入力しないでください。</li><li>AIに答えだけを求めず、考えたことや迷ったところを自分の言葉で伝えてください。</li></ul>
  <p class="muted">Geminiには利用回数の制限や誤答、指示どおりに応答しない場合があります。会話は学習LABに保存されません。</p>
  <label>伴走プロンプト<textarea readonly class="prompt"></textarea></label><div class="row"><button type="button">プロンプトをコピー</button><a class="button" href="https://gemini.google.com/" target="_blank" rel="noopener noreferrer">Geminiを開く</a></div><p role="status" class="status"></p>`;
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
  body.innerHTML=`<p>同じマスが選ばれたときの盤面と、二つのカウントに注目しよう。乱数の結果を再現した練習です。</p><div class="board" aria-label="配置盤面"></div><p id="counts"></p><p id="next"></p>
  <form><label>次に配置成功数はどうなる？ <select required><option value="">選ぶ</option><option value="more">1増える</option><option value="same">変わらない</option></select></label><div class="row"><button>予想して実行</button><button type="button" id="reset">最初から</button></div></form><p class="feedback" role="status"></p>`;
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
    feedback.textContent=(select.value===(result.duplicate?'same':'more')?'予想どおり。':'盤面を実行前と比べてみよう。')+(result.duplicate?'選んだマスは配置済みだったため、成功数は変わりません。':'空きマスに配置したので、成功数が1増えました。');
    ({occupied,attempts}=result);select.value='';draw();
  };
  body.querySelector('#reset').onclick=()=>{occupied=[];attempts=0;select.value='';feedback.textContent='';draw();};
  draw();
}
function prediction(body,lab){
  body.innerHTML=`<h4>${esc(lab.title)}</h4><p>${esc(lab.intro)}</p><div class="lab-table" role="region" aria-label="観察する表" tabindex="0"><table><thead><tr>${lab.columns.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${lab.rows.map(row=>`<tr>${row.map((x,i)=>i===0?`<th scope="row">${esc(x)}</th>`:`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p id="lab-step"></p><div id="lab-exercise"></div>`;
  let index=0;
  const label=body.querySelector('#lab-step'), exercise=body.querySelector('#lab-exercise');
  function show(){
    label.textContent=`予想 ${index+1} / ${lab.steps.length}`;
    practice(exercise,lab.steps[index],index<lab.steps.length-1?()=>{
      index++;
      show();
      exercise.querySelector('input').focus();
    }:null);
  }
  show();
}

function practice(body,p,onNext){
  if(!p){body.textContent='類題を準備中です。';return;}
  body.innerHTML=`<form><fieldset><legend>${esc(p.prompt)}</legend>${p.options.map((x,i)=>`<label><input type="radio" name="answer" value="${i}" required> ${esc(x)}</label>`).join('')}</fieldset><label>その答えを選んだ理由<textarea required></textarea></label><button>判定する</button></form><p class="feedback" role="status"></p><div class="reflection" hidden><label>どこで迷ったか。次の問題では何を確かめるか。<textarea></textarea></label></div>`;
  const form=body.querySelector('form'), feedback=body.querySelector('.feedback'), reflection=body.querySelector('.reflection');
  if(onNext){
    reflection.innerHTML='<button type="button">次の予想へ</button>';
    reflection.querySelector('button').onclick=onNext;
  }
  form.oninput=()=>{feedback.textContent='';reflection.hidden=true;};
  form.onsubmit=e=>{
    e.preventDefault();
    const reason=form.querySelector('textarea');
    if(!reason.value.trim()){
      feedback.textContent='答えを選んだ理由を一言書いてみよう。';
      reason.focus();
      return;
    }
    const answer=Number(new FormData(form).get('answer'));
    feedback.textContent=answer===p.answer?'正解。 '+p.explanation:'選んだ答えをもう一度確かめよう。'+(p.hint?' '+p.hint:' 条件を一つずつ読み、途中をメモしてみよう。');
    reflection.hidden=answer!==p.answer;
  };
}
