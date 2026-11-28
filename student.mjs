import {esc,makePrompt,stepBoard,safeUrl} from './core.mjs';

export function lessonView(app,lesson,view,views){
  const current=views.find(([id])=>id===view) || views[0];
  app.innerHTML=`<section class="sub"><div class="crumb"><a href="./">TOPへ戻る</a> / ${esc(lesson.title)}</div><h1>${esc(lesson.title)}</h1><p>${esc(lesson.summary)}</p>
  <nav class="row" aria-label="復習メニュー">${views.map(([id,label])=>`<a class="button" ${id===current[0]?'aria-current="page"':''} href="?lesson=${encodeURIComponent(lesson.id)}&amp;view=${id}">${label}</a>`).join('')}</nav>
  <div class="panel"><h2>${current[1]}</h2><div class="row"><label>大問 <select id="group"></select></label><label>小問 <select id="question"></select></label></div><div id="activity"></div></div></section>`;
  const group=app.querySelector('#group'), question=app.querySelector('#question'), activity=app.querySelector('#activity');
  const opts=(items,label)=>items.map((x,i)=>`<option value="${i}">${esc(label(x))}</option>`).join('');
  group.innerHTML=opts(lesson.groups,x=>x.label);
  const feature={coach:'first',lab:'lab',practice:'practice'}[current[0]];
  const readyGroup=feature?lesson.groups.findIndex(g=>g.questions.some(q=>q[feature])):-1;
  if(readyGroup>=0)group.value=String(readyGroup);
  function changeGroup(){
    const questions=lesson.groups[group.value]?.questions||[];
    question.innerHTML=opts(questions,x=>x.label+'（'+x.symbols+'）');
    const ready=feature?questions.findIndex(q=>q[feature]):-1;
    if(ready>=0)question.value=String(ready);
    render();
  }
  function render(){
    const g=lesson.groups[group.value], q=g?.questions[question.value];
    if(!q){activity.innerHTML='<p>教材を準備中です。</p>';return;}
    activity.innerHTML=`<h3>${esc(g.label)} ${esc(q.label)} <small>${esc(q.symbols)}</small></h3><p>問題冊子 ${esc(q.pages)} ・ ${esc(g.topic)}</p><p>${esc(q.goal)}</p><div id="body"></div>`;
    const body=activity.querySelector('#body');
    if(current[0]==='analysis'){
      const m=q.metrics;
      body.innerHTML=`<p>配点 ${q.points ?? '確認中'} ・ 復習優先度 ${esc(q.priority || '確認中')}</p>
      ${q.priorityBasis?`<p class="muted">優先度の基準　${esc(q.priorityBasis)}</p>`:''}
      ${q.focus?`<p>${esc(q.focus)}</p>`:''}
      ${m?.approved===true?`<p>${esc(m.kind)} 全国 ${esc(m.national ?? '未取得')}${m.national==null?'':'%'} ／ 校内 ${esc(m.school ?? '未取得')}${m.school==null?'':'%'}${m.school!=null&&m.national!=null?` ／ 校内と全国の差 ${(m.school-m.national).toFixed(1)}ポイント`:''}</p>
      ${q.comparison?`<p>${esc(q.comparison)}</p>`:''}<p class="muted">${esc(m.population)} ／ ${esc(m.source)}</p>`:'<p class="muted">集計値は確認中です。</p>'}`;
    }
    if(current[0]==='coach') coach(body,lesson,g,q);
    if(current[0]==='lab'){
      if(q.lab?.type==='board') board(body);
      else if(q.lab?.type==='link' && safeUrl(q.lab.url)) body.innerHTML=`<a class="button" href="${esc(q.lab.url)}" target="_blank" rel="noopener noreferrer">体験教材を開く</a>`;
      else body.textContent='体験教材を準備中です。';
    }
    if(current[0]==='practice') practice(body,q.practice);
  }
  group.onchange=changeGroup;
  question.onchange=render;
  changeGroup();
}
function coach(body,lesson,g,q){
  if(!q.first){body.textContent='伴走教材を準備中です。';return;}
  body.innerHTML=`<ol><li>手元の問題冊子を準備する</li><li>プロンプトをコピーする</li><li>OENで許可されたアカウントでGeminiを開き、新しいチャットに貼り付けて送信する</li><li>最初の問いに自分の言葉で答える</li></ol>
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
function practice(body,p){
  if(!p){body.textContent='類題を準備中です。';return;}
  body.innerHTML=`<form><fieldset><legend>${esc(p.prompt)}</legend>${p.options.map((x,i)=>`<label><input type="radio" name="answer" value="${i}" required> ${esc(x)}</label>`).join('')}</fieldset><label>その答えを選んだ理由<textarea required></textarea></label><button>判定する</button></form><p class="feedback" role="status"></p><div class="reflection" hidden><label>どこで迷ったか。次の問題では何を確かめるか。<textarea></textarea></label></div>`;
  const form=body.querySelector('form'), feedback=body.querySelector('.feedback'), reflection=body.querySelector('.reflection');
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
