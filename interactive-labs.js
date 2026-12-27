import {runExperiment,linearControls} from './experiment-models.js?v=20261227034951756';
import {esc,safeUrl} from './core.js?v=20261227034951756';
import {studyPanel,hintSteps,numberedProgram} from './learning-ui.js?v=20261227034951756';
import {mountTrace} from './trace-lab.js?v=20261227034951756';
import {rankingBench,changeBench,evaluationBench,streamingBench} from './exam-labs.js?v=20261227034951756';

const workbenches={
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
