import {esc} from './core.js?v=20261201203236393';

const studyTones={focus:'◎',ask:'?',check:'✓',paper:'▤'};
export function studyPanel(title,tone,html,step){
  return `<section class="study-panel tone-${tone}"><h4>${step?`<span class="study-step">STEP ${step}</span>`:''}<span class="study-icon" aria-hidden="true">${studyTones[tone]}</span>${esc(title)}</h4>${html}</section>`;
}
export function labStart(intro,conditions,prediction,controls){
  return studyPanel('学習テーマと着目ポイント','focus',intro,1)
    +studyPanel('条件を確認する','paper',conditions,2)
    +'<form>'+studyPanel('結果を予想する','ask',prediction,3)
    +studyPanel('操作・実行','ask',controls,4)+'</form><div class="study-outcome" hidden></div>';
}
export function labFinish(body,comparison,focus,detail,again=''){
  const result=body.querySelector('.study-outcome');
  result.innerHTML=studyPanel('予想と結果を比べる','check',comparison,5)
    +studyPanel('どこを見るべきだったか','focus',focus,6)
    +studyPanel('詳しい考え方','paper','<details><summary>解説を開く</summary>'+detail+'</details>',7)
    +studyPanel('つまずきを振り返る','check','<label>予想を決めた手掛かりは何でしたか。次に確かめたいことも書いてみよう。<textarea rows="2"></textarea></label>'+again,8);
  result.hidden=false;
}
export function hintSteps(first,second){
  return `<details class="study-hint"><summary>ヒント 1 を見る</summary><p>${esc(first)}</p><details><summary>ヒント 2 を見る</summary><p>${esc(second)}</p></details></details>`;
}
