import {lessonView,learningViews} from './student.mjs';
import {esc} from './core.mjs';
const app = document.querySelector('#app');
const teacherEntry=document.querySelector('#teacher-entry');
if(new URLSearchParams(location.search).has('lesson'))teacherEntry.hidden=true;
if(teacherEntry.hasAttribute('data-local-preview')){
  teacherEntry.href='http://127.0.0.1:4174/teacher/';
  teacherEntry.removeAttribute('aria-haspopup');
}else{
  teacherEntry.onclick=event=>{
    event.preventDefault();
    document.querySelector('#teacher-guide').showModal();
  };
}
const catalog = await fetch('./data/catalog.json').then(r=>{
  if (!r.ok) throw Error('教材データを読み込めません。');
  return r.json();
}).catch(()=>null);
const units = [
  ['プログラミング','Programming','code'],
  ['データ分析','Data Analysis','chart'],
  ['ネットワーク','Networks','network'],
  ['データベース','Databases','database'],
  ['コンピュータの仕組み','Computer Systems','computer'],
  ['シミュレーション','Simulation','simulation']
];

function examCard(lesson,latest){
  const url='?lesson='+encodeURIComponent(lesson.id);
  return `<article class="panel ${latest?'cover':''}"><div class="cover-head"><div><h3>${esc(lesson.title)}</h3><p>${esc(lesson.summary)}</p></div></div>
  <details ${latest?'open':''}><summary>復習メニュー</summary><div class="actions">${learningViews.map(({id,label,art,description})=>`<a class="action-card" href="${url}&amp;view=${id}"><img src="./art/${art}.webp" alt=""><span class="action-title">${label}</span><span class="action-description">${description}</span></a>`).join('')}</div></details></article>`;
}

function unitCard([name,subtitle,art]){
  const lessons=catalog.lessons.filter(x=>x.category===name);
  return `<article class="panel unit"><img src="./art/${art}.webp" alt="" loading="lazy"><h3>${name}</h3><p class="unit-subtitle" lang="en">${subtitle}</p>
  <div class="unit-lessons">${lessons.map(x=>`<p><a href="?lesson=${encodeURIComponent(x.id)}">${esc(x.title)}</a></p>`).join('')||'<p class="muted">準備中</p>'}</div></article>`;
}
function home(){
  const exams = catalog.lessons.filter(x=>x.category==='模試'||x.category==='考査').sort((a,b)=>a.order-b.order || b.date.localeCompare(a.date));
  return `<h1 class="sr">情報Ⅰ 学習LAB</h1><section class="hero"><picture><source media="(max-width: 500px)" srcset="./art/logo.webp"><img src="./art/banner.webp" alt="情報Ⅰ 学習LAB。分からないを、分かるに。分かるを、解けるに。"></picture></section>
  <section class="section" id="exams"><span class="eyebrow">EXAM REVIEW</span><h2>模擬試験・考査の振り返り</h2>
  ${exams.map((lesson,i)=>examCard(lesson,i===0)).join('')||'<p>準備中</p>'}</section>
  <section class="section" id="units"><span class="eyebrow">BY TOPIC</span><h2>単元別学習コンテンツ</h2><div class="grid">${units.map(unitCard).join('')}</div></section>`;
}
if(catalog){
  const params = new URLSearchParams(location.search);
  const lesson = catalog.lessons.find(x=>x.id===params.get('lesson'));
  document.querySelector('#footer').textContent = catalog.settings.footer;
  if(lesson) lessonView(app,lesson,params.get('view'));
  else if(params.has('lesson')) app.innerHTML='<section class="sub"><h1>教材が見つかりません</h1><a href="./">TOPへ戻る</a></section>';
  else {
    app.innerHTML=home();
    if(['#exams','#units'].includes(location.hash)) document.getElementById(location.hash.slice(1)).scrollIntoView();
  }
}else app.querySelector('[role=status]').textContent='教材を読み込めません。ページを再読み込みしてください。';
