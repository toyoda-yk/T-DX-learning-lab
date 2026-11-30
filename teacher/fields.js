import {esc,examCategories,examCategory} from '../core.js?v=20261130035605497';
import {coachUnitFromQuestion} from '../catalog.js?v=20261130035605497';

const field=(key,label,value='',type='text')=>`<label>${label}
  ${type==='textarea'? `<textarea rows="3" data-field="${key}">${esc(value)}</textarea>`
    : `<input type="${type}" data-field="${key}" value="${esc(value)}">`}
  </label>`;
const check=(key,label,value)=>`<label><input type="checkbox" data-field="${key}" ${value?'checked':''}> ${label}</label>`;
const options=(values,selected)=>values.map(([value,label])=>`<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`).join('');
const select=(key,label,values,value)=>`<label>${label} <select data-field="${key}">${options(values,value)}</select></label>`;
const categories=examCategories.map(category=>[category,category]);
const approvedCount=questions=>questions.filter(q=>q.approved===true).length;
const countLabel=(approved,total)=>`公開指定済み ${approved} / ${total}`;
const groupLabel=(g,i)=>{
  const questions=g.questions||[];
  return `${g.label||'大問 '+(i+1)}（${countLabel(approvedCount(questions),questions.length)}）`;
};
const questionLabel=(q,i)=>`${q.label||'小問 '+(i+1)}（${q.approved===true?'公開指定済み':'未指定'}）`;

export function lessonFields(root,editor){
  let groupIndex=0,questionIndex=0,coachIndex=0;
  const lesson=()=>JSON.parse(editor.value);
  const group=l=>l.groups?.[groupIndex];
  const question=l=>group(l)?.questions?.[questionIndex];
  const write=l=>{editor.value=JSON.stringify(l,null,2);};

  function show(active,reset=false){
    root.hidden=!active;
    if(!active)return;
    if(reset){groupIndex=0;questionIndex=0;coachIndex=0;}
    let l;
    try{l=lesson();}catch{root.hidden=true;return;}
    if(!l||!Array.isArray(l.groups)){root.hidden=true;return;}
    if(groupIndex>=l.groups.length)groupIndex=0;
    const g=group(l);
    if(questionIndex>=g?.questions?.length)questionIndex=0;
    const q=question(l);
    const questions=l.groups.flatMap(group=>group.questions||[]);
    const approved=approvedCount(questions);
    const category=examCategory(l.category);
    const categoryOptions=examCategories.includes(category)?categories:[['','選択してください'],...categories];
    root.innerHTML=`<fieldset><legend>教材情報</legend><div class="row">
      ${field('lesson.id','教材ID',l.id)}${field('lesson.title','教材名',l.title)}
      ${select('lesson.category','カテゴリ',categoryOptions,category)}
      ${field('lesson.year','年度',l.year,'number')}${field('lesson.date','実施時期（例 2026-11）',l.date)}${field('lesson.order','表示順',l.order,'number')}
      </div>${field('lesson.summary','概要',l.summary,'textarea')}
      ${check('lesson.approved','内容確認済み',l.approved)}${check('lesson.rightsApproved','権利確認済み',l.rightsApproved)}
      ${check('lesson.published','公開用カタログに含める',l.published)}
      </fieldset>
      <fieldset class="question-publication"><legend>小問の一括公開設定</legend>
        <p>この教材のすべての大問が対象です。個別の指定は下の小問欄で変更できます。</p>
        <div class="row">
          <button type="button" data-question-publication="all" ${questions.length?'':'disabled'}>全小問を公開指定する</button>
          <button type="button" data-question-publication="none" ${questions.length?'':'disabled'}>全小問の公開指定を解除する</button>
        </div>
        <p class="question-publication-count" role="status" data-publication-count>${countLabel(approved,questions.length)}</p>
        <progress aria-label="この教材の小問の公開指定状況" data-publication-progress max="${questions.length||1}" value="${approved}"></progress>
        <p>変更は「検証して保存」で保存されます。教材全体の確認・公開設定は上の「教材情報」で指定します。</p>
      </fieldset>
      <fieldset><legend>大問・小問</legend><div class="row">
        ${l.groups.length?select('pickGroup','大問',l.groups.map((x,i)=>[i,groupLabel(x,i)]),groupIndex):''}
        <button type="button" data-add="group">大問を追加</button>
        ${g?.questions?.length?select('pickQuestion','小問',g.questions.map((x,i)=>[i,questionLabel(x,i)]),questionIndex):''}
        ${g?'<button type="button" data-add="question">小問を追加</button>':''}
      </div>
      ${g?`<div class="row">${field('group.label','大問名',g.label)}${field('group.topic','単元・テーマ',g.topic)}</div>`:''}
      ${q?`<div class="row">${field('question.label','小問名',q.label)}${field('question.symbols','解答記号',q.symbols)}${field('question.pages','参照ページ',q.pages)}</div>
        ${field('question.goal','学習目標',q.goal)}${check('question.approved','この小問の活動を公開用カタログに含める',q.approved===true)}`:''}
      </fieldset>
      ${q?activities(l,g,q):''}`;
  }

  function coachFields(coach,split){
    return `${field('coach.first','最初の問い',coach.first)}
      ${field('coach.context','問題固有の設定・条件の要約',coach.context,'textarea')}
      ${field('coach.foundation','必要な基礎知識',coach.foundation,'textarea')}
      ${field('coach.reading','図表・プログラムの読み取り方',coach.reading,'textarea')}
      ${field('coach.reasoning','判断手順（答えの記載は不要）',coach.reasoning,'textarea')}
      ${check('coach.materialsRequired','追加参照資料が必要',coach.materialsRequired)}
      ${field('coach.materialsNote','追加参照資料の案内文（必要にチェックした場合は必須）',coach.materialsNote,'textarea')}
      ${field('coach.hints','段階別ヒント（1行に1つ）',coach.hints?.join('\n'),'textarea')}
      ${field('coach.focus','着目箇所',coach.focus)}
      ${field('coach.misconception','つまずきの仮説',coach.misconception)}
      ${field('coach.check','理解の確認方法',coach.check)}
      ${field('coach.reflection','振り返りの促し方',coach.reflection)}
      ${split?field('coach.dependency','前後の学習単位との関係',coach.dependency,'textarea'):''}`;
  }

  function activities(l,g,q){
    const practice=q.practice||{};
    const split=Boolean(q.coachUnits?.length);
    if(split&&coachIndex>=q.coachUnits.length)coachIndex=0;
    const coach=split?q.coachUnits[coachIndex]:q;
    return `<details><summary>AI伴走型やり直し</summary>
      <p>最初は理解度を尋ね、ヒントは答えを示さず一段ずつ用意します。</p>
      <div class="row">
      ${split?select('pickCoach','学習単位',q.coachUnits.map((u,i)=>[i,`${u.label}（${u.symbols}）｜${u.goal}`]),coachIndex):''}
      <button type="button" data-add="coach">学習単位を追加</button>
      ${split?'<button type="button" data-add="remove-coach">この学習単位を削除</button>':''}
      </div>
      <p>学習単位を初めて追加すると、登録済みの伴走を先頭の単位に引き継ぎます。類題ごとに対応する学習単位を選べます。</p>
      ${split?`<div class="row">${field('coach.label','枝問・学習単位名',coach.label)}
      ${field('coach.symbols','学習単位の解答記号',coach.symbols)}
      ${field('coach.pages','学習単位の参照ページ',coach.pages)}</div>
      ${field('coach.goal','学習単位のテーマ',coach.goal)}`:''}
      ${coachFields(coach,split)}
      ${field('lesson.rules','教材全体の追加指示',l.rules,'textarea')}
      ${field('group.rules','大問・単元の追加指示',g.rules,'textarea')}
      </details><details><summary>解説Webアプリ</summary>
      <p>テーマ別の実験教材 ${q.labUnits?.length||0}件。追加・編集する場合は「JSONを直接編集」で、この小問の <code>labUnits</code> を設定してください。</p>
      ${select('lab','体験教材',[['','未登録'],['board','既存の盤面デモ'],['prediction','予想ステップ付きの表'],['link','Webアプリへのリンク']],q.lab?.type||'')}
      ${q.lab?.type==='prediction'?'<p>表と予想ステップの詳細は「JSONを直接編集」で編集できます。</p>':''}
      ${q.lab?.type==='link'?field('lab.url','予想してから操作できるWebアプリのHTTPS URL',q.lab.url,'url'):''}
      </details><details><summary>確認・類題演習</summary>
      <button type="button" data-add="exercise">学習単位に類題を追加</button>
      ${(q.exercises||[]).map((e,i)=>{
        const k='exercise.'+i+'.';
        return '<details><summary>'+esc('LEVEL '+e.level+' ｜ '+(e.prompt||'新しい類題'))+'</summary>'+
          select(k+'coachId','対応する学習単位',(q.coachUnits||[q]).map(u=>[u.coachId,u.label+' ｜ '+u.goal]),e.coachId)+
          select(k+'level','難易度',[[1,'基礎確認'],[2,'類題演習'],[3,'実践演習']],e.level)+
          field(k+'prompt','問題文',e.prompt,'textarea')+field(k+'options','選択肢（1行に1つ）',e.options.join('\n'),'textarea')+
          field(k+'answer','正しい番号（先頭は1）',Number.isInteger(e.answer)?e.answer+1:'','number')+
          field(k+'hint','再挑戦のヒント',e.hint,'textarea')+field(k+'explanation','解答根拠',e.explanation,'textarea')+
          field(k+'table','表（先頭行は見出し、各行のセルはタブで区切る）',e.table?.map(row=>row.join('\t')).join('\n'),'textarea')+
          check(k+'plot','この3列表を散布図にも表示（点名・数値・数値）',e.plot)+
          field(k+'code','プログラム（改行・字下げを保持）',e.code,'textarea')+
          field(k+'labModel','関連する実験のモデル名（任意）',e.labModel)+
          '<button type="button" data-add="remove-exercise" data-index="'+i+'">この類題を削除</button></details>';
      }).join('')}
      ${check('practice','従来形式の小問全体の類題',q.practice)}
      ${q.practice?`${field('practice.prompt','問題文',practice.prompt,'textarea')}
      ${field('practice.options','選択肢（1行に1つ）',practice.options?.join('\n'),'textarea')}
      ${field('practice.answer','正しい選択肢の番号（先頭は1）',Number.isInteger(practice.answer)?practice.answer+1:'','number')}
      ${field('practice.hint','誤答時のヒント',practice.hint,'textarea')}
      ${field('practice.explanation','正答後の解説',practice.explanation,'textarea')}`:''}</details>`;
  }

  function refresh(openLabel){
    const opened=new Set(Array.from(root.querySelectorAll('details[open]'),d=>d.firstElementChild.textContent));
    show(true);
    for(const d of root.querySelectorAll('details')){
      const label=d.firstElementChild.textContent;
      d.open=opened.has(label)||label===openLabel;
    }
  }

  function updatePublication(l){
    const questions=l.groups.flatMap(g=>g.questions||[]);
    const approved=approvedCount(questions);
    root.querySelector('[data-publication-count]').textContent=countLabel(approved,questions.length);
    root.querySelector('[data-publication-progress]').value=approved;
    const groups=root.querySelector('[data-field="pickGroup"]');
    if(groups)l.groups.forEach((g,i)=>{groups.options[i].textContent=groupLabel(g,i);});
    const picker=root.querySelector('[data-field="pickQuestion"]');
    if(picker)group(l).questions.forEach((q,i)=>{picker.options[i].textContent=questionLabel(q,i);});
  }

  root.onclick=event=>{
    const publication=event.target.dataset.questionPublication;
    if(publication==='all'||publication==='none'){
      const l=lesson();
      const approved=publication==='all';
      let changed=false;
      for(const g of l.groups){
        for(const q of g.questions||[]){
          if((q.approved===true)===approved)continue;
          q.approved=approved;
          changed=true;
        }
      }
      if(!changed)return;
      write(l);
      const checkbox=root.querySelector('[data-field="question.approved"]');
      if(checkbox)checkbox.checked=approved;
      updatePublication(l);
      return;
    }
    const kind=event.target.dataset.add;
    if(!kind)return;
    const l=lesson();
    if(kind==='exercise'||kind==='remove-exercise'){
      const q=question(l);
      if(kind==='exercise'){
        const u=q.coachUnits?.[0]||q;
        u.coachId||=crypto.randomUUID();
        (q.exercises||=[]).push({id:crypto.randomUUID(),coachId:u.coachId,level:2,prompt:'',options:[],hint:'',explanation:''});
      }else{
        if(!confirm('この類題を削除しますか？'))return;
        q.exercises.splice(Number(event.target.dataset.index),1);
        if(!q.exercises.length)delete q.exercises;
      }
      write(l);refresh('確認・類題演習');
      if(kind==='exercise'){
        const input=root.querySelector('[data-field="exercise.'+(q.exercises.length-1)+'.prompt"]');
        input.closest('details').open=true;input.focus();
      }
      return;
    }
    if(kind==='coach'||kind==='remove-coach'){
      const q=question(l);
      if(kind==='coach'){
        if(!q.coachUnits){
          q.coachUnits=q.first?.trim()||q.exercises?.length?[coachUnitFromQuestion(q)]:[];
        }
        q.coachUnits.push({coachId:crypto.randomUUID(),label:q.label,symbols:'',pages:q.pages,goal:'',first:''});
        coachIndex=q.coachUnits.length-1;
      }else{
        if(!confirm('この学習単位を削除しますか？'))return;
        q.coachUnits.splice(coachIndex,1);
        if(!q.coachUnits.length)delete q.coachUnits;
        coachIndex=0;
      }
      write(l);refresh('AI伴走型やり直し');root.querySelector('[data-add="coach"]').focus();
      return;
    }
    coachIndex=0;
    if(kind==='group'){
      l.groups.push({label:'第'+(l.groups.length+1)+'問',topic:'',questions:[]});
      groupIndex=l.groups.length-1;
      questionIndex=0;
    }else{
      const g=group(l);
      g.questions.push({coachId:crypto.randomUUID(),label:'問'+(g.questions.length+1),symbols:'',pages:'',goal:'',approved:false});
      questionIndex=g.questions.length-1;
    }
    write(l);show(true);
    root.querySelector(kind==='group'?'[data-field="group.topic"]':'[data-field="question.symbols"]').focus();
  };

  root.oninput=event=>{
    const input=event.target;
    const key=input.dataset.field;
    if(!key)return;
    const l=lesson(),g=group(l),q=question(l);
    const value=input.value;
    if(['pickGroup','pickQuestion','pickCoach'].includes(key)){
      if(key==='pickCoach')coachIndex=Number(value);
      else{
        coachIndex=0;
        if(key==='pickGroup'){groupIndex=Number(value);questionIndex=0;}
        else questionIndex=Number(value);
      }
      refresh(key==='pickCoach'?'AI伴走型やり直し':'');
      root.querySelector('[data-field="'+key+'"]').focus();
      return;
    }
    if(key.startsWith('exercise.')){
      const [,i,k]=key.split('.'),e=q.exercises[i];
      if(k==='options')e.options=value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
      else if(k==='plot'){if(input.checked)e.plot=true;else delete e.plot;}
      else if(k==='level')e.level=Number(value);
      else if(k==='answer'){if(value==='')delete e.answer;else e.answer=Number(value)-1;}
      else if(k==='table'){if(value.trim())e.table=value.split(/\r?\n/).map(row=>row.split('\t'));else delete e.table;}
      else if((k==='labModel'||k==='code')&&!value.trim())delete e[k];
      else e[k]=value;
      write(l);return;
    }
    if(key==='lab'||key==='practice'){
      const enabled=key==='lab'?value:input.checked;
      if(!enabled)delete q[key];
      else if(key==='practice')q.practice={prompt:'',options:[],explanation:''};
      else if(value==='prediction')q.lab={type:value,title:'',intro:'',columns:[],rows:[],steps:[]};
      else q.lab={type:value};
      write(l);
      refresh(key==='lab'?'解説Webアプリ':'確認・類題演習');
      root.querySelector('[data-field="'+key+'"]').focus();
      return;
    }
    const [scope,property]=key.split('.');
    const object={lesson:l,group:g,question:q,coach:q?.coachUnits?.[coachIndex]||q,lab:q?.lab,practice:q?.practice}[scope];
    if(input.type==='checkbox')object[property]=input.checked;
    else if(property==='hints'||property==='options')object[property]=value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    else if(input.type==='number'){
      if(value==='')delete object[property];
      else object[property]=Number(value)-(property==='answer'?1:0);
    }else if(['first','focus','misconception','check','reflection','rules','hint','context','foundation','reading','reasoning','materialsNote','dependency'].includes(property)&&!value.trim())delete object[property];
    else object[property]=value;
    if(key==='group.label'||key==='question.label'||key==='question.approved')updatePublication(l);
    if(scope==='coach'&&q.coachUnits&&['label','symbols','goal'].includes(property)){
      root.querySelector('[data-field="pickCoach"]').selectedOptions[0].textContent=`${object.label}（${object.symbols}）｜${object.goal}`;
    }
    write(l);
  };
  return show;
}
