import {runExperiment,linearControls,scanFrames,scanSamples,archiveDays,archiveSpan,archiveQuarter,archivePlan} from './experiment-models.js?v=20261231130840144';
import {esc,safeUrl} from './core.js?v=20261231130840144';
import {studyPanel,hintSteps,numberedProgram} from './learning-ui.js?v=20261231130840144';
import {mountTrace} from './trace-lab.js?v=20261231130840144';
import {rankingBench,changeBench,evaluationBench,streamingBench,dbBench,flowBench} from './exam-labs.js?v=20261231130840144';

const workbenches={
  snapshots:[mockBench],
  segments:[mockBench],
  devices:[dbBench],
  byteFlow:[flowBench],
  wordScan:[mockBench],
  flags:[packBench,'消したい照明を予想してから、0と1を入れ替えよう。','右端から4灯ずつに分けよう。','同じ灯を2回押し、最初の記録と比較しよう。'],
  drawdown:[packBench,'水量を1日ずつ追い、下落幅の最大値を予想しよう。STEP3の問題は実験条件で「類題」か「実践」を選べます。','今日までの最高水量はどれかな。','最後の水量を変えると、それ以前の幅も変わるかな。'],
  chance:[packBench,'独立な抽選で当たりは3点、外れは−1点。合計が正になる確率を予想しよう。','ちょうど0点はどの行かな。','回数を固定して確率だけ変えると、得点と行の確率のどちらが動くかな。'],
  arrayWalk:[packBench,'添字は1から。次に追加する値を予想しながら進もう。','今読んでいる位置を確認しよう。','同じ値が再び現れると列の長さはどうなるかな。'],
  loopWalk:[packBench,'表示行の場所を変えて、番号と料金がどのように表示されるか予想しよう。','最後に料金を計算したときの番号を見よう。','条件が偽になる直前に更新した変数はどれかな。'],
  filterWalk:[packBench,'目標の明るさは6。差の条件を変え、残る値を予想しよう。','目標からの距離が同じ値を探そう。','境界を含めると先頭や末尾はどうなるかな。'],
  gridWalk:[packBench,'1から19まで進み、7と16の目印を探そう。二つとも見つかる刻み幅は？','出発点から目印までは何歩分かな。','刻みを小さくすると必ず両方見つかるかな。'],
  linearChange:[packBench,'予測値がどれだけ変わるか、傾きと切片を動かす前に予想しよう。STEP3の問題は実験条件で「類題」か「実践」を選べます。','左と右の点の高さを比べよう。','切片だけを変えると二点の高さの差は変わるかな。'],
  sharePlot:[packBench,'1点は1期の記録。横軸は活動A、縦軸は活動B。人数と割合で向きが変わるか予想しよう。','同じ番号の点を追おう。','各期の全体人数を同じにして比べよう。'],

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
export function interactiveLab(body,lab,onMode,initial){
  if(lab.model==='byteFlow'){flowBench(body,lab,onMode,initial);return true;}
  if(lab.model==='devices'){dbBench(body,lab,onMode,initial);return true;}
  if(!Object.hasOwn(workbenches,lab.model))return false;
  const [mount,guide,one,two]=workbenches[lab.model];
  const intro=guide||lab.intro,first=one||lab.prompt,second=two||lab.focus;
  body.innerHTML=studyPanel('着目ポイント','focus','<p>'+esc(intro)+'</p>')+
    studyPanel('操作して確かめる','ask','<div class="row"><label>実験条件<select data-case>'+lab.cases.map((c,i)=>'<option value="'+i+'">'+esc(c.label)+'</option>').join('')+'</select></label><button data-reset>この条件でやり直す</button></div><div class="sim-bench"></div>')+
    studyPanel('気づきを振り返る','check',hintSteps(first,second)+'<label>どの操作で何が変わりましたか。冊子のどこで同じ考え方が使えますか。<textarea rows="2"></textarea></label>');
  const select=body.querySelector('[data-case]');
  if(lab.model==='wordScan'&&initial==='all'){
    select.insertAdjacentHTML('beforeend','<option>発展 ｜ AAAA から AA を探す</option>');
    select.selectedIndex=lab.cases.length;
  }
  function restart(){
    const example=lab.cases[select.selectedIndex];
    mount(body.querySelector('.sim-bench'),lab.model,(example||lab.cases[0]).values,example?undefined:'all');
  }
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

// 抽選は整数%で最大6回。百分率は小数第10位までで正確に表せる。
export function chancePercent(value){
  return value.toFixed(10).replace(/\.?0+$/,'')+'%';
}

function packBench(el,model,initial){
  const a=model==='linearChange'?linearControls(initial):[...initial];
  const displayControl=i=>model==='linearChange'&&Number(i)===0?a[i]/10:a[i];
  const controls={
    flags:[],drawdown:[['最終日の水量（L）',a.length-1,0,100]],chance:[['抽選回数',0,1,6],['当たり（%）',1,0,100,5]],
    arrayWalk:[['先頭の値',0,0,9]],loopWalk:[['刻み',0,1,4],['表示位置',1,['更新前','更新後','反復の外']]],
    filterWalk:[['許容する差',0,0,5],['境界',1,['含めない','含む']]],gridWalk:[['刻み幅',0,1,8]],
    linearChange:[['傾き',0,-30,30],['切片',1,0,100],['開始時の x',3,0,20],['横の移動量',2,1,20]],
    sharePlot:[['両軸',0,['人数','割合']],['全体',1,['一定','期ごとに変化']]]
  };
  const stepped=['arrayWalk','loopWalk','gridWalk','filterWalk','drawdown'].includes(model);
  let count=0;
  el.innerHTML='<div class="row">'+controls[model].map(([label,i,min,max,step=1])=>
    '<label>'+label+(Array.isArray(min)?'<select data-k="'+i+'">'+min.map((s,j)=>'<option value="'+j+'" '+(a[i]===j?'selected':'')+'>'+s+'</option>').join('')+'</select>':
    ' <output>'+displayControl(i)+'</output><input type="range" data-k="'+i+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+a[i]+'" aria-valuetext="'+displayControl(i)+'">')+'</label>').join('')+'</div>'+
    (model==='flags'?'<div class="row">'+Array.from({length:8},(_,i)=>'<button data-bit="'+i+'"></button>').join('')+'</div>':'')+
    (stepped?'<div class="row"><button data-back>一つ戻る</button><button data-step>一つ進む</button><button data-all>最後まで</button></div>':'')+
    '<div data-view aria-live="polite"></div>';
  const find=s=>el.querySelector(s);
  el.querySelectorAll('[data-k]').forEach(input=>input.oninput=()=>{
    a[input.dataset.k]=Number(input.value);
    if(input.type==='range'){
      input.previousElementSibling.textContent=displayControl(input.dataset.k);
      input.setAttribute('aria-valuetext',displayControl(input.dataset.k));
    }
    count=0;draw();
  });
  el.querySelectorAll('[data-bit]').forEach(btn=>btn.onclick=()=>{a[0]^=128>>Number(btn.dataset.bit);draw();});
  if(stepped){
    find('[data-back]').onclick=()=>{count--;draw();};
    find('[data-step]').onclick=()=>{count++;draw();};
    find('[data-all]').onclick=()=>{count=Infinity;draw();};
  }
  function draw(){
    const r=runExperiment(model,a),{rows,columns}=r.after;
    count=stepped?Math.min(count,rows.length):rows.length;
    if(stepped){
      find('[data-back]').disabled=!count;
      find('[data-step]').disabled=find('[data-all]').disabled=count===rows.length;
    }
    if(model==='flags')el.querySelectorAll('[data-bit]').forEach((btn,i)=>{
      const on=!!(a[0]&(128>>i));
      btn.textContent=(i+1)+'灯目 '+Number(on);
      btn.setAttribute('aria-pressed',String(on));
      btn.style.background=on?'#ffde60':'white';
    });
    const visible=rows.slice(0,count);
    let visual=r.before.rows.map(row=>'<p>'+row.map(esc).join('　')+'</p>').join('');
    if(r.program)visual+=numberedProgram(r.program);
    if(model==='gridWalk')visual+='<p>'+Array.from({length:19},(_,i)=>{
      const x=i+1, label=(x===7||x===16?'★':'')+x;
      return visible.some(row=>row[0]===x)?'<mark>'+label+'</mark>':label;
    }).join('　')+'</p><small>★ 目印　黄色は調べた位置</small>';
    if(model==='chance')visual+=rows.map(([k,,,p])=>'<div>当たり'+k+'回 <meter min="0" max="100" value="'+p+'"></meter> '+chancePercent(p)+(p===0?'（起こらない）':p<0.01?'（まれに起こる）':'')+'</div>').join('');
    if(model==='drawdown')visual+=visible.map(([day,n])=>'<div>'+day+'日 <meter max="100" value="'+n+'"></meter> '+n+' L</div>').join('');
    if(r.pts){
      const linear=model==='linearChange',unit=a[0]?'%':'人';
      const [slope10,b,dx,start]=a;
      const end=linear?start+dx+1:0;
      const lastY=linear?b+slope10*end/10:0;
      const low=Math.min(0,lastY),high=linear?Math.max(20,b,lastY):0;
      const project=([x,y])=>linear?[30+220*x/end,185-150*(y-low)/(high-low)]:[30+4*x,178-3*y];
      const coords=r.pts.map(project);
      const axis=project([0,0])[1];
      visual+='<svg width="100%" viewBox="0 0 300 220" role="img" aria-label="表に対応する二軸の図"><path d="M30 16V202 M30 '+axis+'H280" stroke="black" fill="none"/>'+
        (linear?'<polyline points="'+[[0,b],[end,lastY]].map(project).join(' ')+'" stroke="#156383" stroke-width="3" fill="none"/>':'')+
        coords.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#b32457"/><text x="'+(x+5)+'" y="'+(y-4)+'">'+(linear?['前','後'][i]:i+1)+'</text>').join('')+
        '<text x="4" y="14">'+(linear?'予測値':'B '+unit)+'</text><text x="245" y="217">'+(linear?'x':'A '+unit)+'</text></svg>';
    }
    const cells=(tag,row)=>row.map(v=>'<'+tag+'>'+esc(v)+'</'+tag+'>').join('');
    const tableRows=model==='chance'?visible.map(([k,n,score,p])=>[k,n,score,chancePercent(p)]):visible;
    const display='<div style="overflow:auto;max-height:22rem"><table class="sim-board"><thead style="position:sticky;top:0;background:white"><tr>'+cells('th',columns)+'</tr></thead><tbody>'+
      tableRows.map((row,i)=>'<tr'+(stepped&&i===count-1?' style="background:#fff1ae"':'')+'>'+cells('td',row)+'</tr>').join('')+'</tbody></table></div>';
    const result={flags:'10進の値',drawdown:'最大下落幅（L）',chance:'正の得点になる確率（%）',arrayWalk:'末尾の値',loopWalk:'最後に表示した番号',gridWalk:'発見数',filterWalk:'保存した個数',linearChange:'予測値の変化量',sharePlot:'最終期のB（'+(a[0]?'%':'人')+'）'};
    find('[data-view]').innerHTML='<div class="study-pair"><div>'+visual+'</div>'+display+'</div>'+
      (count===rows.length?'<p>'+result[model]+' <strong data-r>'+(model==='chance'?chancePercent(r.value):r.value)+'</strong></p><p>'+esc(r.detail)+'</p>':'<p>'+count+' / '+rows.length+'　次の行で何が変わる？</p>');
    const pane=find('[data-view] table').parentElement;
    if(stepped)pane.scrollTop=pane.scrollHeight;
  }
  draw();
}

// 第3回の操作画面。入力欄は結果の再描画から分離してフォーカスを維持する。
function mockBench(el,model,values,initial){
  el.innerHTML='<div class="mock-controls row"></div><div class="mock-output"></div>';
  const controls=el.querySelector('.mock-controls'),out=el.querySelector('.mock-output');
  const field=name=>controls.querySelector('[name="'+name+'"]');
  const num=name=>Number(field(name).value);
  const input=(name,label,value,min,max)=>'<label>'+label+'<input name="'+name+'" type="number" value="'+value+'" min="'+min+'" max="'+max+'"></label>';
  const select=(name,label,list,at=0)=>'<label>'+label+'<select name="'+name+'">'+list.map((s,i)=>'<option value="'+i+'" '+(i===at?'selected':'')+'>'+s+'</option>').join('')+'</select></label>';
  const grid=(heads,rows)=>'<div class="lab-table" tabindex="0"><table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const pairView=(a,b)=>'<div class="study-pair"><div>'+a+'</div><div>'+b+'</div></div>';
  const [mode,x,y]=values;
  let step=0;
  function setup(html,draw,reset=()=>{}){
    controls.innerHTML=html;
    function refresh(){
      if([...controls.querySelectorAll('input[type=number]')].some(c=>!c.value||!c.validity.valid)){
        out.textContent='各欄に指定範囲内の整数を入れよう。';return;
      }
      draw();
    }
    controls.oninput=()=>{step=0;reset();refresh();};
    controls.onclick=e=>{
      const action=e.target.dataset.step;
      if(action){step=Math.max(0,step+Number(action));refresh();}
    };
    refresh();
  }
  const stepButtons='<button data-step="-1">一つ戻る</button><button data-step="1">1ステップ</button>';
  function playback(n){
    step=Math.min(step,n);
    controls.querySelector('[data-step="-1"]').disabled=!step;
    controls.querySelector('[data-step="1"]').disabled=step===n;
  }
  if(model==='wordScan'){
    const overlap=initial==='all';
    const [a,b]=overlap?['AAAA','AA']:scanSamples[x];
    const cases=[['AAAA','AA'],['RIVER','ER'],['KLMK','KN']];
    const buttons=cases.map((_,i)=>'<button data-example="'+i+'">'+['重なり','末尾で一致','一致なし'][i]+'</button>').join('');
    const strip=(word,start,at,hits=[])=>'<div class="mock-strip">'+Array.from(word).map((c,k)=>
      '<span style="grid-column:'+(start+k+1)+'" class="'+(k===at?'mock-hit ':'')+(hits.includes(k+1)?'scan-found':'')+'"><small>'+k+'</small>'+esc(c)+'</span>').join('')+'</div>';
    const result=r=>r.result==='範囲外'?'範囲外で停止':r.positions.length?r.positions.join('・')+' 文字目（'+r.positions.length+'件）':'一致なし';
    setup(select('goal','探索の目的',['基本 ｜ 最初の一致位置','発展 ｜ すべての一致位置'],overlap?1:0)+
      '<label>本文（12字まで）<input name="text" maxlength="12" value="'+a+'"></label><label>探す語<input name="key" maxlength="12" value="'+b+'"></label>'+
      select('limit','開始添字の上限',['本文長 − 語長（通常）','本文長 − 1（検証用）','本文長 − 語長 − 1（検証用）'],mode===3?1:0)+
      '<div class="row scan-actions">'+buttons+'</div><div class="row scan-actions">'+stepButtons+'<button data-step="999">最後まで実行</button><button data-step="-999">先頭に戻す</button></div>',()=>{
      const text=field('text').value,key=field('key').value,all=num('goal')===1;
      const limit=['safe','wide','short'][num('limit')];
      if(!text||!key){playback(0);out.textContent='本文と探す語を入力しよう。';return;}
      const s=scanFrames(text,key,limit,all);
      playback(s.frames.length);
      const f=s.frames[step-1],i=f?.i??0,j=f?.j??0,done=step===s.frames.length;
      const seen=s.frames.slice(0,step),hits=seen.filter(t=>t.position).map(t=>t.position);
      const program=['i を 0 から '+s.end+' まで動かす','　j を 0 から '+(Array.from(key).length-1)+' まで動かす','　　本文[i+j] と 語[j] を比べる','　　違えば内側を抜ける',
        all?'　　最後まで合えば i+1 を記録':'　　最後まで合えば i+1 を返して終了',
        all?'　次の候補へ（i を1増やす）':'　不一致のときだけ次の候補へ',
        all?'記録した位置の一覧を返す':'一致なしを返す'];
      const diagram='<div class="mock-window" tabindex="0">'+strip(text,0,f?.line===7?-1:i+j,hits)+strip(key,i,f?.line===7?-1:j)+'</div>';
      const state=f?.note||'最初の一致の後、次の候補も試すかな？';
      const history=seen.filter(t=>t.line===3).map(t=>[t.i,t.j,t.i+t.j,t.note]);
      const contrast=()=>['基本','発展'].map((label,k)=>{
        const run=scanFrames(text,key,limit,Boolean(k));
        return [label,k?'記録して次へ':'位置を返して終了',result(run),run.comparisons+' 回'];
      });
      out.innerHTML='<p role="status" class="'+(state.includes('範囲外')?'mock-error':'')+'">着目 ｜ '+state+'　'+(f?.i!=null?'i = '+i+'、j = '+j:'')+'</p>'+
        pairView(diagram+'<p>上は本文、下は探す語。数字は0始まりの添字、黄色は比較位置、下線は一致した開始位置。</p>'+
          '<p><b>記録（1始まり） ｜ '+(hits.length?hits.join('・')+' 文字目':'まだなし')+'</b></p><p>語が収まる候補は '+Math.max(0,s.last+1)+' か所。</p>',
        '<ol class="sim-code">'+program.map((line,k)=>'<li class="'+(f?.line===k+1?'sim-current':'')+'">'+line+'</li>').join('')+'</ol>')+
        (done?'<p><b>結果 ｜ '+result(s)+' ・ 比較 '+s.comparisons+' 回</b></p>'+
          (limit!=='safe'?'<p>検証用の上限です。通常の上限に戻して、見落としや範囲外がないか確認しよう。</p>':'')+
          grid(['目的','一致後','結果','比較'],contrast())+
          '<p>基本は最初の全一致で終了。発展は位置を記録し、開始位置を一つだけずらして最後の候補まで調べます。語の長さだけ進むと、重なる一致を飛ばすことがあります。</p>'+
          '<button data-other>'+ (all?'基本':'発展')+'で同じ入力を追う</button>'+
          '<details><summary>上限を変えた結果を比べる</summary>'+
          grid(['上限','結果','比較回数'],['wide','safe','short'].map((v,k)=>{const r=scanFrames(text,key,v,all);return [['本文末尾','ぴったり','一つ手前'][k],result(r),r.comparisons];}))+
          '<p>この繰返しは終了値を含みます。Python の range は停止値を含まないため、最後の添字の一つ先を指定します。</p></details>'+
          studyPanel('冊子へ戻ろう ｜ 第3問 132〜137ページ','check','<p>冊子の目的は最初の一致です。136ページの表示と終了の行を探そう。全出現を記録する場合と、どこで処理が分かれますか？</p>'):'')+
        (history.length?'<details open><summary>比較の記録</summary>'+grid(['i','j','i+j','判定'],history)+'</details>':'');
    });
    controls.addEventListener('click',e=>{
      const pair=cases[e.target.dataset.example];
      if(!pair)return;
      [field('text').value,field('key').value]=pair;
      field('limit').value='0';controls.oninput();
    });
    out.onclick=e=>{
      if(!e.target.hasAttribute('data-other'))return;
      field('goal').value=String(1-num('goal'));controls.oninput();
      field('goal').focus();
    };
  }
  if(model==='snapshots'){
    const removed=new Set();
    const dates=archiveDays(0,0,1,archiveSpan).map(d=>d.date);
    const range=select('from','復元期間の初日',dates,dates.indexOf('4/16'))+select('to','最終日（この日まで保存）',dates,dates.indexOf('7/16'));
    setup(select('type','方式',['毎日フル','月初フル＋差分','月初フル＋増分（発展）'],y)+
      input('base','初日GB（1〜50）',mode,1,50)+input('plus','毎日追加GB（0〜9）',x,0,9)+range+
      '<div class="row"><button data-period="quarter">最終日の3か月前から</button><button data-period="edge">月末の例</button><button data-period="single">最終日だけ</button></div>',draw,()=>removed.clear());
    controls.addEventListener('click',e=>{
      const p=e.target.dataset.period;
      if(!p)return;
      if(p==='edge')field('to').value=String(dates.indexOf('7/31'));
      const to=num('to'),start=archiveQuarter(archiveDays(0,0,1,to+1),to);
      if(p!=='single'&&start<0){out.textContent='4月1日から保存しています。3か月前を調べるには最終日を7月以降にしてください。';return;}
      field('from').value=String(p==='single'?to:start);
      controls.oninput();
    });
    function draw(){
      const t=num('type'),from=num('from'),to=num('to');
      if(from>to){out.textContent='初日を最終日以前に設定してください。';return;}
      const days=archiveDays(num('base'),num('plus'),t,to+1);
      const {media,files,required,blocked}=archivePlan(days,from,to,t,removed);
      const total=days.reduce((a,d)=>a+d.size,0);
      const months=[...new Set(days.map(d=>d.month))];
      const blockedSet=new Set(blocked);
      const disc=m=>{
        const off=removed.has(m.id),needed=m.needed.length>0;
        const label=m.kind==='全体'?'フル':m.kind;
        return '<button type="button" class="archive-disc '+(needed?'archive-need ':'')+(off?'archive-out':'')+'" data-disc="'+m.id+'" aria-pressed="'+off+'">'+
          '<b>'+label+'用 1枚</b><span>'+m.files.length+'ファイル中 '+m.needed.length+'件必要</span><strong>'+(needed?'★ 必要':'対象外')+'</strong> '+(off?'× 外した → 戻す':'取り外す')+'</button>';
      };
      const cards=months.map(month=>{
        const list=media.filter(m=>m.month===month);
        return '<section><h5>'+month+'月 ｜ 必要 '+list.filter(m=>required.has(m.id)).length+' 枚</h5>'+list.map(disc).join('')+'</section>';
      }).join('');
      const monthly=months.map(month=>{
        const rows=days.flatMap((d,k)=>d.month===month?[[d.date,d.kind==='全体'?'フル':d.kind,d.size+' GB',files.has(k)?'★':'—',k<from?'期間外':blockedSet.has(k)?'不可':'可']]:[]);
        return '<details><summary>'+month+'月 ｜ '+rows.length+'ファイル</summary>'+grid(['日付','種類','容量','必要','復元'],rows)+'</details>';
      }).join('');
      out.innerHTML='<p>4月1日から毎日1ファイルを保存。データは追加のみ。'+
        (t===0?'各月のフルをその月の1枚に追記します。':'月初のフルは専用の1枚。2日以降の'+(t===1?'差分':'増分')+'は同じ月の別の1枚に追記します。')+
        ' 条件を変えると媒体はすべて戻ります。</p>'+
        '<p><b>'+dates[from]+' 〜 '+dates[to]+' の各日に戻したい。</b> 月ごとに何枚必要か予想しよう。</p>'+
        '<div class="archive-months">'+cards+'</div>'+
        '<p role="status">着目 ｜ '+(blocked.length?'復元不可 '+blocked.length+' 日。最初に戻せない日は '+dates[blocked[0]]+'。不足 '+[...required].filter(id=>removed.has(id)).map(id=>id.replace('全体','フル')).join('、'):'対象の '+(to-from+1)+' 日すべてに復元できます。')+'</p>'+
        '<div class="study-metrics"><div>必要ファイル<strong>'+files.size+' 件</strong></div><div>必要な媒体<strong>'+required.size+' 枚</strong></div></div>'+
        '<p>4/1からの保存総数は '+days.length+' ファイル（計 '+total+' GB）、記録先は '+media.length+' 枚。★は復元に必要なものです。取り外しても必要数は変わりません。</p>'+
        (t===0?'<p>毎日その日の全体を保存するので、戻したい日のファイルを使います。</p>':
          '<p>初日 '+dates[from]+' の基準は '+dates[days[from].base]+'。'+(t===1?'月の途中でも月初のフルが必要です。月初だけが対象の月なら差分用は不要です。':'増分では月初からその日までの変更を順に適用します。')+'</p>')+
        '<details><summary>日別のファイルと容量を確かめる</summary>'+monthly+'</details>'+
        studyPanel('冊子へ戻ろう ｜ 第1問 問3・119ページ','check','<p>方式Bの条件に戻ろう。月初のフルと月内の差分をそれぞれ何枚に保存しますか？ ある月の途中から3か月前までさかのぼり、最も古い日の基準となる月を指そう。</p><p>当月の初日と2日目以降で必要な媒体がどう変わるか比べ、どの日にも対応するには何枚用意すべきか説明しよう。</p>');
    }
    out.onclick=e=>{
      const id=e.target.closest('[data-disc]')?.dataset.disc;
      if(!id)return;
      if(removed.has(id))removed.delete(id);else removed.add(id);
      draw();out.querySelector('[data-disc="'+id+'"]').focus({preventScroll:true});
    };
  }
  if(model==='segments'){
    let value=mode;
    const paths=[[10,3,50,8],[60,11,8,43],[60,63,8,43],[10,106,50,8],[2,63,8,43],[2,11,8,43],[10,54,50,9],[71,104,10,10]];
    function draw(){
      const bits=value.toString(2).padStart(16,'0'),hex=value.toString(16).toUpperCase().padStart(4,'0');
      const wire=[1,5,0,6,2,4,3,7];
      const names=['上','右上','右下','下','左下','左上','中央','点'];
      const digits=[0,8].map(offset=>'<svg viewBox="0 0 85 120" aria-label="'+(offset?'右':'左')+'の表示">'+paths.map(([x,y,w,h],j)=>{
        const k=offset+wire[j];
        return '<rect data-bit="'+k+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="3" fill="'+(bits[k]==='1'?'#006957':'#dadfe6')+'"/>';
      }).join('')+'</svg>').join('');
      out.innerHTML='<p>線またはビットを押して反転。左から上位、1が点灯です。各ボタンは対応する線の位置を示します。</p><div class="mock-led">'+digits+'</div>'+
        '<div class="mock-bits">'+Array.from(hex,(c,h)=>'<div>'+[0,1,2,3].map(j=>{
          const k=h*4+j;
          return '<button data-bit="'+k+'" aria-pressed="'+(bits[k]==='1')+'">'+names[wire.indexOf(k%8)]+'<br>'+bits[k]+'</button>';
        }).join('')+'<strong>'+c+'</strong></div>').join('')+'</div><p role="status">着目 ｜ '+bits.match(/..../g).join(' ')+' → 16進 '+hex+'</p>';
    }
    out.onclick=e=>{
      const b=e.target.closest('[data-bit]');
      if(b){const k=Number(b.dataset.bit);value^=1<<(15-k);draw();out.querySelector('button[data-bit="'+k+'"]').focus({preventScroll:true});}
    };
    draw();
  }
}
