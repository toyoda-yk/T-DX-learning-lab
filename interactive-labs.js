import {esc,safeUrl} from './core.js?v=20261216145541516';
import {studyPanel,hintSteps} from './learning-ui.js?v=20261216145541516';
import {mountTrace} from './trace-lab.js?v=20261216145541516';
import {rankingBench,changeBench,evaluationBench,streamingBench} from './exam-labs.js?v=20261216145541516';

const workbenches={
  transaction:[transactionBench,'仕分け票から台帳を書き換えるまで、一工程ずつ進めてください。停止位置を変えると、どの記録が残りますか。','作業箱と保管箱を見比べよう。','最後に完了した工程と、次に失敗した工程を区別しよう。'],
  parity:[parityBench,'受信したデータ部をクリックすると1ビット反転します。検査ビットは送信時のままです。','まず1マスだけ反転し、偶数から奇数になる行と列を探そう。','同じ行の2マス、長方形の四隅の順に反転してみよう。検査がすべて偶数でも、元と同じとは限りません。'],
  hub:[hubBench,'二つのハブをケーブルで結び、好きな空き口にPCをつないでください。','ハブ間の線を外す前後で両側の口を見よう。','物理的な空き口の数と、Aから到達できる空き口の数を比べよう。'],
  packet:[packetBench,'分割サイズを動かして、末尾の短いパケットにも同じ付加情報が付くか確かめよう。','最後の包の本体の幅と数字に注目しよう。','ちょうど割り切れる位置の前後で、包の数と付加量を比べよう。'],
  placement:[mountTrace,'同じ出目をもう一度引いたとき、どの行を飛ばすかを追いかけよう。','試行と成功のどちらが先に動くか見よう。','同じ座標の2回目は、分岐の直後にどの行へ移るかな。'],
  neighbor:[mountTrace,'関数の引数から戻り値まで、候補マスと実行行を対応させよう。','基準座標と、移動後の候補は別の値です。','端では配列の参照より前にどの判定が必要かな。'],
  visibility:[mountTrace,'周囲を数える関数から戻った後に、盤面の内容と開閉のどちらが変わるか見よう。','戻り値を受け取る行まで追ってみよう。','戻り値が0の場合と、それ以外で開くマスを比べよう。'],
  ranking:[rankingBench,'順位は「自分より得点が高い班の数」から決まります。MODE01で関係を見つけ、MODE02で1組ずつ追い、MODE03で比べる組を減らす改良を確かめよう。','MODE01で、1位の班と同じ得点の班について「高」の数を数えてみよう。','MODE03では、比べる組の数と条件式を評価する回数を分けて数えよう。'],
  change:[changeBench,'状態は2種類の硬貨の枚数です。客ごとに「返せるかの判定」と「枚数の更新」を分けて確かめ、多数回の試行で用意する枚数と不足の関係を比べよう。','不足になった客の直前の100円玉の枚数を見よう。','多数回の試行では、条件を一つだけ変えて前回のグラフと比べよう。'],
  evaluation:[evaluationBench,'評価式は、目的に照らして値が大きいほど良いのか小さいほど良いのかを先に決めてから組み立てます。係数・試行回数で割るか・逆数の三つを一つずつ切り替えよう。','逆数をとる前後で、望ましい向きがどう変わるかを見よう。','最も良い案が変わったとき、表のどの値がその案を有利にしたかを確かめよう。'],
  streaming:[streamingBench,'通信速度はビット、データ量はバイトで表されます。単位をそろえてから、再生前に受信しておく時間を動かし、受信量の線と再生に必要な量の線の関係を見よう。','再生が止まる点では、受信済みの量と再生に必要な量が等しくなっています。','動画全体を受信し終える時刻と、再生を終える時刻の関係に注目しよう。'],
  scatter:[scatterBench,'1点は1地区です。点を移動したり外れ値を加えたりして、全体の傾向を比べよう。','他の点から遠い1点を動かすと、係数はどう変わるかな。','地区の相関から、地区内の個人の傾向や原因を判断できるかな。']
};
// 11月模試の旧教材は正本に保存し、操作で検証できるテーマを選択欄に出す。
export function selectableLabs(question,lessonId){
  const list=[...(question.labUnits||[]),question.lab].filter(Boolean);
  return list.filter(lab=>{
    if(lab.type==='link')return safeUrl(lab.url);
    if(lessonId==='2026-11-mock'){
      if(lab.type==='experiment')return Object.hasOwn(workbenches,lab.model);
      if(lab.type==='board'&&list.some(item=>item.model==='placement'))return false;
    }
    return ['prediction','board','experiment'].includes(lab.type);
  });
}
export function interactiveLab(body,lab){
  if(!Object.hasOwn(workbenches,lab.model))return false;
  const [mount,intro,first,second]=workbenches[lab.model];
  body.innerHTML=studyPanel('着目ポイント','focus','<p>'+esc(intro)+'</p>')+
    studyPanel('操作して確かめる','ask','<div class="row"><label>実験条件<select data-case>'+lab.cases.map((c,i)=>'<option value="'+i+'">'+esc(c.label)+'</option>').join('')+'</select></label><button data-reset>この条件でやり直す</button></div><div class="sim-bench"></div>')+
    studyPanel('気づきを振り返る','check',hintSteps(first,second)+'<label>どの操作で何が変わりましたか。冊子のどこで同じ考え方が使えますか。<textarea rows="2"></textarea></label>');
  const select=body.querySelector('[data-case]');
  function restart(){mount(body.querySelector('.sim-bench'),lab.model,lab.cases[select.selectedIndex].values);}
  select.onchange=restart;body.querySelector('[data-reset]').onclick=restart;restart();return true;
}

function transactionBench(el,model,[preset]){
  const stages=['受付票を作業箱に作る','台帳の控えを作る','新しい記録を作り、受付票と控えを削除','新しい記録を保管箱へ移動','保管した記録を台帳に反映','保管箱の記録を削除'];
  const states=[['—','—',12],['受付票（3冊貸出）','—',12],['受付票・控え（12冊）','—',12],['新しい記録（9冊）','—',12],['—','新しい記録（9冊）',12],['—','新しい記録（9冊）',9],['—','—',9]];
  let done=0,failed=false;
  el.innerHTML='<label>異常終了を起こす工程<select data-stop><option value="0">最後まで実行</option>'+stages.map((v,i)=>'<option value="'+(i+1)+'">'+(i+1)+'．'+v+'</option>').join('')+'</select></label><div class="row"><button data-tick>次の工程を実行</button><button data-replay>初期状態へ</button></div><div class="sim-files"></div><ol class="sim-code">'+stages.map(s=>'<li>'+s+'</li>').join('')+'</ol><p role="status"></p>';
  const stop=el.querySelector('select');stop.value=String([1,3,6][preset]);
  function draw(){
    el.querySelector('.sim-files').innerHTML=['作業箱','保管箱','在庫台帳'].map((k,i)=>'<div class="'+(done>0&&!failed&&states[done][i]!==states[done-1][i]?'sim-changed':'')+'"><b>'+k+'</b><output>'+states[done][i]+(i===2?' 冊':'')+'</output></div>').join('');
    el.querySelectorAll('li').forEach((li,i)=>li.classList.toggle('sim-current',i===(failed?done:done-1)));
    el.querySelector('[data-tick]').disabled=failed||done===stages.length;
    el.querySelector('[role=status]').textContent=failed?'工程 '+(done+1)+' で異常終了。この工程の変更は反映されません。':done?'工程 '+done+' 完了。':'開始前。各工程の変更は、その工程が完了したときに反映されます。';
  }
  function rewind(){failed=false;done=0;draw();}
  stop.onchange=rewind;el.querySelector('[data-replay]').onclick=rewind;
  el.querySelector('[data-tick]').onclick=()=>{if(Number(stop.value)===done+1)failed=true;else done++;draw();};draw();
}

function parityBench(el,model,[seed,flip]){
  const original=Array.from({length:6},(_,i)=>(seed+2*Math.floor(i/3)+3*(i%3))%5>1?1:0);
  const bits=[...original];bits[flip]^=1;
  let edited=false;
  const indices=[[0,1,2],[3,4,5],[0,3],[1,4],[2,5]];
  const parity=(data,set)=>set.reduce((sum,i)=>sum^data[i],0);
  const checks=indices.map(set=>parity(original,set));
  function draw(){
    const flag=i=>(checks[i]^parity(bits,indices[i]))?'奇・不一致':'偶・一致';
    el.innerHTML='<p>受信時にデータを1か所反転しました。右端・下端は固定の検査ビットと、受信側での判定です。</p><table class="sim-board"><thead><tr><th>行＼列</th><th>1</th><th>2</th><th>3</th><th>行検査</th></tr></thead><tbody>'+
      [0,1].map(y=>'<tr><th>'+(y+1)+'</th>'+[0,1,2].map(x=>{const i=y*3+x;return '<td><button data-bit="'+i+'" aria-label="'+(y+1)+'行'+(x+1)+'列 '+bits[i]+' を反転">'+bits[i]+'</button></td>';}).join('')+'<td>'+checks[y]+' · '+flag(y)+'</td></tr>').join('')+
      '<tr><th>列検査</th>'+[2,3,4].map(i=>'<td>'+checks[i]+'<small>'+flag(i)+'</small></td>').join('')+'<td>—</td></tr></tbody></table>'+
      (edited?'<details><summary>現在のデータ部を十進数でも読む</summary><p>検査欄を除き、左から4・2・1の位として読みます。</p>'+[0,1].map(y=>{const word=bits.slice(y*3,y*3+3).join('');return '<p>'+(y+1)+'行：'+word+'₂ → '+parseInt(word,2)+'</p>';}).join('')+'</details>':'');
  }
  el.onclick=e=>{const b=e.target.closest('[data-bit]');if(!b)return;const i=Number(b.dataset.bit);bits[i]^=1;edited=true;draw();el.querySelector('[data-bit="'+i+'"]').focus();};draw();
}

function hubBench(el,model,[a,used,b,links]){
  const ports=[Array(a).fill('空'),Array(b).fill('空')];
  ports[0].fill('PC',0,used);let wired=false;
  function toggle(){
    if(wired){for(const row of ports)for(let i=0;i<row.length;i++){if(row[i]==='線')row[i]='空';}}
    else{for(const row of ports){let left=links;for(let i=0;i<row.length&&left;i++)if(row[i]==='空'){row[i]='線';left--;}}}
    wired=!wired;
  }
  function draw(){
    const free=ports.map(row=>row.filter(p=>p==='空').length);
    const hubs=ports.map((row,h)=>'<div class="hub-node"><b>ハブ '+('AB'[h])+'</b><div class="hub-ports">'+row.map((v,i)=>'<button data-h="'+h+'" data-i="'+i+'" aria-label="ハブ'+('AB'[h])+' ポート'+(i+1)+' '+v+'" '+(v==='線'?'disabled':'')+'>'+v+'</button>').join('')+'</div><small>空き '+free[h]+' 口</small></div>');
    el.innerHTML='<p>「空」でPCを接続、「PC」で取り外します。</p><div class="hub-diagram">'+hubs[0]+'<div class="hub-wire">'+(wired?'<i></i>'.repeat(links):'⋯')+'</div>'+hubs[1]+'</div><div class="row"><button data-wire '+(!wired&&Math.min(...free)<links?'disabled':'')+'>'+ (wired?'ハブ間の線を外す':'ハブ間を接続')+'</button><output>Aから使える空き口 '+(free[0]+(wired?free[1]:0))+'</output></div>';
  }
  el.onclick=e=>{const btn=e.target.closest('button');if(!btn)return;if(btn.hasAttribute('data-wire'))toggle();else{const row=ports[btn.dataset.h],i=btn.dataset.i;row[i]=row[i]==='空'?'PC':'空';}draw();const selector=btn.hasAttribute('data-wire')?'[data-wire]':'[data-h="'+btn.dataset.h+'"][data-i="'+btn.dataset.i+'"]';el.querySelector(selector)?.focus();};draw();
}

function packetBench(el,model,[total,capacity,head,tail]){
  const min=Math.max(1,Math.ceil(total/32));
  el.innerHTML='<label>1包に入る本体の上限（B）<input type="range" min="'+Math.min(min,capacity)+'" max="'+Math.max(total,capacity)+'" value="'+capacity+'"></label><output></output><p>上段は送信前の本体です。色の境目で分割し、下段では各部分に H（ヘッダー）と F（フッター）を付けます。</p><div class="sim-strip" aria-label="送信前の本体と分割位置"></div><div class="sim-packets"></div><p data-summary></p>';
  const slider=el.querySelector('input');
  function draw(){
    const size=Number(slider.value),count=Math.ceil(total/size);
    el.querySelector('output').textContent=size+' B';const indices=Array.from({length:Math.min(count,32)},(_,i)=>i);
    if(count>32)indices[31]=count-1;
    const strip=el.querySelector('.sim-strip');
    strip.style.backgroundSize=(200*size/total)+'% 100%';
    el.querySelector('.sim-packets').innerHTML=indices.map(i=>{const amount=Math.min(size,total-i*size);return '<div><b>#'+(i+1)+'</b><span>H '+head+'</span><i style="width:'+Math.max(4,amount/size*46)+'%">本体 '+amount+'</i><span>F '+tail+'</span></div>';}).join('');
    el.querySelector('[data-summary]').textContent='本体合計 '+total+' B ／ '+count+' 包 ／ 付加量 '+count*(head+tail)+' B'+(count>32?'（図は途中を省略）':'');
  }
  slider.oninput=draw;draw();
}

export function sampleCorrelation(points){
  const n=points.length,mean=k=>points.reduce((s,p)=>s+p[k],0)/n;
  const x=mean(0),y=mean(1);let xy=0,xx=0,yy=0;
  for(const p of points){const dx=p[0]-x,dy=p[1]-y;xy+=dx*dy;xx+=dx*dx;yy+=dy*dy;}
  return xx&&yy?xy/Math.sqrt(xx*yy):null;
}
function scatterBench(el,model,values){
  const points=Array.from({length:values.length/2},(_,i)=>values.slice(i*2,i*2+2));
  let selected=0,extra=false,drag=null;
  el.innerHTML='<div class="study-pair"><figure><div class="sim-scatter" aria-label="地区の散布図"></div><figcaption>横：設備利用指数　縦：参加指数（ともに0〜10）</figcaption></figure><div><label>移動する地区<select></select></label><label>横座標<input type="range" min="0" max="10"></label><label>縦座標<input type="range" min="0" max="10"></label><button data-outlier>外れ値を追加</button><p>相関係数 r　<strong data-r></strong></p></div></div>';
  const plot=el.querySelector('.sim-scatter'),select=el.querySelector('select'),sliders=el.querySelectorAll('input');
  function draw(){
    select.innerHTML=points.map((p,i)=>'<option value="'+i+'">'+(extra&&i===points.length-1?'追加点':'地区 '+(i+1))+'（'+p.join(', ')+'）</option>').join('');select.value=String(selected);
    plot.innerHTML=points.map(([x,y],i)=>'<span data-point="'+i+'" class="'+(i===selected?'sim-selected':'')+'" style="left:'+x*10+'%;bottom:'+y*10+'%">'+(i+1)+'</span>').join('');
    sliders.forEach((s,k)=>s.value=points[selected][k]);
    const r=sampleCorrelation(points);el.querySelector('[data-r]').textContent=r===null?'定義できません':r.toFixed(3);
    el.querySelector('[data-outlier]').textContent=extra?'追加点を除外':'外れ値を追加';
  }
  select.onchange=()=>{selected=Number(select.value);draw();};
  sliders.forEach((s,k)=>s.oninput=()=>{points[selected][k]=Number(s.value);draw();});
  el.querySelector('button').onclick=()=>{if(extra){points.pop();selected=0;}else{points.push([10,0]);selected=points.length-1;}extra=!extra;draw();};
  plot.onpointerdown=e=>{if(e.target.dataset.point===undefined)return;selected=Number(e.target.dataset.point);drag=e.pointerId;plot.setPointerCapture(drag);draw();};
  plot.onpointermove=e=>{if(drag!==e.pointerId)return;const r=plot.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(10,Math.round(v)));points[selected]=[clamp(10*(e.clientX-r.left)/r.width),clamp(10*(r.bottom-e.clientY)/r.height)];draw();};
  plot.onlostpointercapture=()=>{drag=null;};draw();
}
