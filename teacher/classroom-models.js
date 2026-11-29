const classHostBits={A:24,B:16,C:8};

export function calculateClassCapacity(className,reserveNetwork,reserveBroadcast,additionalReserved=0){
  if(!Object.hasOwn(classHostBits,className))throw new RangeError('クラスを選んでください。');
  const hostBits=classHostBits[className];
  const total=2**hostBits;
  const endpoints=Number(reserveNetwork===true)+Number(reserveBroadcast===true);
  if(!Number.isInteger(additionalReserved)||additionalReserved<0||additionalReserved>total-endpoints){
    throw new RangeError('追加で予約する数は、両端の予約後に残るアドレス数の範囲で入力してください。');
  }
  const reserved=endpoints+additionalReserved;
  return {hostBits,total,reserved,assignable:total-reserved};
}

function ipv4Number(address){
  if(typeof address!=='string'||!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(address)){
    throw new RangeError('IPv4アドレスは 192.0.2.145 のように入力してください。');
  }
  const octets=address.split('.').map(Number);
  if(octets.some(octet=>octet>255))throw new RangeError('IPv4アドレスの各部分は0〜255です。');
  return octets.reduce((value,octet)=>value*256+octet,0);
}

function dottedAddress(number){
  return [24,16,8,0].map(shift=>(number>>>shift)&255).join('.');
}

export function calculateCidrAddress(address,prefix,candidate){
  if(!Number.isInteger(prefix)||prefix<0||prefix>30)throw new RangeError('プレフィックス長は0〜30です。');
  const reference=ipv4Number(address);
  const value=ipv4Number(candidate);
  const hostBits=32-prefix;
  const size=2**hostBits;
  const first=Math.floor(reference/size)*size;
  const last=first+size-1;
  const within=value>=first&&value<=last;
  const assignable=value>first&&value<last;
  const reason=!within?'範囲外':value===first?'ネットワークアドレス':value===last?'ブロードキャストアドレス':'割り当て可能';
  return {hostBits,mask:dottedAddress(2**32-size),network:dottedAddress(first),broadcast:dottedAddress(last),within,assignable,reason};
}

export function encodeRunLength(sequence){
  if(typeof sequence!=='string'||!/^[A-Z0-9]{1,80}$/.test(sequence)){
    throw new RangeError('記号列は半角の大文字 A〜Z と数字 0〜9 を1〜80文字入力してください。');
  }
  const runs=[];
  for(const symbol of sequence){
    const last=runs.at(-1);
    if(last?.symbol===symbol)last.count++;
    else runs.push({symbol,count:1});
  }
  return runs;
}

export function simulateCompression(sequence,originalUnit,runUnit,denominator='original'){
  if(![originalUnit,runUnit].every(unit=>Number.isInteger(unit)&&unit>=1&&unit<=32)){
    throw new RangeError('1記号と1区間の長さは1〜32の整数です。');
  }
  if(!['original','compressed'].includes(denominator))throw new RangeError('割合の分母を選んでください。');
  const runCount=encodeRunLength(sequence).length;
  const original=originalUnit*sequence.length;
  const compressed=runUnit*runCount;
  const ratio=denominator==='original'?compressed/original:original/compressed;
  return {runCount,original,compressed,ratio};
}

const formModels={
  'class-capacity':{
    title:'クラスごとのアドレス数',
    controls:`<label>クラス <select name="className"><option>A</option><option selected>B</option><option>C</option></select></label>
      <label><input type="checkbox" name="network" checked> ネットワークアドレスを予約</label>
      <label><input type="checkbox" name="broadcast" checked> ブロードキャストアドレスを予約</label>
      <label>追加の予約数（上の2種類を除く） <input type="number" name="extra" value="3" min="0" step="1" required></label>`,
    description:'1つのネットワークを対象に、ホスト部の組み合わせと予約数を比べます。',
    observe(values,result){
      const {hostBits,total,reserved,assignable}=calculateClassCapacity(values.get('className'),values.has('network'),values.has('broadcast'),Number(values.get('extra')));
      appendTable(result,['項目','値'],[
        ['ホスト部',hostBits+' ビット'],['総数','2^'+hostBits+' = '+total+' 通り'],
        ['予約',reserved+' 通り'],['割り当て可能',total+' − '+reserved+' = '+assignable+' 件']
      ]);
      return '割り当て可能なアドレスは '+assignable+' 件';
    }
  },
  'cidr-address':{
    title:'CIDRの範囲と候補アドレス',
    controls:`<label>基準アドレス <input name="address" value="192.0.2.145" maxlength="15" required></label>
      <label>プレフィックス長 <input type="number" name="prefix" value="28" min="0" max="30" required></label>
      <label>候補アドレス <input name="candidate" value="192.0.2.159" maxlength="15" required></label>`,
    description:'両端を予約する通常のサブネットを扱います。候補が範囲内か、割り当てられるかを順に確認します。',
    observe(values,result){
      const candidate=values.get('candidate').trim();
      const info=calculateCidrAddress(values.get('address').trim(),Number(values.get('prefix')),candidate);
      appendTable(result,['項目','値'],[
        ['ホスト部',info.hostBits+' ビット'],['サブネットマスク',info.mask],
        ['ネットワークアドレス',info.network],['ブロードキャストアドレス',info.broadcast],
        ['候補の所属',info.within?'範囲内':'範囲外'],['割り当ての判定',info.reason]
      ]);
      return '候補 '+candidate+' は'+info.reason;
    }
  },
  'run-length':{
    title:'連続区間の変換',
    controls:`<label>記号列（半角 A〜Z・0〜9） <input name="sequence" value="CCCDDCC" maxlength="80" required></label>`,
    description:'続く同じ記号を1区間として数え、記号と個数の組に変換します。',
    observe(values,result){
      const runs=encodeRunLength(values.get('sequence'));
      appendTable(result,['区間','記号','個数'],runs.map(({symbol,count},index)=>[index+1,symbol,count]));
      const symbols=runs.map(({symbol,count})=>'（'+symbol+', '+count+'）').join('');
      appendText(result,'p','変換後 '+symbols);
      appendText(result,'p','復元 '+runs.map(({symbol,count})=>symbol.repeat(count)).join(''));
      return runs.length+' 区間。変換後 '+symbols;
    }
  },
  'compression-simulation':{
    title:'符号化した長さを比べる',
    controls:`<label>記号列 A <input name="first" value="CCCCDDDD" maxlength="80" required></label>
      <label>記号列 B <input name="second" value="CDCDCDCD" maxlength="80" required></label>
      <label>元の1記号の長さ <input type="number" name="originalUnit" value="1" min="1" max="32" required></label>
      <label>変換後の1区間の長さ <input type="number" name="runUnit" value="2" min="1" max="32" required></label>
      <label>割合の分母 <select name="denominator"><option value="original">元の長さ</option><option value="compressed">変換後の長さ</option></select></label>
      <label>グラフの横軸 <select name="axis"><option value="ratio">割合（%）</option><option value="length">長さ（単位）</option></select></label>`,
    description:'記号列は半角の大文字 A〜Z と数字 0〜9 が使えます。1つの条件を変えて、区間数と長さの変化を見比べます。',
    observe(values,result){
      const denominator=values.get('denominator');
      const unit=Number(values.get('originalUnit'));
      const runUnit=Number(values.get('runUnit'));
      const cases=['first','second'].map(name=>simulateCompression(values.get(name),unit,runUnit,denominator));
      const ratioLabel=denominator==='original'?'変換後 ÷ 元':'元 ÷ 変換後';
      appendTable(result,['記号列','区間数','元の長さ','変換後の長さ',ratioLabel],
        cases.map(({runCount,original,compressed,ratio},index)=>[index===0?'A':'B',runCount,original,compressed,percentage(ratio)]));
      appendCompressionGraph(result,cases,values.get('axis'),ratioLabel);
      return '変換後の長さ A '+cases[0].compressed+'、B '+cases[1].compressed;
    }
  }
};

function appendText(parent,tag,text){
  const child=parent.ownerDocument.createElement(tag);
  child.textContent=text;
  parent.append(child);
  return child;
}

function appendTable(parent,headers,rows){
  const wrap=appendText(parent,'div','');
  wrap.className='lab-table';
  const table=appendText(wrap,'table','');
  const header=table.createTHead().insertRow();
  headers.forEach(value=>{appendText(header,'th',value).scope='col';});
  const body=table.createTBody();
  for(const row of rows){
    const line=body.insertRow();
    row.forEach((value,index)=>{
      if(index===0)appendText(line,'th',value).scope='row';
      else appendText(line,'td',value);
    });
  }
}

const percentage=ratio=>(ratio*100).toFixed(1)+'%';

function appendCompressionGraph(result,cases,axis,ratioLabel){
  const graph=appendText(result,'figure','');
  const isRatio=axis==='ratio';
  const values=cases.flatMap(({original,compressed,ratio},index)=>{
    const name=index===0?'A':'B';
    if(isRatio)return [[name,ratio*100,percentage(ratio)]];
    return [[name+' 元',original,original+' 単位'],[name+' 変換後',compressed,compressed+' 単位']];
  });
  const max=Math.max(isRatio?100:1,...values.map(row=>row[1]));
  const axisLabel=isRatio?ratioLabel+'（0〜'+Math.ceil(max)+'%）':'長さ（0〜'+max+' 単位）';
  appendText(graph,'figcaption','横軸 '+axisLabel);
  for(const [label,value,display] of values){
    const line=appendText(graph,'p',label+' ');
    const meter=appendText(line,'meter','');
    meter.max=Math.ceil(max);
    meter.value=value;
    meter.setAttribute('aria-label',label+' '+axisLabel);
    line.append(' '+display);
  }
}

export function classroomModelView(modelId){
  if(!Object.hasOwn(formModels,modelId))return '';
  const {title,description,controls}=formModels[modelId];
  return `<section data-classroom-model="${modelId}"><h4>${title}</h4><p>${description}</p>
    <form><div class="row">${controls}</div>
    <div class="row"><button type="submit">実行する</button><button type="reset" class="secondary">リセット</button></div></form>
    <p role="status" data-model-status></p><div data-model-result hidden></div></section>`;
}

export function mountClassroomModel(root,modelId,onResult){
  if(!Object.hasOwn(formModels,modelId))return;
  const selector=`[data-classroom-model="${modelId}"]`;
  const panel=root.matches(selector)?root:root.querySelector(selector);
  if(!panel)return;
  const form=panel.querySelector('form');
  const result=panel.querySelector('[data-model-result]');
  const status=panel.querySelector('[data-model-status]');
  const clear=()=>{
    if(!result.hidden)onResult?.(null);
    result.hidden=true;
    result.replaceChildren();
    status.textContent='';
  };
  form.oninput=clear;
  form.onreset=clear;
  form.onsubmit=event=>{
    event.preventDefault();
    clear();
    try{
      const summary=formModels[modelId].observe(new FormData(form),result);
      result.hidden=false;
      status.textContent='実行結果を表示しました。';
      onResult?.(summary);
    }catch(error){
      if(!(error instanceof RangeError))throw error;
      status.textContent=error.message;
    }
  };
}
