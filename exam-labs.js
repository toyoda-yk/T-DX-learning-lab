import {esc} from './core.js?v=20261216145541516';

// 模擬試験の解説Webアプリ（操作画面）。独自の条件・コードを使い、問題冊子の図や公式解説は載せない。
// 学習LABのプレビューは全モジュールを連結するため、最上位の名前は他のモジュールと重ならない接頭辞を付ける。

// ── 順位付けLAB：値の大きい順の順位（最高1位、同じ値は同順位） ──
// MODE01 順位の考え方／MODE02 すべての組を比べるプログラムを1組ずつ追う／MODE03 比べる組を減らす改良
const rankNames=['A','B','C','D','E'];
const rankModes=['MODE01 順位の考え方','MODE02 1組ずつ追う','MODE03 比較を減らす'];
const rankOpposite={'<':'>','>':'<'};
const rankTest=(a,op,b)=>op==='<'?a<b:op==='>'?a>b:a<=b;
export function correctRanks(values){
  return values.map(v=>1+values.filter(u=>u>v).length);
}
// 選んだ範囲・条件・更新でプログラムを実行し、比べた組ごとの記録と条件式の評価回数を返す。
export function rankingSteps(values,{iEnd=values.length-1,jStart='0',cond,target,second='none',secondTarget='i'}){
  const jun=values.map(()=>1),steps=[];
  let evaluations=0;
  for(let i=0;i<=iEnd;i++){
    const begin=jStart==='i+1'?i+1:jStart==='i'?i:0;
    for(let j=begin;j<values.length;j++){
      const checks=[{op:cond,result:rankTest(values[i],cond,values[j])}];
      let updated=null;
      if(checks[0].result)updated=target==='i'?i:j;
      else if(second==='elif'){
        const op=rankOpposite[cond],result=rankTest(values[i],op,values[j]);
        checks.push({op,result});
        if(result)updated=secondTarget==='i'?i:j;
      }else if(second==='else')updated=secondTarget==='i'?i:j;
      if(updated!==null)jun[updated]++;
      evaluations+=checks.length;
      steps.push({i,j,checks,updated,jun:[...jun]});
    }
  }
  return {steps,jun,pairs:steps.length,evaluations};
}
const rankList=values=>'['+values.join(', ')+']';
const rankSelect=(name,label,options,value)=>'<label>'+esc(label)+'<select data-'+name.toLowerCase()+'>'+options.map(([v,t])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
const rankCode=(lines,active)=>'<ol class="sim-code">'+lines.map((line,k)=>'<li class="'+(k===active?'sim-current':'')+'"><code>'+esc(line)+'</code></li>').join('')+'</ol>';
const rankArray=(name,values,changed)=>'<table class="sim-board"><caption>'+esc(name)+'</caption><tr><th>添字</th>'+values.map((_,k)=>'<th>'+k+'</th>').join('')+'</tr><tr><th>値</th>'+values.map((v,k)=>'<td class="'+(k===changed?'sim-current':'')+'">'+v+'</td>').join('')+'</tr></table>';

export function rankingBench(el,model,[mode,...data]){
  let values=[...data],current=mode;
  el.innerHTML='<div class="row" role="group" aria-label="モードの切り替え">'+rankModes.map((t,k)=>'<button type="button" data-mode="'+(k+1)+'">'+t+'</button>').join('')+'</div>'+
    '<fieldset><legend>5つの班の得点（変えると、そのモードの最初から）</legend><div class="row">'+values.map((v,k)=>'<label>班'+rankNames[k]+'（添字'+k+'）<input type="number" min="0" max="100" step="1" value="'+v+'" data-value="'+k+'"></label>').join('')+'</div></fieldset><div data-stage></div>';
  const stage=el.querySelector('[data-stage]');
  el.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{current=Number(b.dataset.mode);show();});
  el.querySelectorAll('[data-value]').forEach(input=>input.onchange=()=>{
    const v=Math.max(0,Math.min(100,Math.round(Number(input.value)||0)));input.value=v;values[Number(input.dataset.value)]=v;show();
  });
  function show(){
    el.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.mode)===current)));
    [rankConcept,rankTrace,rankImprove][current-1](stage,values);
  }
  show();
}

function rankConcept(stage,values){
  let selected=null,all=false;const shown=new Set();
  const ranks=correctRanks(values);
  function draw(){
    const higher=selected===null?[]:values.map(v=>v>values[selected]);
    const count=higher.filter(Boolean).length;
    stage.innerHTML='<p>班を一つ選ぶと、その班より得点が高い班に「高」が付きます。「高」の数と順位の関係を見つけよう（最高順位は1位、同じ得点は同順位）。</p>'+
      '<div class="row">'+values.map((_,k)=>'<button type="button" data-pick="'+k+'" aria-pressed="'+(k===selected)+'">班'+rankNames[k]+'</button>').join('')+'</div>'+
      '<table class="sim-board"><thead><tr><th>班</th><th>得点</th><th>選んだ班と比べて</th><th>順位</th></tr></thead><tbody>'+values.map((v,k)=>{
        const mark=selected===null?'—':k===selected?'選んだ班':higher[k]?'高':v===values[selected]?'同じ':'低';
        const rank=all||shown.has(k)?ranks[k]+' 位':'？';
        return '<tr class="'+(k===selected?'sim-current':'')+'"><th>'+rankNames[k]+'</th><td>'+v+'<span class="rank-bar" style="width:'+v+'%"></span></td><td>'+mark+'</td><td>'+rank+'</td></tr>';
      }).join('')+'</tbody></table>'+
      '<div class="row"><button type="button" data-reveal'+(selected===null?' disabled':'')+'>選んだ班の順位を表示</button><label><input type="checkbox" data-all'+(all?' checked':'')+'> すべての順位を表示</label></div>'+
      '<p role="status">'+(selected===null?'まず班を一つ選ぼう。':'班'+rankNames[selected]+'より得点が高い班は '+count+' 個。'+(shown.has(selected)||all?'順位は '+ranks[selected]+' 位。「高」の数と比べよう。':'順位はいくつになるか予想してから表示しよう。'))+'</p>';
    stage.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.pick);draw();stage.querySelector('[data-pick="'+selected+'"]').focus();});
    stage.querySelector('[data-reveal]').onclick=()=>{shown.add(selected);draw();};
    stage.querySelector('[data-all]').onchange=e=>{all=e.target.checked;draw();};
  }
  draw();
}

function rankTrace(stage,values){
  let cond='',target='',done=0,hits=0,guesses=0,message='';
  const condText={'<':'Tokuten[i] < Tokuten[j]','>':'Tokuten[i] > Tokuten[j]','<=':'Tokuten[i] <= Tokuten[j]'};
  const targetText={i:'Jun[i] ← Jun[i] + 1',j:'Jun[j] ← Jun[j] + 1'};
  function draw(){
    const ready=Boolean(cond&&target),run=ready?rankingSteps(values,{cond,target}):null;
    const step=run&&done?run.steps[done-1]:null,finished=run&&done===run.pairs;
    const lines=['Tokuten ← '+rankList(values),'Jun ← '+rankList(values.map(()=>1)),'i を 0 から 4 まで 1 ずつ増やしながら繰り返す：','    j を 0 から 4 まで 1 ずつ増やしながら繰り返す：','        もし '+(condText[cond]||'【比較】')+' ならば：','            '+(targetText[target]||'【更新】'),'表示する(Jun)'];
    const active=finished?6:step?(step.updated!==null?5:4):-1;
    const memory=step?'<p>i = '+step.i+'　j = '+step.j+'</p><p>Tokuten[i] = '+values[step.i]+'　Tokuten[j] = '+values[step.j]+'</p><p>条件：'+values[step.i]+' '+esc(cond)+' '+values[step.j]+' → '+(step.checks[0].result?'真':'偽')+'</p>':'<p>まだ実行していません。</p>';
    stage.innerHTML='<p>空欄の【比較】と【更新】を選んでから、1組ずつ実行します。実行する前に、条件が真になるか偽になるかを予想しよう。</p>'+
      '<div class="row">'+rankSelect('cond','【比較】',[['','選ぶ'],...Object.entries(condText)],cond)+rankSelect('target','【更新】',[['','選ぶ'],...Object.entries(targetText)],target)+'</div>'+
      '<div class="study-pair">'+rankCode(lines,active)+'<div>'+memory+rankArray('Jun',step?step.jun:values.map(()=>1),step?.updated??null)+'<p>実行した比較 '+done+' / '+(run?run.pairs:25)+'　予想の的中 '+hits+' / '+guesses+'</p></div></div>'+
      '<div class="row"><button type="button" data-guess="1"'+(!ready||finished?' disabled':'')+'>真と予想して実行</button><button type="button" data-guess="0"'+(!ready||finished?' disabled':'')+'>偽と予想して実行</button><button type="button" data-rest'+(!ready||finished?' disabled':'')+'>残りをまとめて実行</button><button type="button" data-restart>最初から</button></div>'+
      '<p role="status">'+esc(finished?ending(run):message||(ready?'i = 0、j = 0 の組から始めます。':'【比較】と【更新】を選ぼう。'))+'</p>';
    stage.querySelector('[data-cond]').onchange=e=>{cond=e.target.value;restart();};
    stage.querySelector('[data-target]').onchange=e=>{target=e.target.value;restart();};
    stage.querySelectorAll('[data-guess]').forEach(b=>b.onclick=()=>{
      const next=run.steps[done],truth=next.checks[0].result,guess=b.dataset.guess==='1';
      guesses++;if(guess===truth)hits++;done++;
      message='i = '+next.i+'、j = '+next.j+'：'+values[next.i]+' '+cond+' '+values[next.j]+' は'+(truth?'真':'偽')+'。'+(guess===truth?'予想どおり。':'予想と違いました。')+(next.updated!==null?'Jun['+next.updated+'] が '+next.jun[next.updated]+' になった。':'Jun は変わらない。');
      draw();stage.querySelector('[data-guess="'+b.dataset.guess+'"]')?.focus();
    });
    stage.querySelector('[data-rest]').onclick=()=>{done=run.pairs;draw();};
    stage.querySelector('[data-restart]').onclick=restart;
  }
  function ending(run){
    const ranks=correctRanks(values),same=run.jun.join()===ranks.join();
    return '表示：Jun = '+rankList(run.jun)+'。MODE01の考え方で求めた順位 '+rankList(ranks)+(same?' と一致しました。条件が真になったのはどんな組だったか説明してみよう。':' と一致しません。どの班の値がずれたかを見て、【比較】と【更新】の組合せを見直そう。');
  }
  function restart(){done=0;hits=0;guesses=0;message='';draw();}
  draw();
}

function rankImprove(stage,values){
  const choice={iEnd:'4',jStart:'0',cond:'',target:'',second:'',secondTarget:''};
  let done=0;
  const startText={'0':'0','i':'i','i+1':'i + 1'};
  const updateText={i:'Jun[i] ← Jun[i] + 1',j:'Jun[j] ← Jun[j] + 1'};
  function draw(){
    const range={iEnd:Number(choice.iEnd),jStart:choice.jStart};
    const shape=rankingSteps(values,{...range,cond:'<',target:'i'});
    const compared=new Set(shape.steps.map(s=>s.i+','+s.j));
    const ready=Boolean(choice.cond&&choice.target&&choice.second&&choice.secondTarget);
    const run=ready?rankingSteps(values,{...range,...choice}):null;
    const executed=run?run.steps.slice(0,done):[],step=executed.at(-1),finished=run&&done===run.pairs;
    const same=shape.steps.filter(s=>s.i===s.j).length,repeat=shape.steps.filter(s=>s.i>s.j&&compared.has(s.j+','+s.i)).length;
    const secondLine=choice.second==='elif'?'        そうでなくもし Tokuten[i] '+rankOpposite[choice.cond||'<']+' Tokuten[j] ならば：':choice.second==='else'?'        そうでなければ：':'        【分岐】';
    const lines=['Tokuten ← '+rankList(values),'Jun ← '+rankList(values.map(()=>1)),'i を 0 から '+choice.iEnd+' まで 1 ずつ増やしながら繰り返す：','    j を '+startText[choice.jStart]+' から 4 まで 1 ずつ増やしながら繰り返す：','        もし Tokuten[i] '+(choice.cond||'【比較】')+' Tokuten[j] ならば：','            '+(updateText[choice.target]||'【更新1】'),secondLine,'            '+(updateText[choice.secondTarget]||'【更新2】'),'表示する(Jun)'];
    const active=finished?8:step?(step.checks.length===1?(step.updated!==null?5:4):(step.updated!==null?7:6)):-1;
    const result=new Map(executed.map(s=>[s.i+','+s.j,s.updated===null?'なし':s.updated===s.i?'i↓':'j↓']));
    const matrix='<table class="sim-board rank-matrix"><caption>比較マトリックス（行 i ・ 列 j）</caption><tr><th>i＼j</th>'+values.map((_,j)=>'<th>'+j+'</th>').join('')+'</tr>'+values.map((_,i)=>'<tr><th>'+i+'</th>'+values.map((_,j)=>{
      const key=i+','+j,on=compared.has(key),now=step&&step.i===i&&step.j===j;
      const label=!on?'－':result.get(key)||(i===j?'同':i>j&&compared.has(j+','+i)?'重':'比');
      return '<td class="'+(now?'sim-current':on?'rank-on':'rank-off')+'">'+label+'</td>';
    }).join('')+'</tr>').join('')+'</table><small>比＝比べる組、同＝同じ添字どうし、重＝入れ替えた組の2回目、i↓・j↓＝順位の値を1増やした要素</small>';
    stage.innerHTML='<p>STEP A：比べる範囲を選び、比較マトリックスで比べるマスの数を確かめよう。STEP B：一組を一回だけ比べても正しい順位になる更新の規則を選んで実行しよう。</p>'+
      '<div class="row">'+rankSelect('iEnd','iの終わり',[['4','4'],['3','3']],choice.iEnd)+rankSelect('jStart','jの始まり',[['0','0'],['i','i'],['i+1','i + 1']],choice.jStart)+'</div>'+
      '<div class="study-pair"><div>'+matrix+'<p>比べる組：'+shape.pairs+' 組（すべての i・j の組を比べると 25 組）<br>同じ添字どうし：'+same+' 組　入れ替えた組の2回目：'+repeat+' 組</p></div><div>'+
      '<div class="row">'+rankSelect('cond','【比較】',[['','選ぶ'],['<','<'],['>','>']],choice.cond)+rankSelect('target','【更新1】',[['','選ぶ'],['i','Jun[i]を1増やす'],['j','Jun[j]を1増やす']],choice.target)+rankSelect('second','【分岐】',[['','選ぶ'],['elif','そうでなくもし（逆の比較）'],['else','そうでなければ']],choice.second)+rankSelect('secondTarget','【更新2】',[['','選ぶ'],['i','Jun[i]を1増やす'],['j','Jun[j]を1増やす']],choice.secondTarget)+'</div>'+
      rankCode(lines,active)+rankArray('Jun',step?step.jun:values.map(()=>1),step?.updated??null)+
      '<p>比べた組 '+done+' / '+shape.pairs+'　条件式の評価 '+executed.reduce((s,x)=>s+x.checks.length,0)+' 回</p></div></div>'+
      '<div class="row"><button type="button" data-next'+(!ready||finished?' disabled':'')+'>1組進める</button><button type="button" data-rest'+(!ready||finished?' disabled':'')+'>残りをまとめて実行</button><button type="button" data-restart>最初から</button></div>'+
      '<p role="status">'+esc(finished?ending(run):step?describe(step):ready?'i = 0 から始めます。':'【比較】【更新1】【分岐】【更新2】を選ぶと実行できます。')+'</p>';
    for(const key of Object.keys(choice)){const attr='[data-'+key.toLowerCase()+']';stage.querySelector(attr).onchange=e=>{choice[key]=e.target.value;done=0;draw();stage.querySelector(attr).focus();};}
    stage.querySelector('[data-next]').onclick=()=>{done++;draw();stage.querySelector('[data-next]')?.focus();};
    stage.querySelector('[data-rest]').onclick=()=>{done=run.pairs;draw();};
    stage.querySelector('[data-restart]').onclick=()=>{done=0;draw();};
  }
  function describe(s){
    return 'i = '+s.i+'、j = '+s.j+'：'+s.checks.map(c=>values[s.i]+' '+c.op+' '+values[s.j]+' は'+(c.result?'真':'偽')).join('、')+'。'+(s.updated===null?'どちらも増やさない。':'Jun['+s.updated+'] を1増やした。');
  }
  function ending(run){
    const ranks=correctRanks(values),same=run.jun.join()===ranks.join();
    return '表示：Jun = '+rankList(run.jun)+(same?'。正しい順位 '+rankList(ranks)+' と一致しました。':'。正しい順位 '+rankList(ranks)+' と一致しません。範囲・更新・分岐のどれが原因かを、同じ得点の班や同じ添字のマスで確かめよう。')+
      (same&&run.pairs>values.length*(values.length-1)/2?'ただし、同じ添字どうしや入れ替えた組の2回目も比べていて、無駄な比較が残っています。':'')+'比べた組は '+run.pairs+' 組、条件式の評価は '+run.evaluations+' 回です。比べる組の数と、条件式を評価する回数は別に数えます。';
  }
  draw();
}

// ── お釣りシミュレーションLAB：1個200円。A＝100円玉2枚、B＝500円玉（お釣り100円玉3枚）、
//    C＝1000円札（お釣り500円玉1枚と100円玉3枚。500円玉が0枚なら100円玉8枚）。返せない客は買わずに帰る。 ──
const changeLabels=['','A','B','C'];
const changeMixes=[['均等（A・B・C 各3分の1）',[1,1,1]],['Aが多い（A 2分の1・B 4分の1・C 4分の1）',[2,1,1]],['Cが多い（A 4分の1・B 4分の1・C 2分の1）',[1,1,2]]];
export function changeStep([h,f],pay){
  if(pay===1)return {ok:true,next:[h+2,f],note:'お釣りはなし。100円玉を2枚受け取る。'};
  if(pay===2)return h>=3?{ok:true,next:[h-3,f+1],note:'500円玉を受け取り、100円玉3枚を返す。'}:{ok:false,next:[h,f],note:'100円玉が3枚未満なので返せない。'};
  if(f>=1&&h>=3)return {ok:true,next:[h-3,f-1],note:'500円玉1枚と100円玉3枚を返す。'};
  if(f===0&&h>=8)return {ok:true,next:[h-8,f],note:'500円玉が0枚なので、100円玉8枚を返す。'};
  return {ok:false,next:[h,f],note:f>=1?'500円玉はあるが、100円玉が3枚未満なので返せない。':'500円玉が0枚で、100円玉も8枚未満なので返せない。'};
}
export function changeTrace(h,f,pays){
  let state=[h,f];
  const rows=pays.map((pay,k)=>{const r=changeStep(state,pay);state=r.next;return {customer:k+1,pay,...r};});
  return {rows,state,shortages:rows.filter(r=>!r.ok).length};
}
// 再現できる乱数（同じ種なら同じ客の並び）。
export function changeRandom(seed){
  let a=seed>>>0;
  return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
}
export function changePays(random,count,mix){
  const total=mix[0]+mix[1]+mix[2];
  return Array.from({length:count},()=>{const x=random()*total;return x<mix[0]?1:x<mix[0]+mix[1]?2:3;});
}
export function changeAverages({start500,customers,trials,mix,seed,coins}){
  const random=changeRandom(seed);
  return coins.map(start100=>{
    let sum=0;
    for(let t=0;t<trials;t++)sum+=changeTrace(start100,start500,changePays(random,customers,mix)).shortages;
    return {coins:start100,average:sum/trials};
  });
}
const changeRules='<table class="sim-board"><caption>支払いとお釣りの規則（1個200円）</caption><tr><th>支払い</th><th>受け取る硬貨</th><th>返すお釣り</th></tr><tr><th>A</th><td>100円玉2枚</td><td>なし</td></tr><tr><th>B</th><td>500円玉1枚</td><td>100円玉3枚</td></tr><tr><th>C</th><td>なし（1000円札）</td><td>500円玉1枚と100円玉3枚（500円玉が0枚なら100円玉8枚）</td></tr></table>';
const changeNumber=(name,label,value,max)=>'<label>'+esc(label)+'<input type="number" min="0" max="'+max+'" step="1" value="'+value+'" data-'+name+'></label>';
const changeClamp=(input,max)=>{const v=Math.max(0,Math.min(max,Math.round(Number(input.value)||0)));input.value=v;return v;};

export function changeBench(el,model,[mode,start100,start500,...pays]){
  const original=[...pays];let current=mode;
  el.innerHTML='<div class="row" role="group" aria-label="モードの切り替え"><button type="button" data-mode="1">1人ずつ追う</button><button type="button" data-mode="2">多数回の試行で比べる</button></div>'+changeRules+'<div data-stage></div>';
  const stage=el.querySelector('[data-stage]');
  el.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{current=Number(b.dataset.mode);show();});
  function show(){
    el.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.mode)===current)));
    if(current===1)changeOneByOne(stage,start100,start500,pays,original,next=>{pays=next;});
    else changeMany(stage,start500);
  }
  show();
}

function changeOneByOne(stage,start100,start500,initialPays,original,keep){
  let h0=start100,f0=start500,pays=[...initialPays],done=0,hits=0,guesses=0,message='';
  function draw(){
    const run=changeTrace(h0,f0,pays),rows=run.rows.slice(0,done),last=rows.at(-1),finished=done===pays.length;
    const state=last?last.next:[h0,f0];
    stage.innerHTML='<p>客が1人来るたびに、お釣りを返せるかを判定してから硬貨の枚数を更新します。次の客を処理する前に、販売できるか不足になるかを予想しよう。</p>'+
      '<div class="row">'+changeNumber('h','開店前の100円玉（枚）',h0,30)+changeNumber('f','開店前の500円玉（枚）',f0,10)+'<button type="button" data-shuffle>客の並びを引き直す</button><button type="button" data-original>最初の並びに戻す</button></div>'+
      '<p>客の並び：'+pays.map((p,k)=>'<span class="'+(k===done?'sim-current':'')+'">'+(k+1)+changeLabels[p]+'</span>').join(' ')+'</p>'+
      '<div class="study-pair"><table class="sim-board"><caption>処理の記録</caption><tr><th>客</th><th>支払い</th><th>判定</th><th>100円玉</th><th>500円玉</th></tr><tr><td>開店前</td><td>—</td><td>—</td><td>'+h0+'</td><td>'+f0+'</td></tr>'+
      rows.map(r=>'<tr class="'+(r===last?'sim-current':'')+'"><td>'+r.customer+'</td><td>'+changeLabels[r.pay]+'</td><td>'+(r.ok?'販売':'不足')+'</td><td>'+r.next[0]+'</td><td>'+r.next[1]+'</td></tr>').join('')+'</table>'+
      '<div><div class="sim-files"><div><b>100円玉</b><output>'+state[0]+' 枚</output></div><div><b>500円玉</b><output>'+state[1]+' 枚</output></div></div><p>処理した客 '+done+' / '+pays.length+'　不足 '+rows.filter(r=>!r.ok).length+' 回　予想の的中 '+hits+' / '+guesses+'</p></div></div>'+
      '<div class="row"><button type="button" data-guess="1"'+(finished?' disabled':'')+'>販売できると予想して次の客</button><button type="button" data-guess="0"'+(finished?' disabled':'')+'>不足と予想して次の客</button><button type="button" data-rest'+(finished?' disabled':'')+'>残りをまとめて処理</button><button type="button" data-restart>最初から</button></div>'+
      '<p role="status">'+esc(finished?'全員の処理が終わりました。不足は '+run.shortages+' 回、最後の枚数は100円玉 '+run.state[0]+' 枚・500円玉 '+run.state[1]+' 枚。不足が起きた客の直前の枚数を見直そう。':message||'1人目の客から始めます。')+'</p>';
    const reset=()=>{done=0;hits=0;guesses=0;message='';draw();};
    stage.querySelector('[data-h]').onchange=e=>{h0=changeClamp(e.target,30);reset();};
    stage.querySelector('[data-f]').onchange=e=>{f0=changeClamp(e.target,10);reset();};
    stage.querySelector('[data-shuffle]').onclick=()=>{pays=changePays(Math.random,pays.length,[1,1,1]);keep(pays);reset();};
    stage.querySelector('[data-original]').onclick=()=>{pays=[...original];keep(pays);reset();};
    stage.querySelectorAll('[data-guess]').forEach(b=>b.onclick=()=>{
      const r=run.rows[done],guess=b.dataset.guess==='1';
      guesses++;if(guess===r.ok)hits++;done++;
      message=r.customer+'人目（'+changeLabels[r.pay]+'）：'+r.note+(r.ok?'販売できる。':'不足。枚数は変えない。')+(guess===r.ok?'予想どおり。':'予想と違いました。');
      draw();stage.querySelector('[data-guess="'+b.dataset.guess+'"]')?.focus();
    });
    stage.querySelector('[data-rest]').onclick=()=>{done=pays.length;draw();};
    stage.querySelector('[data-restart]').onclick=reset;
  }
  draw();
}

function changeMany(stage,start500){
  const coins=Array.from({length:13},(_,k)=>k*5);
  const setting={start500,customers:20,trials:500,mix:0};
  let result=null,previous=null,runs=0;
  function chart(){
    const sets=[previous,result].filter(Boolean),top=Math.max(1,...sets.flatMap(s=>s.points.map(p=>p.average)));
    const x=c=>48+c/60*270,y=v=>160-v/top*130;
    const line=(s,cls)=>'<polyline class="'+cls+'" points="'+s.points.map(p=>x(p.coins)+','+y(p.average)).join(' ')+'"/>';
    return '<figure class="exam-chart"><svg viewBox="0 0 340 200" role="img" aria-label="開店前の100円玉の枚数と不足の平均回数のグラフ"><path d="M48 24V160H322" fill="none" stroke="currentColor"/>'+
      (previous?line(previous,'exam-previous'):'')+line(result,'exam-current')+result.points.map(p=>'<circle cx="'+x(p.coins)+'" cy="'+y(p.average)+'" r="3.5"/>').join('')+
      '<text x="44" y="28" text-anchor="end">'+top.toFixed(1)+'</text><text x="44" y="163" text-anchor="end">0</text><text x="48" y="176" text-anchor="middle">0</text><text x="318" y="176" text-anchor="middle">60</text><text x="185" y="194" text-anchor="middle">開店前の100円玉（枚）</text><text x="6" y="14">不足の平均回数</text></svg>'+
      '<figcaption>実線と点：今回の結果'+(previous?'　破線：前回の結果（'+esc(previous.label)+'）':'')+'</figcaption></figure>';
  }
  function draw(){
    stage.innerHTML='<p>開店前の100円玉を0枚から60枚まで5枚ずつ変え、それぞれ多数回試行して不足の平均回数を求めます。客の支払い方法は乱数で決まります。条件を一つ変えて、前回の結果と比べよう。</p>'+
      '<div class="row">'+changeNumber('f','開店前の500円玉（枚）',setting.start500,10)+
      '<label>来客数<select data-customers>'+[20,30].map(v=>'<option value="'+v+'"'+(v===setting.customers?' selected':'')+'>'+v+'人</option>').join('')+'</select></label>'+
      '<label>試行回数<select data-trials>'+[100,500,1000].map(v=>'<option value="'+v+'"'+(v===setting.trials?' selected':'')+'>'+v+'回</option>').join('')+'</select></label>'+
      '<label>支払い方法の割合<select data-mix>'+changeMixes.map(([t],k)=>'<option value="'+k+'"'+(k===setting.mix?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'+
      '<button type="button" data-run>シミュレーションを実行</button></div>'+
      (result?chart()+'<details><summary>結果の表を開く</summary><table class="sim-board"><tr><th>100円玉</th>'+result.points.map(p=>'<td>'+p.coins+'</td>').join('')+'</tr><tr><th>不足の平均</th>'+result.points.map(p=>'<td>'+p.average.toFixed(2)+'</td>').join('')+'</tr></table></details>':'<p>まだ実行していません。グラフの形を予想してから実行しよう。</p>')+
      '<p role="status">'+(result?esc('今回：'+result.label+'。100円玉を増やすと平均はどう変わったか、前回と比べて何が変わったかを説明しよう。'):'')+'</p>';
    stage.querySelector('[data-f]').onchange=e=>{setting.start500=changeClamp(e.target,10);};
    stage.querySelector('[data-customers]').onchange=e=>{setting.customers=Number(e.target.value);};
    stage.querySelector('[data-trials]').onchange=e=>{setting.trials=Number(e.target.value);};
    stage.querySelector('[data-mix]').onchange=e=>{setting.mix=Number(e.target.value);};
    stage.querySelector('[data-run]').onclick=()=>{
      runs++;previous=result;
      const points=changeAverages({...setting,mix:changeMixes[setting.mix][1],seed:runs,coins});
      result={points,label:'500円玉 '+setting.start500+' 枚・来客 '+setting.customers+' 人・試行 '+setting.trials+' 回・'+changeMixes[setting.mix][0].replace(/（.*/,'')};
      draw();stage.querySelector('[data-run]').focus();
    };
  }
  draw();
}

// ── 評価式LAB：目的に合わせて、係数・試行回数で割るか・逆数をとるかを選び、最も良い案がどう変わるかを比べる ──
const evaluationNames=['案P','案Q','案R'];
const evaluationPresets=[['係数をすべて1にする',{wA:1,wB:1,wC:1}],['不足を重く見る（A×50）',{wA:50,wB:1,wC:1}],['不足を重く見て、硬貨の金額の比も考える（A×50、C×5）',{wA:50,wB:1,wC:5}]];
export function evaluationScores(plans,{wA,wB,wC,perTrial,inverse}){
  const scored=plans.map(([n,a,b,c])=>{
    const inner=wA*a+wB*b+wC*c,base=perTrial?inner/n:inner;
    return {inner,base,score:inverse?(base>0?1/base:Infinity):base};
  });
  const target=inverse?Math.max(...scored.map(s=>s.score)):Math.min(...scored.map(s=>s.score));
  const best=scored.map((s,k)=>s.score===target?k:-1).filter(k=>k>=0);
  return {scored,best};
}
export function evaluationBench(el,model,values){
  const plans=[0,1,2].map(k=>values.slice(k*4,k*4+4));
  const form={wA:1,wB:1,wC:1,perTrial:false,inverse:false};
  el.innerHTML='<p>目的：お釣りの不足を減らし、店に置く硬貨（金額）も減らしたい。3つの準備案をシミュレーションした結果を、自分で組み立てた評価式で比べます。</p>'+
    '<table class="sim-board"><caption>シミュレーションの結果（独自の値）</caption><tr><th>案</th><th>試行回数 N</th><th>不足回数の合計 A</th><th>終了時の100円玉の合計 B</th><th>終了時の500円玉の合計 C</th></tr>'+plans.map((p,k)=>'<tr><th>'+evaluationNames[k]+'</th>'+p.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table><div data-stage></div>';
  const stage=el.querySelector('[data-stage]');
  function draw(){
    const {scored,best}=evaluationScores(plans,form);
    const inner='A×'+form.wA+' ＋ B×'+form.wB+' ＋ C×'+form.wC;
    const formula=form.inverse?'E ＝ 1 ÷ '+(form.perTrial?'（（'+inner+'）÷ N）':'（'+inner+'）'):'E ＝ '+(form.perTrial?'（'+inner+'）÷ N':inner);
    const top=Math.max(...scored.map(s=>Number.isFinite(s.score)?s.score:0),1e-9);
    stage.innerHTML='<div class="row">'+[['wA','Aの係数'],['wB','Bの係数'],['wC','Cの係数']].map(([k,t])=>'<label>'+t+'<input type="number" min="0" max="100" step="1" value="'+form[k]+'" data-'+k.toLowerCase()+'></label>').join('')+
      '<label><input type="checkbox" data-pertrial'+(form.perTrial?' checked':'')+'> 試行回数 N で割る</label><label><input type="checkbox" data-inverse'+(form.inverse?' checked':'')+'> 逆数をとる</label></div>'+
      '<div class="row">'+evaluationPresets.map(([t],k)=>'<button type="button" data-preset="'+k+'">'+esc(t)+'</button>').join('')+'</div>'+
      '<p><b>評価式</b>　'+esc(formula)+'　<span class="sim-current">'+(form.inverse?'E が大きいほど良い':'E が小さいほど良い')+'</span></p>'+
      '<table class="sim-board"><tr><th>案</th><th>かっこの中（'+esc(inner)+'）</th><th>'+(form.perTrial?'1回あたり（÷N）':'Nで割らない')+'</th><th>評価値 E</th><th></th></tr>'+scored.map((s,k)=>'<tr class="'+(best.includes(k)?'sim-current':'')+'"><th>'+evaluationNames[k]+'</th><td>'+s.inner+'</td><td>'+(form.perTrial?+s.base.toFixed(3):'—')+'</td><td>'+(Number.isFinite(s.score)?+s.score.toFixed(4):'計算できない')+'</td><td><span class="rank-bar" style="width:'+Math.round(100*(Number.isFinite(s.score)?s.score:0)/top)+'%"></span></td></tr>').join('')+'</table>'+
      '<p role="status">'+esc('この評価式で最も良いのは '+best.map(k=>evaluationNames[k]).join('・')+'。その案は、目的の二つ（不足を減らす・置く金額を減らす）に本当に合っているか、表の値で確かめよう。')+'</p>';
    for(const k of ['wA','wB','wC'])stage.querySelector('[data-'+k.toLowerCase()+']').onchange=e=>{form[k]=changeClamp(e.target,100);draw();stage.querySelector('[data-'+k.toLowerCase()+']').focus();};
    stage.querySelector('[data-pertrial]').onchange=e=>{form.perTrial=e.target.checked;draw();};
    stage.querySelector('[data-inverse]').onchange=e=>{form.inverse=e.target.checked;draw();};
    stage.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{Object.assign(form,evaluationPresets[Number(b.dataset.preset)][1]);draw();});
  }
  draw();
}

// ── 動画再生・ダウンロードLAB：再生しながら受信を続けるとき、再生前に受信しておく時間と停止の関係 ──
// 条件は [再生時間(秒), 1秒あたりのデータ量(0.1MB単位), 通信速度(Mbps), 再生前に受信する時間(秒)]。
const streamFormat=v=>String(+v.toFixed(2));
export function streamingPlan(seconds,rate,mbps,wait){
  const speed=mbps/8,total=rate*seconds,download=total/speed,minimum=Math.max(0,download-seconds);
  // 再生に必要な量 rate×(t−wait) が受信済みの量 speed×t を超える最初の時刻（連続量として扱う）。
  const stall=wait<minimum-1e-9?rate*wait/(rate-speed):null;
  return {speed,total,download,minimum,stall,position:stall===null?null:stall-wait};
}
export function streamingBench(el,model,[seconds,rate10,mbps,wait]){
  const s={seconds,rate:rate10/10,mbps,wait};let shown=0;
  const fields=[['seconds','再生時間（秒）',10,300,10],['rate','1秒あたりのデータ量（MB）',0.5,5,0.1],['mbps','通信速度（Mbps）',1,50,1],['wait','再生前に受信する時間（秒）',0,300,5]];
  el.innerHTML='<p>動画は再生しながら受信を続けます。再生前に受信しておく時間を変えて、累積の受信量（青の線）と再生に必要な量（桃色の線）を比べよう。桃色の線が青の線を上回ると、再生が止まります。</p>'+
    '<div class="row">'+fields.map(([k,t,min,max,step])=>'<label>'+t+'<input type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+s[k]+'" data-'+k+'></label>').join('')+'</div>'+
    '<label>再生前に受信する時間を動かす<input type="range" min="0" max="300" step="1" value="'+s.wait+'" data-slider></label><div data-view></div>';
  const view=el.querySelector('[data-view]');
  for(const [k,,min,max,step] of fields)el.querySelector('[data-'+k+']').onchange=e=>{
    const v=Math.max(min,Math.min(max,Math.round((Number(e.target.value)||0)/step)*step));
    s[k]=+v.toFixed(1);e.target.value=s[k];if(k==='wait')el.querySelector('[data-slider]').value=s.wait;else shown=0;draw();
  };
  el.querySelector('[data-slider]').oninput=e=>{s.wait=Number(e.target.value);el.querySelector('[data-wait]').value=s.wait;draw();};
  function draw(){
    const p=streamingPlan(s.seconds,s.rate,s.mbps,s.wait);
    const end=Math.max(s.wait+s.seconds,p.download),x=t=>48+t/end*270,y=v=>160-v/p.total*130;
    const reach=Math.min(p.download,end);
    const played=p.stall===null?[[s.wait,0],[s.wait+s.seconds,p.total]]:[[s.wait,0],[p.stall,p.speed*p.stall]];
    const steps=['通信速度：'+streamFormat(s.mbps)+' Mbps ＝ '+streamFormat(s.mbps)+' ÷ 8 ＝ '+streamFormat(p.speed)+' MB/秒（8ビット＝1バイト）',
      '動画全体のデータ量：'+streamFormat(s.rate)+' MB/秒 × '+s.seconds+' 秒 ＝ '+streamFormat(p.total)+' MB',
      '全体の受信にかかる時間：'+streamFormat(p.total)+' ÷ '+streamFormat(p.speed)+' ＝ '+streamFormat(p.download)+' 秒',
      '再生中も受信は続くので、再生が終わるまでに受信し終えればよい。再生前に必要な時間は '+streamFormat(p.download)+' − '+s.seconds+' ＝ '+streamFormat(p.download-s.seconds)+' 秒'+(p.download<s.seconds?'（0未満なので、待たずに再生できる）':'')];
    view.innerHTML='<figure class="exam-chart"><svg viewBox="0 0 340 200" role="img" aria-label="時間と累積データ量のグラフ"><path d="M48 24V160H322" fill="none" stroke="currentColor"/>'+
      '<line x1="'+x(s.wait)+'" y1="24" x2="'+x(s.wait)+'" y2="160" class="exam-guide"/>'+
      '<polyline class="exam-download" points="'+x(0)+','+y(0)+' '+x(reach)+','+y(p.speed*reach)+' '+x(end)+','+y(p.speed*reach)+'"/>'+
      '<polyline class="exam-current" points="'+played.map(([t,v])=>x(t)+','+y(v)).join(' ')+'"/>'+
      (p.stall===null?'':'<circle cx="'+x(p.stall)+'" cy="'+y(p.speed*p.stall)+'" r="5"/><text x="'+x(p.stall)+'" y="'+(y(p.speed*p.stall)-9)+'" text-anchor="middle">停止</text>')+
      '<text x="44" y="28" text-anchor="end">'+streamFormat(p.total)+'</text><text x="44" y="163" text-anchor="end">0</text><text x="48" y="176" text-anchor="middle">0</text><text x="318" y="176" text-anchor="middle">'+streamFormat(end)+'</text><text x="'+x(s.wait)+'" y="20" text-anchor="middle">再生開始</text><text x="185" y="194" text-anchor="middle">受信を始めてからの時間（秒）</text><text x="6" y="14">累積のデータ量（MB）</text></svg>'+
      '<figcaption>青：累積の受信量　桃色：再生に必要な量（再生開始から）　縦の破線：再生開始</figcaption></figure>'+
      '<p role="status">'+esc(p.stall===null?'再生前に '+s.wait+' 秒受信すると、最後まで止まらずに再生できる。もっと短くしても止まらないか、境目を探そう。':'再生前に '+s.wait+' 秒受信すると、再生開始から '+streamFormat(p.position)+' 秒後（動画の '+streamFormat(p.position)+' 秒の位置）で受信が追いつかずに止まる。')+'</p>'+
      '<section><b>計算の段階</b><ol>'+steps.slice(0,shown).map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol><div class="row"><button type="button" data-step'+(shown>=steps.length?' disabled':'')+'>次の段階を表示</button><button type="button" data-hide'+(shown?'':' disabled')+'>段階を隠す</button></div></section>';
    view.querySelector('[data-step]').onclick=()=>{shown++;draw();view.querySelector('[data-step]')?.focus();};
    view.querySelector('[data-hide]').onclick=()=>{shown=0;draw();};
  }
  draw();
}
