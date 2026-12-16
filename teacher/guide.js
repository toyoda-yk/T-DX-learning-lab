// 教材制作・運用ガイド：チェックリストの保存、進捗の集計、プロンプトのコピー。
// チェック状況は教材の作業データとは別のキーに保存し、教材・授業スライドの保存データには触れない。
// AIへの制作ルールの正本は開発用リポジトリの AGENTS.md。ここには教員がAIへ依頼する文面だけを置く。

export const guideExamPlaceholder='【試験名】';

// 教員が入力欄から反映できる箇所。未入力・形式が違うときは【】のまま残し、推測で埋めない。
export const guideFieldPlaceholders={
  delivery:'【添付した／private-data/ に置いた／下の教材設計メモのみ】',
  pr:'【PRのURL】',
  targets:'【大問・小問（例：第2問A・B）】'
};
export const guideDeliveryChoices=['添付した','private-data/ に置いた','下の教材設計メモのみ'];

// 画面の上から順に並べた PHASE と STEP。チェック項目のIDは公開済みの記録と同じものを使い、
// 1つの項目を1つのSTEPにだけ置く（重複して集計しない）。items が空のSTEPは操作の説明だけを置く。
export const guidePhases=[
  {id:'p1',label:'PHASE1',title:'必要な資料の準備',tool:'手元のPC'},
  {id:'p2',label:'PHASE2',title:'問題分析・教材設計',tool:'ChatGPT'},
  {id:'p3',label:'PHASE3',title:'生徒用教材の制作・検証',tool:'Codex／Claude Code'},
  {id:'p4',label:'PHASE4',title:'生徒用教材の公開',tool:'GitHub'},
  {id:'p5',label:'PHASE5',title:'授業スライドの制作・登録',tool:'T-DX Lesson Slides'},
  {id:'p6',label:'PHASE6',title:'授業スライドの公開',tool:'教員用画面・GitHub'}
];

export const guideSteps=[
  {id:'1-1',title:'資料3点を用意する',items:['p1-problem','p1-answer','p1-analysis']},
  {id:'1-2',title:'利用許諾・個人情報を確認する',items:['p1-rights','p1-privacy']},
  {id:'2-1',title:'試験ごとに新しいチャットを作成する',items:['p2-chat']},
  {id:'2-2',title:'必要な資料3点を添付する',items:['p2-attach']},
  {id:'2-3',title:'PROMPT ❶をコピーして貼り付ける',items:['p2-prompt']},
  {id:'2-4',title:'分析結果・重点設問を確認する',items:['p2-analysis','p2-focus']},
  {id:'2-5',title:'教材設計メモを保存する',items:['p2-plan']},
  {id:'3-1',title:'開発環境を準備する',items:['p3-start']},
  {id:'3-2',title:'AIに教材制作を依頼する',items:['p3-materials','p3-prompt']},
  {id:'3-3',title:'制作された教材の内容を確認・承認する',items:['p3-content','p3-rights']},
  {id:'3-4',title:'AIから検証・テスト・PR作成の報告を受ける',items:['p3-verify']},
  {id:'3-5',title:'完成教材を別のAIタスクで検証する',items:['p3-pr']},
  {id:'4-1',title:'PRを確認・マージする',items:['p4-merge']},
  {id:'4-2',title:'dry-runを実行する',items:['p4-dryrun']},
  {id:'4-3',title:'Summaryで公開予定の差分を確認する',items:['p4-diff']},
  {id:'4-4',title:'publishを実行する',items:['p4-publish']},
  {id:'4-5',title:'公開された教材を確認する',items:['p4-student']},
  {id:'5-1',title:'制作環境・資料を準備する',items:['p5-rules']},
  {id:'5-2',title:'授業スライドの制作を依頼する',items:['p5-make']},
  {id:'5-3',title:'完成した授業スライドを確認する',items:['p5-check']},
  {id:'5-4',title:'完成HTMLを保存する',items:['p5-save']},
  {id:'5-5',title:'完成HTMLを学習LABへ登録する',items:['p5-register']},
  {id:'6-1',title:'HTMLの内容・公開権利・公開指定を確認する',items:['p6-approve']},
  {id:'6-2',title:'公開用catalog.jsonを書き出す',items:['p6-export']},
  {id:'6-3',title:'incoming/catalog.jsonへアップロードする',items:['p6-upload']},
  {id:'6-4',title:'教材データを更新する',items:['p6-update']},
  {id:'6-5',title:'dry-runを実行する',items:[]},
  {id:'6-6',title:'Summaryで公開予定の差分を確認する',items:[]},
  {id:'6-7',title:'publishを実行する',items:['p6-publish']},
  {id:'6-8',title:'公開後の表示を確認する',items:['p6-ipad','p6-review']}
];

export const guideItemIds=guideSteps.flatMap(step=>step.items);
export const guideStateLabels={done:'作業済み',doing:'作業中',todo:'未着手'};
const stepPhase=stepId=>'p'+stepId.split('-')[0];

// 保存済みのチェック状況から、全体・PHASE・STEPの進捗と次の未完了項目を求める。
// 作業順序は強制しないため、次の未完了項目は画面の上から最初に残っている項目とする。
export function summarizeGuide(checks={}){
  const done=item=>checks?.[item]===true;
  const state=(count,total)=>count===total?'done':count?'doing':'todo';
  const steps=guideSteps.map(step=>{
    const count=step.items.filter(done).length;
    return {id:step.id,phase:stepPhase(step.id),title:step.title,items:step.items,done:count,total:step.items.length,
      state:step.items.length?state(count,step.items.length):''};
  });
  const phases=guidePhases.map(phase=>{
    const own=steps.filter(step=>step.phase===phase.id);
    const count=own.reduce((sum,step)=>sum+step.done,0);
    const total=own.reduce((sum,step)=>sum+step.total,0);
    return {...phase,done:count,total,state:state(count,total)};
  });
  const count=guideItemIds.filter(done).length;
  const total=guideItemIds.length;
  const item=guideItemIds.find(id=>!done(id));
  const step=item&&steps.find(entry=>entry.items.includes(item));
  return {done:count,total,percent:total?Math.floor(count/total*100):0,phases,steps,
    next:item?{item,step:step.id,phase:step.phase,title:step.title}:null};
}

export const guidePrompts=[
  {
    id:'analysis',
    title:'ChatGPT用：問題分析・重点設問の決定・教材設計',
    mark:'❶',
    step:'2-3',
    fields:[],
    template:`あなたは高校「情報Ⅰ」の教員と一緒に、試験後の解き直し教材を設計するアシスタントです。

対象の試験：【試験名】
添付資料：①問題用紙PDF　②公式正解・解説PDF　③T-DX Lab☆問題演習から出力した小問別分析Excel

次の順に分析し、最後に「教材設計メモ」をまとめてください。
・資料の原文・図・公式解説を長く書き写さず、大問・小問の番号、解答記号、冊子ページで参照してください。
・氏名など個人を特定できる情報が資料にあっても、出力に含めないでください。
・確認できないことは推測で埋めず、「要確認」と書いてください。

1. 大問・小問・解答記号・配点・冊子ページを一覧にしてください。分析Excelと問題用紙を照合し、一致しない箇所があれば指摘してください。
2. 小問ごとに、正答率（平均得点率と正答率を区別）、配点、設問の重要度（他の問題にも使える考え方か、つまずくと後の問題に影響するか）を整理してください。
3. 正答率が低い小問や誤答が集中する選択肢について、つまずきの原因を仮説として挙げてください（求めることの把握、問題文・図表の読み取り、条件の選び方、知識、処理の追跡、選択肢の検討のどこか）。
4. 重点設問を選び、選んだ理由を書いてください。
5. 重点設問ごとに、次の制作方針を提案してください。
　・AI伴走学習：最初に生徒に問う一問（何を求める問題かを本人の言葉で説明させる問い）、着目させる箇所、少しずつ絞る手掛かり、想定するつまずき。最初から正解・解答番号・完成した解法を示さない前提で書いてください。
　・解説Webアプリ：条件や状態を動かすと理解が深まる設問だけ、操作と変化の案。知識の確認や固定表の計算は対象外です。
　・確認・類題演習：独自の状況や数値で作る類題の案（基礎確認・類題演習・実践演習の3段階）。
　・授業スライド：授業で扱う流れ（段階表示、選択肢の検証、図解など）の案。
6. 以上を問題番号順に「教材設計メモ」として出力してください。正解は照合用として別の欄に書いてください。`
  },
  {
    id:'materials',
    title:'Codex／Claude Code用：生徒用学習教材の制作',
    mark:'❷',
    step:'3-2',
    fields:['delivery'],
    template:`開発用リポジトリ T-DX-learning-lab-dev で、【試験名】の生徒用学習教材を作成してください。

最初に AGENTS.md を読み、「新しい教材を制作する手順」と、そこから参照している制作ルール（開発方針.md、prompts/教材JSON作成用プロンプト.md、schema/catalog.schema.json、examples/lesson.json、site/core.mjs の共通指導方針）に従ってください。共通指導方針（coachRules）は変更しないでください。

資料：
・問題用紙、公式正解・解説、小問別分析データ（渡し方：【添付した／private-data/ に置いた／下の教材設計メモのみ】）
・ChatGPTで作成した教材設計メモ（下に貼り付けます）

依頼内容：
1. 教材設計メモの重点設問を確認し、資料と照合して気づいた点があれば先に教えてください。
2. AI伴走学習、解説Webアプリ（操作で理解が深まる設問だけ）、確認・類題演習を作成してください。問題の原文・図・公式解説を書き写さず、独自の条件・図・コードを使ってください。
3. 教材単体JSONの下書きは private-data/ に置き、大問・小問・学習単位・解説Webアプリ・類題の件数と重点設問を報告してください。私が内容と公開権利を確認するまで、教材正本と確認台帳は更新しないでください。
4. 私が承認したら、scripts/stage-lesson.mjs（--publish）と update-catalog.mjs で教材正本と確認台帳を更新し、node verify.mjs を実行して、作業用ブランチからPRを作成してください。
5. 問題原本・公式解説・分析データ・個人情報はコミットしないでください（非公開リポジトリでも不可）。マージと公開は私が行います。

教材設計メモ：
（ここに貼り付け）`
  },
  {
    id:'review',
    title:'完成教材の検証用（Codex／Claude Code）',
    mark:'❸',
    step:'3-5',
    fields:['pr'],
    template:`開発用リポジトリ T-DX-learning-lab-dev で、【試験名】の教材（PR：【PRのURL】）を検証してください。修正が必要な点は一覧で報告し、私が確認するまで教材正本・確認台帳は変更しないでください。

1. AGENTS.md のルールに沿っているか。node verify.mjs の結果。
2. 既存の教材・学習単位・解説Webアプリ・類題が減っていないか。既存の教材IDと coachId が変わっていないか。
3. AI伴走のメモが共通指導方針（site/core.mjs の coachRules）に沿っているか。最初の問いや手掛かりで正解・解答番号・完成した解法を示していないか、一度に一つの段階で考えさせるか、根拠を本人に説明させるか、最後に振り返りと確認・類題演習につなげているか。
4. 類題の正解の位置・解説・ヒントが正しいか。元の問題をそのまま類題にしていないか。
5. 問題原文・図・公式解説の転記、個人情報、正答率などの集計値が生徒向けの文章に入っていないか。
6. 問題PDF・Excel・CSV・private-data/ の内容がコミットされていないか。
7. 私が画面で確認すべき項目（生徒用画面のSTEP1～3、狭い画面での表示など）の一覧。`
  },
  {
    id:'slides',
    title:'T-DX Lesson Slides用：操作型HTML授業スライドの制作依頼',
    mark:'❹',
    step:'5-2',
    fields:['targets'],
    template:`T-DX Lesson Slides の制作ルールに従って、【試験名】の解説授業で使う操作型HTML授業スライドを作成してください。

対象の設問：【大問・小問（例：第2問A・B）】
授業の流れ・重点：教材設計メモの「授業スライド」の案（下に貼り付けます）

完成したHTMLは「情報Ⅰ 学習LAB」の教員用画面に登録し、授業（学校のiPad）と生徒の復習で使います。学習LABに登録できるよう、次の条件を守ってください。
・1つのHTMLファイルに CSS・JavaScript・画像をすべて入れる。画像は data: 形式（PNG・JPEG・GIF・WebP・AVIF・BMP）、図はHTML内のSVGで描く。
・外部のスクリプト・スタイル・フォント・画像・動画・音声、iframe、外部へのリンク、通信、フォームの送信は使わない。ページ内の移動は # で始まるリンクにする。
・文字コードは UTF-8、ファイルは 16 MiB 以下にする。
・meta タグは charset と、viewport・description などの表示用の情報、教材管理用の lesson-id・target だけにする。
・ブラウザーへの保存（localStorage など）を前提にしない。
・タッチ操作で、スライドの移動・段階表示・選択肢の検証・リセットができるようにする。
・生徒にも公開する版には、教員用メモ、問題や公式解説の転載、個人情報を入れない（HTML内の文字は画面に出ていなくても閲覧できるため）。

教材設計メモ：
（ここに貼り付け）`
  }
];

// 入力欄の値を、プロンプトに入れてよい形に整える。形式が違う値は空にして【】を残す。
export function guideFieldValues({delivery,pr,targets}={}){
  const line=value=>String(value??'').replace(/\s+/g,' ').trim().slice(0,200);
  const url=line(pr);
  return {
    delivery:guideDeliveryChoices.includes(delivery)?delivery:'',
    pr:/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+(?:[/?#]\S*)?$/.test(url)?url:'',
    targets:line(targets)
  };
}

// 試験名と、入力された項目だけを差し替える。未入力の項目は【】のまま残す。
export function fillPrompt(template,examName,fields={}){
  const name=String(examName??'').trim();
  let text=name?template.replaceAll(guideExamPlaceholder,name):template;
  const values=guideFieldValues(fields);
  for(const [key,placeholder] of Object.entries(guideFieldPlaceholders)){
    if(values[key])text=text.replaceAll(placeholder,values[key]);
  }
  return text;
}

// 貼り付け前に教員が書き換える【】の箇所（重複なし、出現順）。
export function guidePromptBlanks(text){
  return [...new Set(String(text??'').match(/【[^】\n]+】/g)||[])];
}

export function emptyGuide(){
  return {version:1,current:'',exams:[]};
}

export function readGuide(storage,key){
  try{
    const saved=JSON.parse(storage?.getItem(key)||'null');
    if(saved?.version!==1||!Array.isArray(saved.exams))return emptyGuide();
    const exams=saved.exams.filter(exam=>exam&&typeof exam.id==='string'&&typeof exam.name==='string')
      .map(exam=>({id:exam.id,name:exam.name,checks:Object.fromEntries(Object.entries(exam.checks||{}).filter(([,value])=>value===true)),updated:exam.updated||''}));
    return {version:1,current:exams.some(exam=>exam.id===saved.current)?saved.current:exams[0]?.id||'',exams};
  }catch{
    return emptyGuide();
  }
}

export function writeGuide(storage,key,state){
  try{
    storage.setItem(key,JSON.stringify(state));
    return true;
  }catch{
    return false;
  }
}

export function addGuideExam(state,name,now=new Date()){
  const label=String(name??'').trim();
  if(!label)throw Error('試験名・教材名を入力してください。');
  if(state.exams.some(exam=>exam.name===label))throw Error('同じ名前の記録があります。一覧から選ぶか、別の名前にしてください。');
  let id='exam-'+now.getTime().toString(36);
  for(let index=2;state.exams.some(exam=>exam.id===id);index++)id='exam-'+now.getTime().toString(36)+'-'+index;
  return {...state,current:id,exams:[...state.exams,{id,name:label,checks:{},updated:now.toISOString()}]};
}

export function setGuideCheck(state,examId,item,checked,now=new Date()){
  return {...state,exams:state.exams.map(exam=>{
    if(exam.id!==examId)return exam;
    const checks={...exam.checks};
    if(checked)checks[item]=true;else delete checks[item];
    return {...exam,checks,updated:now.toISOString()};
  })};
}

export function resetGuideExam(state,examId,now=new Date()){
  return {...state,exams:state.exams.map(exam=>exam.id===examId?{...exam,checks:{},updated:now.toISOString()}:exam)};
}

export function removeGuideExam(state,examId){
  const exams=state.exams.filter(exam=>exam.id!==examId);
  return {...state,current:state.current===examId?exams.at(-1)?.id||'':state.current,exams};
}

// 画面の部品は呼び出し側から受け取る（by: id で要素を返す、all: セレクターで要素の配列を返す）。
export function mountGuide({by,all,storage,key,clipboard,confirm=()=>true,makeOption=(label,value)=>new Option(label,value)}){
  let state=readGuide(storage,key);
  const items=all('[data-guide-item]');
  const exam=()=>state.exams.find(entry=>entry.id===state.current);
  const status=text=>{by('guide-status').textContent=text;};
  const fieldInputs=Object.fromEntries(Object.keys(guideFieldPlaceholders).map(name=>[name,by('guide-field-'+name)]));
  const fields=()=>Object.fromEntries(Object.entries(fieldInputs).map(([name,input])=>[name,input?.value??'']));
  // 入力欄（対象設問・PRのURLなど）は保存しない。試験を切り替えたら空に戻し、別の試験へ引き継がない。
  function clearFields(){
    for(const input of Object.values(fieldInputs))if(input)input.value='';
  }
  function save(next,done){
    state=next;
    const stored=writeGuide(storage,key,state);
    draw();
    status(stored?done:'このブラウザーではチェック状況を保存できません。再読み込みすると消えます。');
  }
  function drawPrompts(){
    const current=exam();
    const raw=fields();
    for(const prompt of guidePrompts){
      const text=fillPrompt(prompt.template,current?.name,raw);
      by('guide-prompt-'+prompt.id).value=text;
      const blanks=guidePromptBlanks(text);
      const note=by('guide-blanks-'+prompt.id);
      if(note)note.textContent=blanks.length
        ? '貼り付けた後に書き換える箇所：'+blanks.join('、')
        : '【 】の書き換えが必要な箇所はありません。';
    }
    const prNote=by('guide-field-pr-note');
    if(prNote)prNote.textContent=String(raw.pr).trim()&&!guideFieldValues(raw).pr
      ? 'PRのURL（https://github.com/…/pull/番号）の形式ではないため、プロンプトには反映していません。'
      : '';
  }
  function draw(){
    const current=exam();
    const select=by('guide-exam');
    select.replaceChildren(...state.exams.map(entry=>{
      const option=makeOption(entry.name,entry.id);
      option.selected=entry.id===state.current;
      return option;
    }));
    select.value=state.current;
    select.disabled=!state.exams.length;
    by('guide-reset').disabled=by('guide-remove').disabled=!current;
    for(const item of items){
      item.disabled=!current;
      item.checked=Boolean(current?.checks[item.dataset.guideItem]);
    }
    const summary=summarizeGuide(current?.checks);
    const phases=new Map(summary.phases.map(phase=>[phase.id,phase]));
    const steps=new Map(summary.steps.map(step=>[step.id,step]));
    for(const label of all('[data-guide-count]')){
      const phase=phases.get(label.dataset.guideCount);
      label.textContent=(phase?.done??0)+' / '+(phase?.total??0);
    }
    const mark=(label,value)=>{
      label.dataset.state=value;
      label.textContent=guideStateLabels[value];
    };
    for(const label of all('[data-guide-state]'))mark(label,phases.get(label.dataset.guideState)?.state||'todo');
    for(const label of all('[data-guide-step-state]'))mark(label,steps.get(label.dataset.guideStepState)?.state||'todo');
    by('guide-current').textContent=current?current.name:'（まだ登録していません）';
    by('guide-summary').textContent=current
      ? '「'+current.name+'」の進捗：'+summary.done+' / '+summary.total+' 項目（'+summary.percent+'%）'
      : '試験名・教材名を入力して「新しい試験の準備を始める」を押すと、チェック状況を試験ごとにこのブラウザーへ保存できます。';
    const bar=by('guide-bar');
    bar.max=summary.total;
    bar.value=summary.done;
    by('guide-percent').textContent=summary.percent+'%';
    by('guide-next').disabled=!current||!summary.next;
    const next=summary.next;
    by('guide-next-label').textContent=!current
      ? '試験を登録すると、次の未完了項目へ移動できます。'
      : next
        ? '次の未完了：'+phases.get(next.phase).label+' ＞ STEP '+next.step+' '+next.title
        : '全'+summary.total+'項目が完了しました。';
    drawPrompts();
  }
  by('guide-exam').onchange=()=>{
    state={...state,current:by('guide-exam').value};
    writeGuide(storage,key,state);
    clearFields();
    draw();
    status('');
  };
  by('guide-new').onsubmit=event=>{
    event?.preventDefault?.();
    try{
      const name=by('guide-exam-name').value;
      const next=addGuideExam(state,name);
      by('guide-exam-name').value='';
      clearFields();
      save(next,'「'+next.exams.at(-1).name+'」のチェックリストを作成しました。');
    }catch(error){status(error.message);}
  };
  by('guide-reset').onclick=()=>{
    const current=exam();
    if(!current||!confirm('「'+current.name+'」のチェックをすべて外しますか？'))return;
    save(resetGuideExam(state,current.id),'「'+current.name+'」のチェックを初期化しました。');
  };
  by('guide-remove').onclick=()=>{
    const current=exam();
    if(!current||!confirm('「'+current.name+'」のチェック記録を削除しますか？ 教材や授業スライドの保存データには影響しません。'))return;
    clearFields();
    save(removeGuideExam(state,current.id),'「'+current.name+'」のチェック記録を削除しました。');
  };
  // 作業順序は強制しない。画面の上から最初に残っている項目へ移動するだけで、チェックは教員が付ける。
  by('guide-next').onclick=()=>{
    const next=summarizeGuide(exam()?.checks).next;
    const target=next&&items.find(item=>item.dataset.guideItem===next.item);
    if(!target)return;
    target.scrollIntoView?.({block:'center'});
    target.focus?.({preventScroll:true});
  };
  for(const item of items){
    item.onchange=()=>{
      const current=exam();
      if(!current)return;
      save(setGuideCheck(state,current.id,item.dataset.guideItem,item.checked),'');
    };
  }
  for(const input of Object.values(fieldInputs)){
    if(input)input.oninput=input.onchange=drawPrompts;
  }
  for(const button of all('[data-guide-copy]')){
    button.onclick=async()=>{
      const id=button.dataset.guideCopy;
      const field=by('guide-prompt-'+id);
      const note=by('guide-copied-'+id);
      try{
        if(typeof clipboard?.writeText!=='function')throw Error('unavailable');
        await clipboard.writeText(field.value);
        note.textContent='コピーしました。';
      }catch{
        // 折りたたんだ全文を開いて選択し、手動でコピーできるようにする。
        const box=field.closest?.('details');
        if(box)box.open=true;
        field.focus?.();
        field.select?.();
        note.textContent='コピーできませんでした。選択された文章を手動でコピーしてください。';
      }
    };
  }
  draw();
  return {state:()=>state};
}
