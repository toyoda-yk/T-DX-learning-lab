import {esc} from './core.js?v=20261216145541516';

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
  return `<span class="mission-meter"><strong>${percent}%</strong>
    <progress aria-label="達成率" max="100" value="${percent}"></progress>
    <span>${count} / ${tasks.length}</span></span>`;
}

const weekDayNames='日月火水木金土';
function calendarLabel(e){
  const name=e.name.replace(/^第(\d+)回模擬試験$/,'第$1回').replace(/（[^）]*）$/,'');
  const action={exam:name.startsWith('プレ模試')?'':'模擬試験',solo:'模擬試験',final:'',score:'自己採点'};
  const label=action[e.key]??scheduleTypes[e.key][0];
  return [e.group&&groupName(e.group),e.key==='score'?'':name,label,e.title].filter(Boolean).join(' ');
}

// Clip at the visible week and allocate the first row free across the entire span.
export function weekBands(dates,events){
  const rows=[];
  const bands=[];
  for(const [index,event] of events.entries()){
    const columns=dates.flatMap((day,i)=>day&&event.start<=day&&day<=event.end?[i]:[]);
    if(!columns.length)continue;
    const start=columns[0],end=columns.at(-1);
    let row=rows.findIndex(used=>columns.every(i=>!used.has(i)));
    if(row===-1)row=rows.push(new Set())-1;
    for(const i of columns)rows[row].add(i);
    bands.push({index,row,start,end,before:event.start<dates[start],after:event.end>dates[end]});
  }
  return bands;
}
function calendarWeek(dates,events,today){
  const cells=dates.map((date,i)=>`<div class="schedule-day ${date?'':'outside'}" style="grid-column:${i+1}" ${date===today?'aria-current="date"':''}>
    ${date?'<b>'+Number(date.slice(-2))+'</b>':''}</div>`);
  const bands=weekBands(dates,events);
  const buttons=bands.map(({index,row,start,end,before,after})=>{
    const e=events[index];
    const tone=scheduleTypes[e.key][1];
    const extra=e.key==='solo'?'Teams提出':e.key==='score'?'回答送信':'';
    return `<button type="button" class="day-event ${tone}" data-event="${index}" aria-haspopup="dialog"
      style="grid-column:${start+1} / ${end+2};grid-row:${row+2}">
      ${before?'◀ ':''}${esc(calendarLabel(e))}${after?' ▶':''}
      ${extra?'<span class="green">'+extra+'</span>':''}</button>`;
  });
  const tracks=Math.max(1,...bands.map(b=>b.row+1));
  return `<div class="calendar-week" style="--tracks:${tracks}">${cells.join('')}${buttons.join('')}</div>`;
}
export function monthCalendar(month,events,today){
  const [year,m]=month.split('-').map(Number);
  const first=new Date(Date.UTC(year,m-1,1)).getUTCDay();
  const last=new Date(Date.UTC(year,m,0)).getUTCDate();
  const weeks=[];
  for(let start=1-first;start<=last;start+=7){
    const dates=Array.from({length:7},(_,i)=>{
      const n=start+i;
      return n<1||n>last?'':month+'-'+String(n).padStart(2,'0');
    });
    weeks.push(calendarWeek(dates,events,today));
  }
  const legend=[['yellow','模擬試験・プレ模試'],['pink','やり直し提出'],['blue','解説UP予定'],['green','Teams提出・回答送信'],['purple','共通テスト']];
  return `<div class="calendar-key">${legend.map(([tone,label])=>`<span><i class="${tone}"></i>${label}</span>`).join('')}</div>
    <p class="calendar-tip">左右にスクロールして、週の予定を確認できます。</p>
    <div tabindex="0" class="calendar-scroll" role="region" aria-label="${month}の予定">
      <div class="schedule-grid"><div class="calendar-head">${[...weekDayNames].map(x=>'<strong>'+x+'</strong>').join('')}</div>${weeks.join('')}</div>
    </div><dialog class="event-dialog" aria-labelledby="event-title"></dialog>`;
}
function openEvent(dialog,event){
  const [label,tone,detail]=scheduleTypes[event.key];
  dialog.innerHTML=`<h2 id="event-title" class="${tone}">${esc(event.name)} ・ ${label}</h2>
    <strong>${range(event)}　${groupName(event.group)}</strong>
    <p>${esc(event.title)} ${esc(detail)} ${esc(event.detail)}</p>
    ${event.note?'<p class="caution">'+esc(event.note)+'</p>':''}
    <form method="dialog"><button>閉じる</button></form>`;
  dialog.showModal();
}
function missionTask(task,index,exam,today){
  const preparingPaper=!task.key&&task.id.endsWith('/work')&&exam.events.some(e=>e.key==='paper');
  const dates=preparingPaper?exam.events.filter(e=>e.key==='paper'):task.dates;
  const tags=dates.map(d=>{
    const deadline=['paper','teams','send'].includes(d.key)||task.id.endsWith('/teams')||task.id.endsWith('/send');
    const type=deadline?'pink':scheduleTypes[d.key][1];
    const prefix={paper:'提出期限',release:'解説UP予定',send:'回答送信日',teams:'Teams提出',solo:'演習期間',score:'自己採点日'}[d.key]||'受験日';
    const late=task.late&&d.end<today;
    return `<span class="task-date ${type}">${d.group?groupName(d.group)+' ':''}${prefix} ${range(d)}${late?' ・ 期限超過':''}</span>`;
  });
  const hints={exam:'受験日を確認して、試験に取り組みましょう。',solo:'演習期間中に、解説を見る前に自力で解きましょう。',release:'実際に解説が公開されたら、自分の考え方と比べましょう。',final:'本番の日程を確認して受験しましょう。',score:'自分の解答を確認し、得点を計算しましょう。'};
  const note=task.detail||hints[task.key]||(!task.key?'間違えた原因を振り返り、もう一度自分の力で解いてみましょう。':scheduleTypes[task.key][2]);
  return `<label class="task-row"><input type="checkbox" data-task="${task.id}" ${task.checked?'checked':''}>
    <span class="task-copy"><b>${index+1}. ${esc(task.title)}</b>
      <span class="task-tags">${tags.join('')}</span>
      <span>${esc(note)}</span></span></label>`;
}
function missionCard(exam,index,collapsed,today){
  const complete=exam.tasks.length>0&&exam.tasks.every(t=>t.checked);
  const status=complete?'★ MISSION CLEAR!! ★':exam.tasks.some(t=>t.late)?'期限超過あり':'';
  const id='mission-'+exam.id;
  const tone=exam.events.some(e=>e.key==='final')?'purple':['yellow','blue','pink','green'][index%4];
  return `<details class="mission" id="${id}" ${collapsed.has(id)?'':'open'}>
    <summary class="${tone}"><span class="mission-no">MISSION ${String(index+1).padStart(2,'0')}</span>
      <span class="mission-title">${esc(exam.name)}</span>${meter(exam.tasks)}
      ${status?'<span class="mission-status">'+status+'</span>':''}</summary>
    ${exam.note?'<p class="caution">'+esc(exam.note)+'</p>':''}
    ${exam.tasks.map((t,i)=>missionTask(t,i,exam,today)).join('')}
  </details>`;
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
  let events=[];
  function render(){
    const view=scheduleView(exams,group,done,today);
    events=view.flatMap(e=>e.events.map(d=>({...d,examId:e.id,name:e.name,note:e.note}))).sort((a,b)=>a.start.localeCompare(b.start));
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
      <div class="row">${classes.map(g=>`<button data-class="${g}" aria-pressed="${group===g}">${g?groupName(g):'全体'}</button>`).join('')}<a class="mission-jump" href="#missions">MY MISSION ↓</a></div>
      <p role="status">${warning}</p>
      <div class="row">${list.map(x=>`<button data-month="${x}" aria-pressed="${x===month}">${x.slice(0,4)}年${Number(x.slice(5))}月</button>`).join('')}</div>
      ${month?monthCalendar(month,events,today):'<p>予定はありません。</p>'}
      <p>予定を開くと期間と提出先を確認できます。解説UP予定は公開の確定を示しません。</p>
      <h2 id="missions">MY MISSION</h2><p>自己管理用のチェックです。Teams提出や回答送信とは連動しません。記録はこのブラウザーに保存されます。</p>
      <div class="total">共通テストまでの全体達成率 ${meter(tasks)}</div>
      ${view.map((exam,i)=>missionCard(exam,i,collapsed,today)).join('')}</section>`;

  }
  root.onclick=event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.dataset.event!==undefined){
      openEvent(root.querySelector('.event-dialog'),events[Number(button.dataset.event)]);
      return;
    }
    if(button.closest?.('dialog'))return;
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
