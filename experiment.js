import {esc} from './core.js?v=20261201205555864';
import {runExperiment} from './experiment-models.js?v=20261201205555864';

import {labStart,labFinish,hintSteps} from './learning-ui.js?v=20261201205555864';

function conditionDiagram(model,values){
  if(model==='pixels'){
    const [width,height,colors]=values;
    const cols=Math.min(24,width),rows=Math.min(16,height);
    const cells=Array.from({length:cols*rows},(_,i)=>{
      const shade=(Math.floor(i/cols)*3+i%cols)%colors;
      return '<i style="background:hsl('+Math.round(shade*360/colors)+' 75% 55%)"></i>';
    }).join('');
    return `<figure class="study-figure"><div class="pixel-grid" aria-hidden="true" style="--cols:${cols}">${cells}</div><figcaption>1マスが1画素。横 ${width} × 縦 ${height}、使える色は ${colors} 色です。${width>cols||height>rows?'図は左上の一部です。':''}</figcaption></figure>`;
  }
  if(model==='hub'){
    const [a,used,b,links]=values;
    const hub=(name,total,terminals)=>`<div class="hub-node"><strong>ハブ ${name}</strong><div class="hub-ports">${Array.from({length:total},(_,i)=>i<links?'◆':i<links+terminals?'●':'□').map(mark=>'<b>'+mark+'</b>').join('')}</div></div>`;
    return `<figure class="study-figure"><div class="hub-diagram">${hub('A',a,used)}<div class="hub-wire" aria-label="接続ケーブル ${links} 本">${'<i></i>'.repeat(links)}</div>${hub('B',b,0)}</div><figcaption>◆ ハブ間の接続口　● 端末を接続　□ 空きポート</figcaption></figure>`;
  }
  return '';
}

function experimentTable({columns,rows}){
  return `<div class="lab-table ${columns.includes('行検査')?'bit-grid':columns[0]?.includes?.('＼')?'board-grid':''}" role="region" aria-label="条件や結果の表" tabindex="0"><table>
    <thead><tr>${columns.map(value=>`<th scope="col">${esc(value)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row=>`<tr>${row.map((value,i)=>{
      const color=['開','追加','数える'].includes(value)?'lab-active':['穴','重複','参照しない','欠損','範囲外'].includes(value)?'lab-flag':'';
      const tag=i===0?'th':'td';
      return `<${tag}${i===0?' scope="row"':''} class="${color}">${esc(value)}</${tag}>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function experimentPlot(points){
  return `<figure class="lab-chart"><div class="lab-scatter" aria-hidden="true">
    ${points.map(([x,y])=>`<span style="left:${x*10}%;bottom:${y*10}%"></span>`).join('')}
    </div><figcaption>横・縦ともに0〜10。1点は1地区です。座標は条件表で確認できます。</figcaption></figure>`;
}

function experimentNumber(text){
  const value=text.trim().replace(/[０-９]/g,d=>String(d.charCodeAt(0)-0xff10)).replace('−','-');
  return /^-?\d+$/.test(value)?Number(value):NaN;
}

export function experiment(body,lab){
  const input=lab.choices
    ?`<select required name="guess"><option value="">予想を選ぶ</option>${lab.choices.map(v=>`<option>${esc(v)}</option>`).join('')}</select>`
    :'<input required name="guess" autocomplete="off" placeholder="整数で入力">';
  body.innerHTML=labStart('<p>'+esc(lab.intro)+'</p>',
    `<label>試す条件<select id="experiment-case">${lab.cases.map(({label},i)=>`<option value="${i}">${esc(label)}</option>`).join('')}</select></label><div class="study-pair" id="experiment-input"></div>`,
    '<label>'+esc(lab.prompt)+input+'</label>'+hintSteps('条件を一つ選び、何を表す値か言葉にしてみよう。',lab.focus),
    '<div class="row"><button>予想して実行</button><button type="button" class="secondary" id="experiment-reset">リセット</button></div><p role="status" id="experiment-status"></p>');
  const form=body.querySelector('form'), guess=form.elements.guess;
  const scenario=body.querySelector('#experiment-case'), result=body.querySelector('.study-outcome'), status=body.querySelector('#experiment-status');
  let current;
  function clear(){
    result.hidden=true;result.replaceChildren();status.textContent='';
  }
  function prepare(){
    const values=lab.cases[Number(scenario.value)].values;
    current=runExperiment(lab.model,values);
    body.querySelector('#experiment-input').innerHTML=experimentTable(current.before)
      +conditionDiagram(lab.model,values)+(current.beforeVisual?experimentTable(current.beforeVisual):'')+(current.plot?experimentPlot(current.plot):'');
    form.reset();form.querySelectorAll('details').forEach(el=>el.open=false);clear();
  }
  scenario.onchange=prepare;
  form.oninput=clear;
  body.querySelector('#experiment-reset').onclick=()=>{scenario.value='0';prepare();guess.focus();};
  form.onsubmit=event=>{
    event.preventDefault();
    const predicted=typeof current.value==='number'?experimentNumber(guess.value):guess.value;
    if(!Number.isFinite(predicted)&&typeof predicted==='number'){
      status.textContent='予想を整数で入力してください。';guess.focus();return;
    }
    labFinish(body,`<div class="study-metrics"><div>予想<strong>${esc(predicted)}</strong></div><div>実行結果<strong>${esc(current.value)}</strong></div></div><p>${predicted===current.value?'予想どおりです。何が手掛かりになりましたか。':'どの段階で予想と差が出ましたか。'}</p>`,
      '<p>'+esc(lab.focus)+'</p>',
      '<div class="study-pair">'+experimentTable(current.after)+'<div><p>'+esc(current.detail)+'</p>'+(current.visual?experimentTable(current.visual):'')+'</div></div>',
      '<button type="button" id="experiment-next">条件を変えて確かめる</button>');
    status.textContent='実行しました。下の予想と結果を比べてみよう。';
    result.querySelector('#experiment-next').onclick=()=>{
      scenario.selectedIndex=(scenario.selectedIndex+1)%scenario.options.length;prepare();scenario.focus();
    };
  };
  prepare();
}
