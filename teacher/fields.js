import {esc,examCategories,examCategory} from '../core.js';

const field=(key,label,value='',type='text')=>`<label>${label}
  ${type==='textarea'? `<textarea rows="3" data-field="${key}">${esc(value)}</textarea>`
    : `<input type="${type}" data-field="${key}" value="${esc(value)}">`}
  </label>`;
const check=(key,label,value)=>`<label><input type="checkbox" data-field="${key}" ${value?'checked':''}> ${label}</label>`;
const options=(values,selected)=>values.map(([value,label])=>`<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`).join('');
const select=(key,label,values,value)=>`<label>${label} <select data-field="${key}">${options(values,value)}</select></label>`;
const categories=examCategories.map(category=>[category,category]);

export function lessonFields(root,editor){
  let groupIndex=0,questionIndex=0;
  const lesson=()=>JSON.parse(editor.value);
  const group=l=>l.groups?.[groupIndex];
  const question=l=>group(l)?.questions?.[questionIndex];
  const write=l=>{editor.value=JSON.stringify(l,null,2);};

  function show(active,reset=false){
    root.hidden=!active;
    if(!active)return;
    if(reset){groupIndex=0;questionIndex=0;}
    let l;
    try{l=lesson();}catch{root.hidden=true;return;}
    if(!l||!Array.isArray(l.groups)){root.hidden=true;return;}
    if(groupIndex>=l.groups.length)groupIndex=0;
    const g=group(l);
    if(questionIndex>=g?.questions?.length)questionIndex=0;
    const q=question(l);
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
      <fieldset><legend>大問・小問</legend><div class="row">
        ${l.groups.length?select('pickGroup','大問',l.groups.map((x,i)=>[i,x.label||'大問 '+(i+1)]),groupIndex):''}
        <button type="button" data-add="group">大問を追加</button>
        ${g?.questions?.length?select('pickQuestion','小問',g.questions.map((x,i)=>[i,x.label||'小問 '+(i+1)]),questionIndex):''}
        ${g?'<button type="button" data-add="question">小問を追加</button>':''}
      </div>
      ${g?`<div class="row">${field('group.label','大問名',g.label)}${field('group.topic','単元・テーマ',g.topic)}</div>`:''}
      ${q?`<div class="row">${field('question.label','小問名',q.label)}${field('question.symbols','解答記号',q.symbols)}${field('question.pages','参照ページ',q.pages)}</div>
        ${field('question.goal','学習目標',q.goal)}${check('question.approved','この小問の活動を公開用カタログに含める',q.approved)}`:''}
      </fieldset>
      ${q?activities(l,g,q):''}`;
  }

  function activities(l,g,q){
    const practice=q.practice||{};
    return `<details open><summary>AI伴走型やり直し</summary>
      <p>最初は理解度を尋ね、ヒントは答えを示さず一段ずつ用意します。</p>
      ${field('question.first','最初の問い',q.first)}
      ${field('question.context','問題固有の設定・条件の要約',q.context,'textarea')}
      ${field('question.foundation','必要な基礎知識',q.foundation,'textarea')}
      ${field('question.reading','図表・プログラムの読み取り方',q.reading,'textarea')}
      ${field('question.reasoning','判断手順（答えの記載は不要）',q.reasoning,'textarea')}
      ${check('question.materialsRequired','追加参照資料が必要',q.materialsRequired)}
      ${field('question.materialsNote','追加参照資料の案内文（必要にチェックした場合は必須）',q.materialsNote,'textarea')}
      ${field('question.hints','段階別ヒント（1行に1つ）',q.hints?.join('\n'),'textarea')}
      ${field('question.focus','着目箇所',q.focus)}
      ${field('question.misconception','つまずきの仮説',q.misconception)}
      ${field('question.check','理解の確認方法',q.check)}
      ${field('question.reflection','振り返りの促し方',q.reflection)}
      ${field('lesson.rules','教材全体の追加指示',l.rules,'textarea')}
      ${field('group.rules','大問・単元の追加指示',g.rules,'textarea')}
      </details><details><summary>解説Webアプリ</summary>
      ${select('lab','体験教材',[['','未登録'],['board','既存の盤面デモ'],['prediction','予想ステップ付きの表'],['link','Webアプリへのリンク']],q.lab?.type||'')}
      ${q.lab?.type==='prediction'?'<p>表と予想ステップの詳細は「JSONを直接編集」で編集できます。</p>':''}
      ${q.lab?.type==='link'?field('lab.url','予想してから操作できるWebアプリのHTTPS URL',q.lab.url,'url'):''}
      </details><details><summary>確認・類題演習</summary>
      ${check('practice','類題を登録する',q.practice)}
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

  root.onclick=event=>{
    const kind=event.target.dataset.add;
    if(!kind)return;
    const l=lesson();
    if(kind==='group'){
      l.groups.push({label:'第'+(l.groups.length+1)+'問',topic:'',questions:[]});
      groupIndex=l.groups.length-1;
      questionIndex=0;
    }else{
      const g=group(l);
      g.questions.push({label:'問'+(g.questions.length+1),symbols:'',pages:'',goal:'',approved:false});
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
    if(key==='pickGroup'||key==='pickQuestion'){
      if(key==='pickGroup'){groupIndex=Number(value);questionIndex=0;}
      else questionIndex=Number(value);
      show(true);
      root.querySelector('[data-field="'+key+'"]').focus();
      return;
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
    const object={lesson:l,group:g,question:q,lab:q?.lab,practice:q?.practice}[scope];
    if(input.type==='checkbox')object[property]=input.checked;
    else if(property==='hints'||property==='options')object[property]=value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    else if(input.type==='number'){
      if(value==='')delete object[property];
      else object[property]=Number(value)-(property==='answer'?1:0);
    }else if(['first','focus','misconception','check','reflection','rules','hint','context','foundation','reading','reasoning','materialsNote'].includes(property)&&!value.trim())delete object[property];
    else object[property]=value;
    if((scope==='group'||scope==='question')&&property==='label'){
      const picker=root.querySelector('[data-field="'+(scope==='group'?'pickGroup':'pickQuestion')+'"]');
      if(picker?.selectedOptions[0])picker.selectedOptions[0].textContent=value||'名称未入力';
    }
    write(l);
  };
  return show;
}
