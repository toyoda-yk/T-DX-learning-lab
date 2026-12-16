import {esc} from '../core.js?v=20261216145541516';
import {checkSchedule,readSchedule,scheduleTypes} from '../schedule.js?v=20261216145541516';

export async function mountPlannerEditor(root){
  if(root.dataset.loaded)return;
  root.dataset.loaded='loading';
  const key='lab-plan-draft:'+location.pathname;
  let plan;
  try{plan=await readSchedule('../');}
  catch{delete root.dataset.loaded;root.textContent='公開日程を読み込めません。再度開いてください。';return;}
  const original=structuredClone(plan);
  root.dataset.loaded='true';
  let index=0;
  const options=(pairs,value)=>pairs.map(([v,label])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(label)}</option>`).join('');
  const field=(name,label,value,type='text')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}"></label>`;
  const choose=(name,label,pairs,value)=>`<label>${label}<select name="${name}">${options(pairs,value)}</select></label>`;
  const classes=[['','全クラス'],['3','3組'],['4','4組'],['5','5組']];
  const types=Object.entries(scheduleTypes).map(([k,v])=>[k,v[0]]);
  function draw(message=''){
    const exam=plan[index];
    root.innerHTML=`<h2>学習スケジュール管理</h2>
      <p>公開日程から開始します。編集後は下書きを保存してください。公開するには schedule.json を書き出し、開発リポジトリの site/data/schedule.json を修正ブランチで更新します。確認・マージ後に「情報Ⅰ 学習LABを公開する」を実行してください。</p>
      <div class="row"><button data-op="save">この端末に下書き保存</button><button data-op="restore">下書きを開く</button><button data-op="reset">公開日程に戻す</button><button data-op="export">schedule.json を書き出す</button></div>
      <p role="status">${esc(message)}</p>
      <div class="row">${choose('pick','試験',plan.map((e,i)=>[String(i),e.name||'新規試験']),String(index))}<button data-op="new">試験を追加</button></div>
      ${exam?`<div class="row">${field('name','試験名',exam.name)}${field('note','注意事項',exam.note)}<button data-op="remove">試験を削除</button></div>
      <h3>予定</h3><p>単日は終了日を空欄にできます。複数日は開始日と終了日を指定します。</p>
      ${exam.events.map((e,i)=>`<fieldset class="row" data-list="events" data-index="${i}">
        ${choose('key','種類',types,e.key)}${choose('group','対象',classes,e.group)}
        ${field('start','開始日',e.start,'date')}${field('end','終了日',e.end===e.start?'':e.end,'date')}
        ${field('title','補足見出し',e.title)}${field('detail','詳細',e.detail)}
        <button data-op="delete">予定を削除</button></fieldset>`).join('')}
      <button data-op="events">予定を追加</button>
      <h3>MY MISSION</h3><p>関連予定の種類を選ぶと対象クラスの日付が自動で反映されます。期限に使う場合は期間の最終日を過ぎると期限超過を表示します。</p>
      ${exam.tasks.map((t,i)=>`<fieldset class="row" data-list="tasks" data-index="${i}">
        ${field('title','課題名',t.title)}${field('detail','提出先など',t.detail)}
        ${choose('group','対象',classes,t.group)}${choose('key','関連予定',[['','日付なし'],...types],t.key)}
        <label><input type="checkbox" name="due" ${t.due?'checked':''}>期限に使う</label>
        <button data-op="delete">課題を削除</button></fieldset>`).join('')}
      <button data-op="tasks">課題を追加</button>`:''}`;
  }
  root.oninput=({target})=>{
    if(!target.name)return;
    if(target.name==='pick'){index=Number(target.value);draw();return;}
    const exam=plan[index];
    const box=target.closest('fieldset');
    const item=box?exam[box.dataset.list][box.dataset.index]:exam;
    item[target.name]=target.type==='checkbox'?target.checked:target.value;
    if(box?.dataset.list==='events')item.end=box.querySelector('[name=end]').value||item.start;
    if(target.name==='name')root.querySelector('[name=pick]').selectedOptions[0].textContent=item.name;
    root.querySelector('[role=status]').textContent='編集内容は未保存です。';
  };
  root.onclick=({target})=>{
    const op=target.dataset.op;
    if(!op)return;
    const exam=plan[index];
    try{
      if(op==='save'||op==='export'){
        const json=JSON.stringify(checkSchedule(plan),null,2)+'\n';
        if(op==='save'){localStorage.setItem(key,json);draw('下書きを保存しました。');return;}
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
        a.download='schedule.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return;
      }
      if(op==='restore'||op==='reset'){
        const next=op==='reset'?structuredClone(original):JSON.parse(localStorage.getItem(key)||'null');
        if(!next)throw Error('保存済みの下書きがありません。');
        if(!confirm('現在の編集内容を置き換えますか？'))return;
        plan=checkSchedule(next);index=0;
      }
      if(op==='new'){index=plan.length;plan.push({id:crypto.randomUUID(),name:'新規試験',note:'',events:[],tasks:[]});}
      if(op==='remove'&&confirm('試験と関連する予定・課題を削除しますか？')){plan.splice(index,1);index=0;}
      if(op==='events')exam.events.push({id:crypto.randomUUID(),key:'exam',group:'',start:'',end:'',title:'',detail:''});
      if(op==='tasks')exam.tasks.push({id:crypto.randomUUID(),key:'',group:'',title:'',detail:'',due:false});
      if(op==='delete'&&confirm('この項目を削除しますか？')){
        const box=target.closest('fieldset').dataset;
        exam[box.list].splice(Number(box.index),1);
      }
      draw('変更を残すには下書きを保存してください。');
    }catch(error){root.querySelector('[role=status]').textContent=error.message;}
  };
  draw();
}
