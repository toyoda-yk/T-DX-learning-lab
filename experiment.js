import {esc} from './core.js';
import {runExperiment} from './experiment-models.js';

function experimentTable({columns,rows}){
  return `<div class="lab-table" role="region" aria-label="条件や結果の表" tabindex="0"><table>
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
  body.innerHTML=`<h4>${esc(lab.title)}</h4><p>${esc(lab.intro)}</p>
    <div class="lab-workspace">
      <div><label>試す条件<select id="experiment-case">${lab.cases.map(({label},index)=>`<option value="${index}">${esc(label)}</option>`).join('')}</select></label><div id="experiment-input"></div></div>
      <form><label>${esc(lab.prompt)}
        ${lab.choices?`<select required name="guess"><option value="">予想を選ぶ</option>${lab.choices.map(value=>`<option value="${esc(value)}">${esc(value)}</option>`).join('')}</select>`:'<input name="guess" required inputmode="text" autocomplete="off">'}
      </label><div class="row"><button>予想して実行</button><button type="button" id="experiment-reset">リセット</button></div><p role="status" id="experiment-status"></p></form>
    </div><section id="experiment-result" hidden aria-labelledby="experiment-result-title"></section>`;
  const form=body.querySelector('form'), guess=form.elements.guess;
  const scenario=body.querySelector('#experiment-case'), result=body.querySelector('#experiment-result'), status=body.querySelector('#experiment-status');
  let current;
  function clear(){
    result.hidden=true;result.replaceChildren();status.textContent='';
  }
  function prepare(){
    current=runExperiment(lab.model,lab.cases[Number(scenario.value)].values);
    body.querySelector('#experiment-input').innerHTML=experimentTable(current.before)
      +(current.beforeVisual?experimentTable(current.beforeVisual):'')+(current.plot?experimentPlot(current.plot):'');
    form.reset();clear();
  }
  scenario.onchange=prepare;
  form.oninput=clear;
  body.querySelector('#experiment-reset').onclick=()=>{scenario.value='0';prepare();guess.focus();};
  form.onsubmit=event=>{
    event.preventDefault();
    const predicted=typeof current.value==='number'?experimentNumber(guess.value):guess.value;
    if((typeof predicted==='number'&&!Number.isFinite(predicted))||!guess.value.trim()){
      status.textContent='予想を'+(typeof current.value==='number'?'整数で入力':'選択')+'してください。';return;
    }
    result.innerHTML=`<h5 id="experiment-result-title">予想と結果を比べる</h5>
      <p>予想 <strong>${esc(predicted)}</strong> ／ 実行結果 <strong>${esc(current.value)}</strong></p>
      <p>${predicted===current.value?'予想どおりです。何が手掛かりになったか説明してみよう。':'予想と異なりました。どの段階で差が出たか考えてみよう。'}</p>
      <p class="lab-observation"><strong>着目点</strong> ${esc(lab.focus)}</p>
      <details><summary>詳しい解説と実行の内訳</summary><div class="lab-workspace"><div>${experimentTable(current.after)}</div><div><p>${esc(current.detail)}</p>${current.visual?experimentTable(current.visual):''}</div></div></details>
      <div class="row"><button type="button" id="experiment-next">条件を変えて確かめる</button></div>`;
    result.hidden=false;status.textContent='実行結果を表示しました。';
    result.querySelector('#experiment-next').onclick=()=>{
      scenario.selectedIndex=(scenario.selectedIndex+1)%scenario.options.length;prepare();guess.focus();
    };
  };
  prepare();
}
