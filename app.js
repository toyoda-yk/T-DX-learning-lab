import {mountSchedule} from './schedule.js?v=20261216130134278';
import {lessonView} from './student.js?v=20261216130134278';
import {esc,examCategory,examCategories} from './core.js?v=20261216130134278';
import {bindTeacherLogin} from './teacher-access.js?v=20261216130134278';
const app = document.querySelector('#app');
const teacherEntry=document.querySelector('#teacher-entry');
const params=new URLSearchParams(location.search);
if(params.has('lesson'))teacherEntry.hidden=true;
bindTeacherLogin(teacherEntry,document.querySelector('#teacher-guide'),'./teacher/');
const catalogPath = params.has('lesson')&&params.get('view')==='slides' ? './data/catalog.json' : app.dataset.catalogIndex||'./data/catalog.json';
const catalog = await fetch(catalogPath,{cache:'no-store'}).then(r=>{
  if (!r.ok) throw Error('教材データを読み込めません。');
  return r.json();
}).catch(()=>null);
const examArt=[
  ['external','chart','ベネッセ・駿台などの外部模試'],
  ['classroom','try','授業内の共通テスト模擬問題など'],
  ['term','exam-book','中間考査・期末考査など']
];
const exams=(catalog?.lessons || []).filter(lesson=>examCategories.includes(examCategory(lesson.category)));

function examSection(category,index){
  const [id,art,description]=examArt[index];
  const lessons=exams.filter(lesson=>examCategory(lesson.category)===category)
    .sort((a,b)=>b.year-a.year || a.order-b.order || b.date.localeCompare(a.date));
  const years=[...new Set(lessons.map(lesson=>lesson.year))];
  return `<section class="exam-category exam-category--${id}" aria-labelledby="title-${id}">
    <div class="exam-category-heading">
      <img src="./art/${art}.webp" alt="" loading="lazy">
      <h3 id="title-${id}">${category}のやり直し</h3>
      <p>${description}</p>
    </div>
    <div class="exam-list">${years.map(year=>`<section><h4>${esc(year)}年度</h4><ul>${lessons.filter(lesson=>lesson.year===year).map(lesson=>`<li>
      <a class="exam-link" href="?lesson=${encodeURIComponent(lesson.id)}"><strong>${esc(lesson.title)}</strong><span>${esc(lesson.summary)}</span></a>
      </li>`).join('')}</ul></section>`).join('')||'<p class="muted">教材準備中</p>'}</div>
  </section>`;
}
function home(){
  return `<h1 class="sr">情報Ⅰ 学習LAB</h1><section class="hero"><picture><source media="(max-width: 500px)" srcset="./art/logo.webp"><img src="./art/banner.webp" alt="情報Ⅰ 学習LAB。分からないを、分かるに。分かるを、解けるに。"></picture></section>
  <a class="schedule-link" href="?schedule"><small>MY MISSION</small><span><span class="calendar-icon" aria-hidden="true"></span>学習スケジュール</span> <span aria-hidden="true">→</span></a>
  <section class="section" id="exams"><span class="eyebrow">EXAM REVIEW</span><h2>試験のやり直し</h2>
    <p class="exam-intro">つまずいたところから考え直し、次は自力で解けるように。復習する試験を選んでください。</p>
    <div class="exam-grid">${examCategories.map(examSection).join('')}</div>
  </section>`;
}
if(params.has('schedule')){
  document.title='学習スケジュール ｜ 情報Ⅰ 学習LAB';
  mountSchedule(app);
}else if(catalog){
  const lesson = exams.find(x=>x.id===params.get('lesson'));
  document.querySelector('#footer').textContent = catalog.settings.footer;
  if(lesson) lessonView(app,lesson,params.get('view'));
  else if(params.has('lesson')) app.innerHTML='<section class="sub"><h1>教材が見つかりません</h1><a href="./">TOPへ戻る</a></section>';
  else {
    app.innerHTML=home();
    if(location.hash==='#exams') document.getElementById('exams').scrollIntoView();
  }
}else app.querySelector('[role=status]').textContent='教材を読み込めません。ページを再読み込みしてください。';
