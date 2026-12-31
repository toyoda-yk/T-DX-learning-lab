import {esc} from './core.js?v=20261231142319888';
import {studyPanel,hintSteps} from './learning-ui.js?v=20261231142319888';
import {deviceCounts,byteSteps} from './experiment-models.js?v=20261231142319888';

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

// 端末台帳。操作前の資料と、判断後に開く結果・冊子への問いを分離する。
const dbModes=['セル数','更新','主キー','検索','履歴'];
const dbRefs=[
 ['問1 ア ｜ 122〜123','表1と表2で、既にある店舗から一冊増えると行が増える表を指そう。','見出しを除き、同数の件数とその次を比べよう。空欄直後の条件を初めて満たすのはどちら？'],
 ['問2 イ ｜ 122〜123','候補を一つ選び、変更対象が書かれたセルを二つの方式で指そう。','一件だけの訂正と共有情報の訂正を区別し、変更箇所が減る理由を説明しよう。'],
 ['問3 ウ・エ ｜ 124〜125','図1の規則と表4の矢印を一本ずつ照合しよう。','同名の反例で候補を検証しよう。分けた後に残すIDと再計算できる項目について、二つの判断をそれぞれ説明しよう。'],
 ['問4 オ ｜ 126〜127','表5と一覧の共通項目を探そう。','127ページの問い合わせを一つ選び、残す行・参照する表・表示する列を自分の言葉で説明しよう。'],
 ['問4 オ ｜ 126〜127','返却時に空になる欄を表5で指そう。','各問い合わせを「今の表で分かる」「過去の記録が必要」に分けよう。どの列が失われることが根拠になる？']
];
export function dbRecords(n,r,duplicate=false){
  const rooms=Array.from({length:r},(_,i)=>['R'+(i+1),'室'+(i+1),201+i]);
  const devices=Array.from({length:n},(_,i)=>['D'+(i+1),'端末'+(duplicate&&i===1?1:i+1),rooms[i%r][0]]);
  return {rooms,devices,joined:devices.map(d=>[...d,...rooms.find(a=>a[0]===d[2]).slice(1)])};
}
export function dbSearch(devices,filter,join,project){
  const loans=devices.map(([id],i)=>[id,['青班','緑班','空き'][i%3],[8,10,null][i%3]]);
  const selected=loans.filter(row=>filter===0||row[2]!=null&&(filter===1||row[2]<10));
  const rows=selected.map(([id,user,day])=>[id,user,day===null?'—':'6/'+day,...(join?[devices.find(d=>d[0]===id)[1]]:[])]);
  const cols=['端末ID','利用班','期限',...(join?['端末名']:[])];
  const indices=project===0?cols.map((_,i)=>i):project===1?[0,1]:[3,1];
  const missing=project===2&&!join;
  return {loans,selected,missing,cols:indices.map(i=>cols[i]),rows:missing?[]:rows.map(row=>indices.map(i=>row[i]))};
}
export function dbHistory(step){
  const history=[['4/10','青班','貸出'],['4/12','青班','返却'],['4/15','緑班','貸出'],['4/17','緑班','返却']].slice(0,step);
  const last=history.at(-1);
  return {history,current:last?.[2]==='貸出'?[last[1],last[0]]:['—','—'],count:history.filter(row=>row[2]==='貸出').length};
}
const dbButton=(act,text,on=false,off=false)=>'<button type="button" data-db="'+act+'"'+(off?' disabled':'')+(on?' aria-pressed="true"':'')+'>'+text+'</button>';
const dbSelect=(key,title,opts,value)=>'<label>'+title+'<select data-setting="'+key+'">'+opts.map((label,i)=>'<option value="'+i+'"'+(value===i?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>';
function dbTable(title,cols,rows,mark=()=>false){
  return '<div class="lab-table" tabindex="0"><table><caption>'+esc(title)+'</caption><thead><tr>'+cols.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map((row,i)=>'<tr>'+row.map((cell,j)=>'<td'+(mark(i,j)?' class="db-mark"':'')+'>'+esc(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const dbPair=(a,b)=>'<div class="study-pair"><div>'+a+'</div><div>'+b+'</div></div>';
const dbRoom=['室ID','室名','内線'],dbDevice=['端末ID','端末名','室ID'],dbJoined=[...dbDevice,'室名','内線'];
function dbCells(s,d){
  const {n,r}=s,[one,two]=deviceCounts(n,r);
  const limit=Math.floor(3*r/2)+1;
  const series=Array.from({length:12-r+1},(_,i)=>deviceCounts(i+r,r));
  const line=k=>series.map((a,i)=>(30+i*26)+','+(160-a[k]*2.25)).join(' ');
  const graph='<svg viewBox="0 0 346 192" role="img" aria-label="台数ごとのセル数。実線が一表、破線が分離後"><path d="M30 12V160H333" fill="none" stroke="currentColor"/>'+
    [0,20,40,60].map(y=>'<text x="4" y="'+(164-y*2.25)+'">'+y+'</text>').join('')+
    series.map((a,i)=>'<text x="'+(30+i*26)+'" y="180" text-anchor="middle">'+(r+i)+'</text>').join('')+
    '<polyline points="'+line(0)+'" fill="none" stroke="#006681" stroke-width="3"/><polyline points="'+line(1)+'" fill="none" stroke="#a02b57" stroke-width="3" stroke-dasharray="6 4"/>'+
    '<path d="M'+(30+(n-r)*26)+' 12v148" stroke="#171717" stroke-width="2"/></svg>';
  return {
    task:'端末を各室に順に登録します。見出しを除き、今の台数ではどちらのセル数が少ない？',
    controls:dbSelect('rooms','管理室数',['1室','2室','3室','4室'],r-1),
    before:dbPair(dbTable('一表で管理',dbJoined,d.joined,i=>i===n-1),dbTable('分離後 ① 端末表',dbDevice,d.devices,i=>i===n-1)+dbTable('② 室表',dbRoom,d.rooms)),
    choices:['一表','同じ','分離後'],answer:one<two?0:one===two?1:2,
    hints:['端末が増えたとき、室表にも新しい行は要る？','端末1台に必要な列数を比べよう。'],
    focus:'増える行と、室数だけで決まる行を区別しよう。',
    result:'<div class="study-metrics"><div>一表<strong>'+one+' セル</strong>5 × '+n+'</div><div>分離後<strong>'+two+' セル</strong>3 × '+n+' ＋ 3 × '+r+'</div></div>'+
      dbPair('<p>縦はセル数、横は台数。実線は一表、破線は分離後、縦線は現在の台数。</p>'+graph,
      dbTable('境界の前後',['台数','一表','分離後'],[limit-1,limit].map(k=>[k,...deviceCounts(k,r).slice(0,2)])))+
      '<p>1台増えると一表は5セル、分離後は3セル増えます。室表の '+3*r+' セルを、1台につき2セルの差で上回る最初の台数は '+limit+' 台。'+(r%2?'今回は同数を通らず逆転します。':'同数のときはまだ減っていません。')+'</p>'
  };
}
function dbUpdates(s,d){
  const shared=s.target===0;
  const changed=(row,i)=>shared?row[2]==='R1':i===0;
  const edits=d.joined.filter(changed).length;
  const replace=(row,j)=>row.map((v,k)=>j===k?(shared?'西室':'新端末'):v);
  const after=d.joined.map((row,i)=>changed(row,i)&&(!s.skip||i===0)?replace(row,shared?3:1):row);
  const split=shared?d.rooms:d.devices;
  return {
    task:'一表の方式と分離した方式で、それぞれ何か所の訂正が必要？',
    controls:dbSelect('target','訂正する内容',['R1 の室名を西室に変更','D1 の端末名を新端末に変更'],s.target),
    before:dbPair(dbTable('一表',dbJoined,d.joined),dbTable('分離後の訂正対象',shared?dbRoom:dbDevice,split)),
    choices:['一表の方が多い','同じ','分離後の方が多い'],answer:edits>1?0:1,
    hints:['変更したいのはIDそのものかな？','同じ対象を示すIDの行を探そう。'],
    focus:'同じ事実が何か所に書かれているか数えよう。',
    result:'<p>必要な訂正は一表で '+edits+' か所、分離後は1か所。'+(edits===1?'一件に固有の変更なら差はありません。':'室IDは変えず、室表の一行を直せば全端末から正しい室名を参照できます。')+'</p>'+
      (edits>1?dbButton('skip',s.skip?'すべて修正する':'一表を1か所だけ直す'):'')+
      (s.skip?'<p>同じR1に二つの室名が残りました。あと '+(edits-1)+' か所を確認しよう。</p>':'')+
      dbPair(dbTable('一表の変更後',dbJoined,after,(i,j)=>after[i][j]!==d.joined[i][j]),
      dbTable('分離後の変更',shared?dbRoom:dbDevice,split.map((row,i)=>i?row:replace(row,1)),(i,j)=>!i&&j===1))
  };
}
function dbKeys(s,d){
  const set=dbRecords(s.n,s.r,true);
  const dup=set.devices.filter((row,i,a)=>a.some((other,k)=>i!==k&&other[s.key]===row[s.key]));
  const cols=['端末ID','端末名','室ID'];
  return {
    task:'端末IDは必須で再利用しません。端末名は同じでもよく、同じ室に何台も置けます。D2をD1と同名にした後も、選んだ列で今後ずっと一台を特定できる？',
    controls:dbSelect('key','主キー候補',cols,s.key),
    before:dbTable('変更前',dbDevice,d.devices,(_,j)=>j===s.key),
    choices:['必ずできる','保証できない'],answer:s.key===0?0:1,
    hints:['今ある行だけで判断してよいかな？','同名や同室の端末が増えた場合を試そう。'],
    focus:'今の値の重複と、登録規則による一意性を分けよう。',
    result:'<p>'+cols[s.key]+'で重複する行は '+dup.length+' 件。'+(s.key===0?'必須かつ一台に一つのIDを使います。':'今の例で重ならなくても、登録規則は重複を許しています。')+'</p>'+
      '<div class="row">'+dbButton('split','室名・内線を室表へ分離',s.split===1)+dbButton('merge','室IDで結合',s.split===2,!s.split)+'</div>'+
      (s.split===1?dbPair(dbTable('端末表',dbDevice,set.devices,(_,j)=>j===2),dbTable('室表',dbRoom,set.rooms,(_,j)=>j===0)):
      dbTable(s.split?'室IDで対応を復元':'同名の端末を登録',dbJoined,set.joined,(i,j)=>j===s.key&&dup.includes(set.devices[i])))+
      '<p>室ID → 室名・内線。室IDは端末表では繰り返せますが、室表では一室を決めます。</p>'+
      dbSelect('parts','端末1台の付属品数（各200円）',['2個','3個','4個'],s.parts)+
      '<p>2個のときに保存した合計は400円。現在の再計算値は '+(s.parts+2)*200+' 円。'+(s.parts?'数量だけ更新すると保存した合計と矛盾します。':'数量を変えて両者を比べよう。')+'</p>'
  };
}
function dbQuery(s,d){
  const q=dbSearch(d.devices,s.filter,s.join,s.project);
  const good=s.filter===2&&s.join&&s.project===2;
  return {
    task:'今日は6月10日。期限を過ぎて貸出中の端末について、端末名と利用班だけを出したい。下の設定で目的の一覧ができる？',
    before:dbPair(dbTable('貸出状況',['端末ID','利用班','期限'],q.loans.map(([a,b,c])=>[a,b,c?'6/'+c:'—'])),dbTable('端末表',dbDevice,d.devices)),
    controls:dbSelect('filter','① 選択（行）',['すべて','貸出中','貸出中で期限が今日より前'],s.filter)+
      dbSelect('join','② 結合',['しない','端末IDで端末表と結合'],s.join)+
      dbSelect('project','③ 射影（列）',['全列','端末IDと利用班','端末名と利用班'],s.project),
    choices:['目的どおり','列が足りず実行できない','実行できるが目的と違う'],answer:q.missing?1:good?0:2,
    hints:['期限当日と「期限を過ぎた」は同じ？','端末名はどちらにある？'],
    focus:'行を残す条件と、必要な列の出所を区別しよう。',
    result:'<p>選択 '+q.loans.length+' 行 → '+q.selected.length+' 行 ／ '+(s.join?'端末IDで端末名を追加':'結合なし')+'</p>'+
      dbTable('射影の前 ｜ 選択で残った行'+(s.join?'と結合した端末名':''),['端末ID','利用班','期限',...(s.join?['端末名']:[])],
        q.selected.map(([id,user,day])=>[id,user,day?'6/'+day:'—',...(s.join?[d.devices.find(row=>row[0]===id)[1]]:[])]),(_,j)=>s.join&&j===3)+
      (q.missing?'<p>端末名は貸出状況にないため取り出せません。共通のIDを探そう。</p>':dbTable('取り出した結果',q.cols,q.rows)+
      '<p>'+(good?'期限当日と空きは含めず、必要な二列だけを表示できました。':s.filter!==2?'期限が今日の端末や空きを含めていないか、選択条件を確認しよう。':'表示された列を問題の指定と照らし合わせよう。')+'</p>')
  };
}
function dbPast(s){
  const now=dbHistory(s.step),next=dbHistory(s.step+1),event=next.history.at(-1);
  const title=event[0]+'　'+event[1]+'がD1を'+(event[2]==='貸出'?'借りる':'返す');
  const show=data=>dbPair(dbTable('現在表 ｜ 上書き',['ID','利用班','貸出日'],[['D1',...data.current]],()=>false),
    dbTable('D1の履歴 ｜ 追加',['日付','班','操作'],data.history, i=>i===data.history.length-1));
  const returned=event[2]==='返却';
  return {
    task:title+'。返却時は利用班と貸出日を空にします。この操作の直後、現在表だけで「'+(returned?'直前に借りていた班':'今借りている班')+'」を特定できる？',
    controls:'',before:show(now),choices:['特定できる','特定できない'],answer:returned?1:0,
    hints:['更新後の一行を思い浮かべよう。','知りたい時点の値は上書きされる？'],
    focus:'現在表で書き換わった欄と、履歴に追加された一行を比べよう。',
    result:show(next)+'<p>履歴で「貸出」の行を数えると '+next.count+' 回。'+(returned?'返却後の現在表は一度も借りていない場合と同じです。端末表と結合しても、誰が借りたかは戻りません。':'現在の借り手は分かります。以前に何回借りられたかは現在表だけでは分かりません。')+'</p>'+
      (s.step<3?dbButton('next','次の出来事を予想する'):dbTable('同じ現在表になる二つの経過',['経過','現在の利用班','貸出回数'],[['未貸出','—',0],['2回借りて返却','—',2]]))
  };
}
export function dbStart(mode,n,r){
  return {mode,n,r,target:0,key:1,split:0,parts:0,filter:0,join:0,project:0,step:0,skip:false,prediction:-1,ran:false};
}
export function dbLesson(s){
  return [dbCells,dbUpdates,dbKeys,dbQuery,dbPast][s.mode-1](s,dbRecords(s.n,s.r));
}
export function dbAct(s,act,value){
  if(act==='run'){if(s.prediction>=0)s.ran=true;return;}
  if(act==='predict'){s.prediction=value;return;}
  if(act==='skip'){s.skip=!s.skip;return;}
  if(act==='split'||act==='merge'){s.split=act==='split'?1:2;return;}
  if(act==='parts'){s.parts=value;return;}
  if(act==='next')s.step=Math.min(3,s.step+1);
  if(act==='rooms')s.r=value+1;
  if(act==='add'||act==='remove')s.n+=act==='add'?1:-1;
  if(['filter','join','project','key','target'].includes(act))s[act]=value;
  s.n=Math.min(12,Math.max(s.n,s.r,2));
  Object.assign(s,{prediction:-1,ran:false,skip:false,split:0,parts:0});
}
export function dbBench(body,lab,onMode,initial){
  let preset=0;
  let s=dbStart(...lab.cases[0].values);
  if(initial===5)s.mode=5;
  function draw(focus){
    const m=s.mode,ref=dbRefs[m-1],a=dbLesson(s);
    const modeBar=dbModes.map((name,i)=>dbButton('mode'+(i+1),'0'+(i+1)+' '+name,m===i+1)).join('');
    const setup=m===5?'':dbSelect('preset','初期条件',lab.cases.map(c=>c.label),preset)+
      dbButton('remove','− 1台',false,s.n<=Math.max(s.r,2))+'<b>'+s.n+' 台</b>'+dbButton('add','＋ 1台',false,s.n>=12);
    const controls='<div class="row">'+setup+a.controls+dbButton('reset','このモードをやり直す')+'</div>';
    const predict='<div class="row">'+a.choices.map((c,i)=>dbButton('p'+i,c,s.prediction===i,s.ran)).join('')+'</div>'+
      hintSteps(...a.hints)+(s.ran?dbButton('retry','もう一度予想する'):dbButton('run','実行して確かめる',false,s.prediction<0));
    const result=s.ran?studyPanel('着目 ｜ '+a.focus,'focus',
      '<p role="status">予想「'+esc(a.choices[s.prediction])+'」　'+(s.prediction===a.answer?'予想と一致しました。':'結果は「'+esc(a.choices[a.answer])+'」。違いを確認しよう。')+'</p>'+a.result)+
      studyPanel('冊子へ戻ろう ｜ '+ref[0]+'ページ','check','<p>'+ref[1]+'</p><p>'+ref[2]+'</p><label>どこに着目し、どう考えた？<textarea rows="2" placeholder="根拠を自分の言葉で書こう（保存されません）"></textarea></label>'+
        (m===4?dbButton('mode5','05 履歴で確かめる'):'')+'<p>冊子を解き直したら、STEP3で今の自分に必要な一題を選ぼう。</p>'):'';
    body.innerHTML='<div class="db-lab"><nav aria-label="学習モード">'+modeBar+'</nav>'+
      studyPanel('第2問A '+ref[0]+'ページ','focus','<p>'+a.task+'</p>')+
      studyPanel(m===5?'操作前の記録':'条件と資料','paper',controls+(m===1?'<p>黄色は末尾の端末です。1台増やして、両方式で増えるセルを比べよう。室数を変えると端末を順に割り当て直します。</p>':'')+a.before)+
      studyPanel('予想してみよう','ask',predict)+'<div data-outcome tabindex="-1">'+result+'</div></div>';
    if(focus)body.querySelector(focus)?.focus({preventScroll:true});
    if(focus==='[data-outcome]')body.querySelector(focus)?.scrollIntoView({block:'start'});
    if(focus==='[data-db="next"]'||focus==='[data-db="mode5"]')body.querySelector('.db-lab')?.scrollIntoView({block:'start'});
  }
  body.onclick=e=>{
    const button=e.target.closest('button[data-db]');
    if(!button||button.disabled)return;
    const act=button.dataset.db;
    if(act.startsWith('mode')){
      const mode=Number(act.slice(4));
      if(Math.min(mode,4)!==Math.min(s.mode,4)&&onMode){onMode(mode);return;}
      s=dbStart(mode,s.n,s.r);
    }else if(act==='reset')s=dbStart(s.mode,...lab.cases[preset].values.slice(1));
    else if(/^p\d$/.test(act))dbAct(s,'predict',Number(act[1]));
    else dbAct(s,act);
    draw(act==='run'?'[data-outcome]':'[data-db="'+act+'"]');
  };
  body.onchange=e=>{
    const key=e.target.dataset.setting;
    if(!key)return;
    const v=Number(e.target.value);
    if(key==='preset'){preset=v;s=dbStart(s.mode,...lab.cases[v].values.slice(1));}
    else dbAct(s,key,v);
    draw('[data-setting="'+key+'"]');
  };
  draw();
}

// 初見の規則を選び、予想と結果を照合する。通信開始後のデータ位置だけを数える簡略モデル。
const flowTitles=['信号を読む','番号を追う','再送を判断','配送に挑戦'];
const flowPages=[
 ['問1 カ ｜ 128〜129','図3の矢印を一本選び、本文の動作を図2の定義と結び付けよう。どの語が信号を選ぶ決め手になった？'],
 ['問2 キ〜ソ ｜ 130〜131','図5で「返事 → 次の先頭 → 再び返事」を指そう。図4のどの規則で、値を変えたり引き継いだりした？'],
 ['問3 タ ｜ 130〜131','図4の注記から、送信側が判断する時点を探そう。条件を一つ変えると、どの主張が成り立たなくなる？'],
 ['問2・問3 ｜ 130〜131','配送票と図4の通知が指す位置を比べよう。配送の決まりをそのまま使えないのはどこ？ 図5で再開位置を説明しよう。']
];
export function flowState(mode){
  return {mode,step:0,preset:0,start:101,size:120,count:2,delay:6,wait:8,loss:2,notice:0,stride:0,boxes:5,rule:-1,guess:'',shown:false};
}
const flowPath=(left,right,label,back=false)=>'<div class="tcp-path"><b>'+esc(left)+'</b><div>'+esc(label)+'<span aria-hidden="true">'+(back?'◀━━━━':'━━━━▶')+'</span></div><b>'+esc(right)+'</b></div>';
const flowRange=(key,title,value,min,max)=>'<label>'+title+'<input type="number" inputmode="numeric" data-flow-field="'+key+'" value="'+value+'" min="'+min+'" max="'+max+'" required></label>';
const flowSelect=(key,title,opts,index)=>'<label>'+title+'<select data-flow-field="'+key+'">'+opts.map((text,i)=>'<option value="'+i+'"'+(i===index?' selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
function flowSignal(s){
  const [a,b]=s.preset?['B','A']:['A','B'],i=s.step;
  const actions=[a+'が先に接続を求める',b+'が相手に返事をし、自分からも接続を求める',a+'が相手の要求に返事だけをする'];
  const signals=['SYN','SYN ＋ ACK','ACK'];
  return {
    controls:flowSelect('preset','最初に求める側',['A','B'],s.preset),
    task:'矢印 '+(i+1)+' の役割を読み、必要な印の組を決めよう。',
    diagram:actions.map((act,k)=>flowPath(a,b,(k+1)+'　'+act+' ｜ '+(k<i?signals[k]:'？'),k===1)).join(''),
    rules:['開始を求めるときは SYN を付ける。','受け付けたことを知らせるときは ACK を付ける。','二つの役割があるときは、必要な印を両方付ける。','終了の希望だけなら FIN を付ける。'],
    rule:[0,2,1][i],label:'今回送る印',options:[...signals,'FIN'],answer:signals[i],
    hints:['略語を隠して、今の矢印の動作を読もう。','役割は一つかな、二つかな？'],
    focus:['まだ相手からの要求はありません。','返事と自分の要求が一本の矢印に重なります。','最後の目的は相手の要求への返事です。'][i],
    result:flowPath(a,b,signals[i],i===1)+'<p>'+actions[i]+'。'+['開始の印を使います。','両方の役割をそれぞれの印で表します。','新たな開始要求は出しません。'][i]+'</p>',
    next:i<2?'次の矢印へ':''
  };
}
function flowNumbers(s){
  const send=s.step%2===1,round=Math.floor(s.step/2),first=s.start+round*s.size;
  const next=first+s.size;
  const history=[];
  for(let j=0;j<=round;j++){
    const pos=s.start+j*s.size;
    history.push([j+1,pos,s.size,pos+s.size-1,pos+s.size]);
  }
  const trace=rows=>dbTable('確かめた範囲（B）',['回','先頭','量','末尾','応答'],rows);
  const prior=send?history:history.slice(0,-1);
  return {
    controls:flowRange('start','初期番号 1〜999',s.start,1,999)+flowRange('size','各回の量 1〜999 B',s.size,1,999)+flowRange('count','送信回数 2〜5',s.count,2,5),
    task:send?'A は返事を受け取りました。次に送る先頭の番号は？':'B は第'+(round+1)+'回のデータを受け取りました。返す番号は？',
    diagram:(prior.length?trace(prior):'')+flowPath('A','B','送信 ｜ 先頭 '+first+' ・ '+s.size+' B')+flowPath('A','B','返事 ｜ '+(send?next:'？'),true)+(send?flowPath('A','B','次の先頭 ？'):''),
    rules:['番号はデータ1 B ごとに1ずつ進む。B は受け取った直後の、次に欲しい番号を返す。','A は受け取った返事の番号をそのまま次の先頭にする。','返事が期限までに届かなければ、同じ範囲を再送する。'],
    rule:send?1:0,label:send?'次の先頭':'確認応答番号',answer:String(next),
    hints:['今、番号を決めるのはAとBのどちら？',send?'直前に受け取った番号は何を指す？':'先頭の1 Bを数えた後に、あと何Bある？'],
    focus:send?'矢印が変わっても、指している位置は同じです。':'末尾の番号と、次に必要な番号を区別しよう。',
    result:'<div class="tcp-bytes"><span>受信済み　'+first+' 〜 '+(next-1)+'<br>'+s.size+' B</span><b>次<br>'+next+'</b></div>'+
      (send?'<p>返事 '+next+' → 新しい先頭 '+next+'。ここで量を足すと、まだ送っていない部分を飛ばします。</p>':
      '<p>'+first+' ＋ '+s.size+' − 1 ＝ '+(next-1)+' が末尾。その次は '+next+'。制御用のヘッダーは数えません。</p>'+trace(history))+
      (Number(s.guess)===next-1?'<p>予想した値は既に受信済みの最後の位置です。</p>':''),
    next:s.step<2*s.count-2?(send?'次の受信へ':'次の送信へ'):''
  };
}
function flowTimeout(s){
  const lost=s.loss!==0,late=s.delay>s.wait,repeat=lost||late;
  const timeline=(label,t)=>'<div class="tcp-clock"><span style="width:'+100*t/12+'%"></span></div><p>'+label+' '+t+' 秒</p>';
  const rows=byteSteps(s.start,s.size,1,['none','data','ack'][s.loss],s.delay,s.wait).slice(3);
  return {
    controls:flowSelect('loss','最初の通信',['消失なし','データが消失','返事だけ消失'],s.loss)+
      flowRange('delay','消失なしの往復 1〜12 秒',s.delay,1,12)+flowRange('wait','待つ期限 1〜12 秒',s.wait,1,12),
    task:'最初の送信後、A は再送する？ その時点で B は最初のデータを受信済み？',
    diagram:flowPath('送信 A','受信 B',s.loss===1?'データ × 消失':'データは直ちに到着')+
      flowPath('A','B',lost?(s.loss===1?'返事なし':'返事 × 消失'):'送信から '+s.delay+' 秒で到着',true)+
      '<p>実験では送信時を0秒とし、A は '+s.wait+' 秒まで待ちます。最初の再送判断だけを扱い、再送分は届くものとします。</p>',
    rules:['B は受け取ったデータにだけ返事を出す。','A は期限までに返事が届かなければ同じ範囲を再送する。同時なら返事を優先する。','B は同じ番号を二度受けても一度分として扱う。'],
    rule:1,label:'A の行動と B の状態',options:['再送なし・受信済み','再送あり・未受信','再送あり・受信済み'],
    answer:!repeat?'再送なし・受信済み':s.loss===1?'再送あり・未受信':'再送あり・受信済み',
    hints:['期限の時点でAに見える事実は？','B側だけに注目して、何が消えたか確かめよう。'],
    focus:'A が確認できたことと、B に届いた事実は別です。',
    result:timeline('期限',s.wait)+(lost?'<p>最初の返事は届きません。</p>':timeline('最初の返事が到着',s.delay))+
      '<p>'+(s.loss===1?'データが消えたため、再送分で初めて届きます。':s.loss===2?'返事だけが消えました。同じデータを再送しても、Bは重複を除きます。':late?'返事が間に合わず、届いていたデータを再び送ります。':'期限までに確認できました。')+'</p>'+
      dbTable('出来事の順序',['方向','番号・範囲','動作'],rows)+'<p>期限を短くすると消失時の再送を早められます。返事に時間がかかる場合は、不要な再送も増えます。</p>',
    next:''
  };
}
function flowDelivery(s){
  const gap=1+s.stride,end=s.start+(s.boxes-1)*gap,next=end+gap;
  const label=s.notice?'受領済みの最後':'次に必要な箱';
  const ticket=s.notice?end:next;
  const ids=Array.from({length:s.boxes},(_,i)=>s.start+i*gap);
  return {
    controls:flowRange('start','最初の箱番号 1〜999',s.start,1,999)+flowRange('boxes','個数 2〜8',s.boxes,2,8)+
      flowSelect('notice','配送票の規則',['次に必要な箱','受領済みの最後'],s.notice)+flowSelect('stride','番号の間隔',['1ずつ','2ずつ'],s.stride),
    task:s.step?'倉庫は配送票の番号を見て、まだ届けていない最初の箱から再開します。何番から？':'配達先は全箱を受け取りました。配送票には何番と書く？',
    diagram:flowPath('倉庫','配達先',s.start+' 番から '+s.boxes+' 箱')+flowPath('倉庫','配達先','配送票 ｜ '+(s.step?ticket:'？'),true),
    rules:['箱番号は1個ごとに '+gap+' ずつ増える。','今回の配送票には「'+label+'」の番号を書く。','再開するときは、届いた最後の箱の一つ先から送る。'],
    rule:s.step?2:1,label:s.step?'再開番号':'票に書く番号',answer:String(s.step?next:ticket),
    hints:['今の規則で、票に書くのは届いた側の番号？','一つ先の箱までに番号はいくつ進む？'],
    focus:'通知する番号が変わっても、届けた箱の範囲は変わりません。',
    result:'<div class="tcp-bytes"><span>受領済み ｜ '+ids.join(' ・ ')+'</span><b>次 '+(s.step?next:'？')+'</b></div>'+
      (s.step?dbTable('同じ荷物で規則を比較',['票の意味','票の値','再開番号'],[['次に必要',next,next],['受領済みの最後',end,next]],i=>i===s.notice):'')+
      '<p>末尾は '+s.start+' ＋ ('+s.boxes+' − 1) × '+gap+' ＝ '+end+'。今回は「'+label+'」を通知します。'+(s.step?(s.notice?'再開は票の値に '+gap+' を足した位置。':'票の値からそのまま再開できます。'):'')+'</p>'+
      dbButton('flip','票の規則だけ変えて再挑戦'),
    next:s.step?'':'再開番号も予想する'
  };
}
export const flowQuestion=s=>[flowSignal,flowNumbers,flowTimeout,flowDelivery][s.mode-1](s);
export function flowBench(body,lab,onMode,initial){
  const at=lab.cases[0].values[0];
  const create=m=>{
    const state=flowState(m);
    if(m===2||m===3)[,state.start,state.size]=lab.cases[0].values;
    if(m===4)state.start=41;
    return state;
  };
  let s=create(initial===4?4:at);
  function clear(){s.guess='';s.rule=-1;s.shown=false;}
  function draw(move=false){
    const a=flowQuestion(s),ref=flowPages[s.mode-1];
    const menu=flowTitles.map((v,k)=>dbButton('mode'+(k+1),'0'+(k+1)+' '+v,s.mode===k+1)).join('');
    const rules=a.rules.map((r,i)=>'<label class="tcp-rule"><input type="radio" name="rule" value="'+i+'" required '+(s.rule===i?'checked':'')+'><span>'+esc(r)+'</span></label>').join('');
    const guess=a.options?a.options.map((v,i)=>'<label class="tcp-rule"><input type="radio" name="guess" required value="'+esc(v)+'" '+(s.guess===v?'checked':'')+'>'+esc(v)+'</label>').join(''):
      '<input aria-label="'+a.label+'" name="guess" type="number" inputmode="numeric" min="0" max="99999" required value="'+esc(s.guess)+'">';
    const done=s.shown;
    const correct=a.answer===s.guess;
    const result=done?studyPanel('着目 ｜ '+a.focus,'focus',
      '<div role="status"><p>予想「'+esc(s.guess)+'」 → <b>'+esc(a.answer)+'</b>　'+(correct?'予想と一致':'違いを確かめよう')+'</p>'+
      '<p>'+(s.rule===a.rule?'選んだ規則が決め手です。':'今回の判断に直接使う規則を確認しよう。')+esc(a.rules[a.rule])+'</p></div>'+
      a.result+'<div class="row">'+dbButton('retry','この問いに再挑戦')+(a.next?dbButton('next',a.next):'')+'</div>')+
      studyPanel('冊子へ戻ろう ｜ '+ref[0]+'ページ','check','<p>'+ref[1]+'</p><label>どの記述を根拠に、図のどこを判断した？<textarea rows="2" placeholder="自分の言葉で説明しよう（保存されません）"></textarea></label>'+
      (s.mode===3?dbButton('mode4','別の仕組みで試す'):'')+'<p>条件を一つ変えて試すか、STEP3から今の自分に必要な一題を選ぼう。</p>'):'';
    body.innerHTML='<div class="db-lab tcp-lab"><nav aria-label="学習モード">'+menu+'</nav>'+
      studyPanel('第2問B '+ref[0]+'ページ','focus','<p>まず、求めるものを自分の言葉で言おう。知らない記号は下の規則で確かめられます。</p><strong>'+a.task+'</strong>')+
      '<form>'+studyPanel('条件を変えて試そう','paper','<div class="row">'+
      (s.mode===2||s.mode===3?flowSelect('preset','実験条件',lab.cases.map(c=>c.label),s.preset):'')+
      a.controls+dbButton('reset','最初に戻る')+'</div><small>条件の変更で最初の問いに戻ります。'+(s.mode===4?'この配送センターだけの規則です。':'この課題で使う簡略化した規則です。')+'</small>')+
      studyPanel('図と規則を対応させよう','paper',dbPair(a.diagram,'<fieldset '+(done?'disabled':'')+'><legend>判断の決め手を一つ選ぼう</legend>'+rules+'</fieldset>'))+
      studyPanel('予想してみよう','ask','<fieldset '+(done?'disabled':'')+'><legend>'+a.label+'</legend>'+guess+'</fieldset>'+hintSteps(...a.hints)+
        (done?'':'<button type="submit">実行して確かめる</button>'))+'</form><div data-outcome tabindex="-1">'+result+'</div></div>';
    const form=body.querySelector('form');
    function update(){
      const fields=Array.from(form.querySelectorAll('[data-flow-field]'));
      if(fields.some(el=>!el.validity.valid))return false;
      for(const el of fields)s[el.dataset.flowField]=Number(el.value);
      return true;
    }
    form.onchange=e=>{
      const key=e.target.dataset.flowField;
      if(!key||!update())return;
      if(key==='preset'){
        const [preset,start,size]=lab.cases[s.preset].values;
        Object.assign(s,{start,size,delay:6,loss:preset===3?2:0,wait:preset===4?4:8});
      }
      clear();s.step=0;draw();
    };
    form.onsubmit=e=>{
      e.preventDefault();
      if(s.shown||!update())return;
      const choice=form.querySelector('input[name=rule]:checked');
      const value=form.querySelector(a.options?'input[name=guess]:checked':'input[name=guess]');
      if(!choice||!value?.value)return;
      s.rule=Number(choice.value);s.guess=a.options?value.value:String(Number(value.value));
      s.shown=true;draw(true);
    };
    if(move){
      const region=body.querySelector(done?'[data-outcome]':'.tcp-lab');
      region?.focus({preventScroll:true});region?.scrollIntoView({block:'start'});
    }
  }
  body.onclick=e=>{
    const act=e.target.closest('button[data-db]')?.dataset.db;
    if(!act)return;
    if(act.startsWith('mode')){
      const m=Number(act.slice(4));
      if(Math.min(m,3)!==at&&onMode){onMode(m);return;}
      s=create(m);
    }else if(act==='reset')s=create(s.mode);
    else{
      if(act==='next')s.step++;
      if(act==='flip'){s.notice=1-s.notice;s.step=0;}
      clear();
    }
    draw(true);
  };
  draw();
}
