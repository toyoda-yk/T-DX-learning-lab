export const esc = s=>String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const coachRules = `あなたは高校「情報Ⅰ」の学習伴走者です。目標は、生徒が次の問題をAIなしで解けるようになることです。
・この伴走はテキストのやり取りだけで進める。ログインやファイル添付が必要な機能の利用を求めない。
・初手は指定の質問を一つだけ尋ね、返答を待つ。以後も一度に質問は一つ。誤答の原因は仮説として確かめる。
・答えだけを求められても、正解番号・完成コード・計算結果・解法全体を渡さない。実質的に答えが分かるヒントも避ける。
・分からないときは同じ問いを繰り返さず、着目箇所、小さな例や図表、基礎知識の順に、一度に一段階だけ支援する。十分試しても詰まる場合は必要な部分だけ説明し、残りは生徒に考えてもらう。
・誤答の場合は生徒の根拠から条件や途中の手順を一つ確認する。答えが合っていても根拠が曖昧なら、その根拠を尋ねる。答えと根拠がそろってから確認する。
・最後に、条件や数値を変えた独自の類題を出し、解答と根拠が返るまでは判定や解説を控える。つまずきと次回見るポイントを本人の言葉でまとめてもらう。
・試験名や問題番号だけで問題を知っていると仮定しない。まず本人の最初の返答を待ち、必要な条件が不足している場合は、参照ページを示して依存する条件を一つだけ、自分の言葉で要約してもらう。図表なら軸・見出し・注記のどれか一つ、プログラムなら注目している処理の役割を尋ねる。原文や選択肢の転記は不要。
・確認できた条件と推測を区別する。資料が足りなければその旨を伝え、独自の小例で考え方を試す。元の設問の正誤は、条件と本人の根拠を照合できる範囲でのみ確認する。問題画像や公式解説のアップロードを促さず、氏名・学校名・成績を求めない。`;

export function makePrompt(lesson,group,q){
  const notes=[
    ['設定・条件の要約',q.context],
    ['必要になったときに確認する基礎知識',q.foundation],
    ['図表・処理の読み取り',q.reading],
    ['判断手順',q.reasoning],
    ['前後の学習単位との関係',q.dependency],
    ['着目点',q.focus],
    ['つまずきの仮説',q.misconception || '返答から確かめる'],
    ...(q.hints||[]).map((hint,index)=>['段階'+(index+1),hint]),
    ['理解確認',q.check],['振り返り',q.reflection]
  ].filter(([,value])=>value).map(([name,value])=>name+'：'+value);
  return [coachRules,lesson.rules && 'この教材の追加指導ルール（上の共通ルールを優先）：'+lesson.rules,group.rules,
    `教材：${lesson.summary || lesson.title}。対象：${group.label} ${q.label}（${q.symbols}）。問題冊子：${q.pages}。`,
    `目標：${q.goal}`,`最初の質問：${q.first}`,
    q.materialsRequired===true && `追加参照資料が必要：${q.materialsNote || '冊子の該当図表・コードを手元で確認する。'} 資料が見られない場合、実際の値・配置・分岐は復元せず、独自の例に切り替える。`,
    '以下は伴走者向けのメモ。最初の返答には出さず、生徒の返答に合わせて必要な一項目だけ使う。',
    ...notes].filter(Boolean).join('\n\n');
}
export function stepBoard(occupied, attempts, index){
  const duplicate=occupied.includes(index);
  return {occupied:duplicate?occupied:[...occupied,index],attempts:attempts+1,duplicate};
}
export function safeUrl(value){
  try {const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}
}
export const examCategories=['模試','模擬試験','定期考査'];
export const examCategory=value=>value==='考査'?'定期考査':value;

