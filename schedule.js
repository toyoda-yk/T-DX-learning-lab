import {esc} from './core.js?v=20261213071348172';

export const scheduleTypes={
  exam:['試験','yellow',''],
  solo:['自主演習','yellow','各自で取り組み、回答後にTeamsで解答を提出する。'],
  paper:['やり直し提出','pink','やり直しプリントを提出する。'],
  release:['解説UP予定','blue','公開予定日です。実際の公開状況は教材で確認してください。'],
  send:['回答送信','green','T-DXLab問題演習システムにも回答を送信する。'],
  teams:['Teams提出','green','回答後、Teamsで解答を提出する。'],
  final:['共通テスト','purple',''],
  score:['自己採点','green','T-DXLab問題演習システムにも回答を送信する。']
};
const classes=['','3','4','5'];
const groupName=g=>g?g+'組':'全クラス';
const shortDate=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8));
const range=e=>shortDate(e.start)+(e.end===e.start?'':'〜'+shortDate(e.end));
const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
export function checkSchedule(exams){
  function fields(row,names){
    if(Object.keys(row).some(k=>!names.includes(k))||names.some(k=>!Object.hasOwn(row,k)))throw Error('日程の項目が仕様と一致しません。');
  }
  function checkIds(rows){
    if(!Array.isArray(rows))throw Error('日程は配列で指定してください。');
    const seen=new Set();
    for(const row of rows){
      if(typeof row.id!=='string'||!/^[a-z0-9-]+$/.test(row.id)||!row.id||seen.has(row.id))throw Error('IDが不正または重複しています。');
      seen.add(row.id);
    }
  }
  checkIds(exams);
  for(const exam of exams){
    fields(exam,['id','name','note','events','tasks']);
    if(typeof exam.note!=='string'||!exam.name.trim())throw Error('試験名を入力してください。');
    checkIds(exam.events);
    checkIds(exam.tasks);
    for(const e of exam.events){
      fields(e,['id','key','start','end','group','title','detail']);
      if(!Object.values(e).every(v=>typeof v==='string')||!validDate(e.start)||!validDate(e.end)||e.end<e.start||!classes.includes(e.group)||!Object.hasOwn(scheduleTypes,e.key))throw Error(exam.name+' の期間・種類・対象を確認してください。');
    }
    for(const t of exam.tasks){
      fields(t,['id','title','detail','key','due','group']);
      if(typeof t.detail!=='string'||typeof t.key!=='string'||!t.title.trim()||!classes.includes(t.group)||typeof t.due!=='boolean')throw Error('課題名と対象を確認してください。');
      if(t.key&&!exam.events.some(e=>e.key===t.key&&(!t.group||!e.group||t.group===e.group)))throw Error('先に「'+t.title+'」の関連予定を変更してください。');
    }
  }
  return exams;
}
export async function readSchedule(prefix){
  if(typeof previewSchedule!=='undefined')return previewSchedule;
  const response=await fetch(prefix+'data/schedule.json',{cache:'no-store'});
  if(!response.ok)throw Error('日程を読み込めません。');
  return checkSchedule(await response.json());
}
export function scheduleView(exams,group,done,today){
  const matches=row=>!group||!row.group||row.group===group;
  return exams.map(exam=>{
    const events=exam.events.filter(matches).sort((a,b)=>a.start.localeCompare(b.start));
    if(!events.length&&exam.events.length)return null;
    const tasks=exam.tasks.filter(matches).flatMap(task=>{
      const dates=events.filter(e=>e.key===task.key&&(!task.group||!e.group||e.group===task.group));
      if(task.key&&!dates.length)return [];
      const id=exam.id+'/'+task.id;
      const checked=done.has(id);
      return [{...task,id,checked,dates,late:!checked&&task.due&&dates.some(d=>d.end<today)}];
    });
    return {...exam,events,tasks};
  }).filter(e=>e&&(e.events.length||e.tasks.length))
    .sort((a,b)=>(a.events[0]?.start||'9999').localeCompare(b.events[0]?.start||'9999'));
}
function meter(tasks){
  const count=tasks.filter(t=>t.checked).length;
  const percent=tasks.length?Math.round(count*100/tasks.length):0;
  return '<strong>'+percent+'% </strong><progress max="100" value="'+percent+'"></progress> '+count+' / '+tasks.length;
}
export function monthCalendar(month,events,today){
  const [year,m]=month.split('-').map(Number);
  const first=new Date(Date.UTC(year,m-1,1)).getUTCDay();
  const last=new Date(Date.UTC(year,m,0)).getUTCDate();
  const days=Array.from({length:last},(_,i)=>{
    const date=month+'-'+String(i+1).padStart(2,'0');
    const badges=events.filter(e=>e.start<=date&&date<=e.end).map(e=>{
      const [label,tone,detail]=scheduleTypes[e.key];
      const extra=e.key==='solo'?'Teams提出':e.key==='score'?'回答送信':'';
      const title=[['exam','final'].includes(e.key)?'':label,e.title].filter(Boolean).join(' ');
      return `<details class="day-event ${tone}" data-occurrence="${date}/${e.examId}/${e.id}"><summary>${e.group?groupName(e.group)+' ':''}${esc(e.name)} ${esc(title)}
        ${e.end!==e.start&&date===e.start?'<small class="date-range">'+range(e)+'</small>':''}
        ${extra?'<span class="green">'+extra+'</span>':''}</summary>
        <small>${range(e)} ・ ${groupName(e.group)}</small>
        <p>${esc(detail)} ${esc(e.detail)}</p>${e.note?'<b>'+esc(e.note)+'</b>':''}</details>`;
    }).join('');
    return `<div class="schedule-day" style="grid-column:${(first+i)%7+1}" ${today===date?'aria-current="date"':''}><b>${i+1}<span>${'日月火水木金土'[(first+i)%7]}</span></b>${badges}</div>`;
  });
  return '<div class="schedule-grid">'+[...'日月火水木金土'].map(x=>'<strong>'+x+'</strong>').join('')+days.join('')+'</div>';
}
export async function mountSchedule(root){
  let exams;
  try{exams=await readSchedule('./');}catch{root.textContent='日程を読み込めません。再読み込みしてください。';return;}
  const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  const key='lab-schedule:'+location.pathname.replace(/index\.html$/,'');
  let group='',done=new Set(),warning='';
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'{}');
    if(classes.includes(saved.group))group=saved.group;
    done=new Set(saved.done);
  }catch{warning='このブラウザーでは記録を読み込めません。';}
  function save(){
    try{localStorage.setItem(key,JSON.stringify({group,done:[...done]}));}
    catch{warning='保存できません。今回の画面だけに反映されます。';}
  }
  let month=today.slice(0,7);
  function render(){
    const openDays=new Set(Array.from(root.querySelectorAll(".day-event[open]"),el=>el.dataset.occurrence));
    const view=scheduleView(exams,group,done,today);
    const events=view.flatMap(e=>e.events.map(d=>({...d,examId:e.id,name:e.name,note:e.note}))).sort((a,b)=>a.start.localeCompare(b.start));
    const months=new Set();
    for(const e of events){
      const d=new Date(e.start.slice(0,7)+'-01');
      while(d.toISOString().slice(0,7)<=e.end.slice(0,7)){
        months.add(d.toISOString().slice(0,7));d.setUTCMonth(d.getUTCMonth()+1);
      }
    }
    const list=[...months].sort();
    if(!months.has(month))month=list.find(x=>x>=month)||list.at(-1);
    const tasks=view.flatMap(e=>e.tasks);
    const collapsed=new Set(Array.from(root.querySelectorAll('.mission:not([open])'),el=>el.id));
    root.innerHTML=`<section class="sub planner"><a href="./">← TOPへ戻る</a><h1>学習スケジュール</h1>
      <div class="row">${classes.map(g=>`<button data-class="${g}" aria-pressed="${group===g}">${g?groupName(g):'全体'}</button>`).join('')}<a href="#missions">MY MISSION ↓</a></div>
      <p role="status">${warning}</p>
      <div class="row">${list.map(x=>`<button data-month="${x}" aria-pressed="${x===month}">${x.slice(0,4)}年${Number(x.slice(5))}月</button>`).join('')}</div>
      ${month?monthCalendar(month,events,today):'<p>予定はありません。</p>'}
      <p>予定を開くと期間と提出先を確認できます。解説UP予定は公開の確定を示しません。</p>
      <h2 id="missions">MY MISSION</h2><p>自己管理用のチェックです。Teams提出や回答送信とは連動しません。記録はこのブラウザーに保存されます。</p>
      <div class="total">共通テストまでの全体達成率 ${meter(tasks)}</div>
      ${view.map(e=>`<details class="mission" id="mission-${e.id}" ${collapsed.has('mission-'+e.id)?'':'open'}>
        <summary>${esc(e.name)}　${meter(e.tasks)} ${e.tasks.some(t=>t.late)?'期限超過あり':''}</summary>
        ${e.note?'<p class="caution">'+esc(e.note)+'</p>':''}
        ${e.tasks.map(t=>`<label><input type="checkbox" data-task="${t.id}" ${t.checked?'checked':''}> ${esc(t.title)}
          <small>${t.dates.map(d=>(d.group?groupName(d.group)+' ':'')+range(d)+(t.due&&!t.checked&&d.end<today?' 期限超過':'')).join(' ／ ')} ${esc(t.detail)}</small></label>`).join('')}
        </details>`).join('')}</section>`;
    for(const item of root.querySelectorAll('.day-event'))item.open=openDays.has(item.dataset.occurrence);
  }
  root.onclick=event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-class')){group=button.dataset.class;save();}
    if(button.dataset.month)month=button.dataset.month;
    render();
  };
  root.onchange=event=>{
    const id=event.target.dataset.task;
    if(!id)return;
    if(event.target.checked)done.add(id);else done.delete(id);
    save();render();root.querySelector('[data-task="'+id+'"]').focus({preventScroll:true});
  };
  render();
}
