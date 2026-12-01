import {esc} from './core.js?v=20261201220332152';

export const slideHtmlMaxBytes = 16 * 1024 * 1024;

const lessonSlides = (() => {
  const htmlTags = new Set(('html head body meta title style script header main footer section article aside nav div span p ' +
    'h1 h2 h3 h4 h5 h6 hgroup b strong i em s u small mark sub sup wbr br hr blockquote q cite pre code samp kbd var ' +
    'ol ul li dl dt dd figure figcaption table caption colgroup col thead tbody tfoot tr th td img a details summary ' +
    'time abbr address bdi bdo ruby rt rp ins del dialog button input label select optgroup option textarea output ' +
    'progress meter canvas template noscript form fieldset legend').split(' '));
  const voidTags = new Set('br wbr hr img meta col input'.split(' '));
  const svgTags = new Set(('svg g defs symbol path rect circle ellipse line polyline polygon text tspan desc title ' +
    'lineargradient radialgradient stop clippath mask marker pattern use').split(' '));
  const generalAttrs = new Set('id class role lang dir title style hidden tabindex translate inert accesskey'.split(' '));
  const htmlAttrs = {
    html: 'xmlns',
    meta: 'charset name content',
    style: 'type media',
    script: 'type nomodule',
    img: 'src alt width height decoding loading',
    a: 'name href',
    details: 'open name',
    dialog: 'open',
    button: 'type disabled name value autofocus',
    input: 'type disabled checked value min max step name size maxlength minlength placeholder required readonly autocomplete inputmode list pattern autofocus',
    label: 'for',
    select: 'name disabled size multiple required autofocus',
    optgroup: 'label disabled',
    option: 'value label selected disabled',
    textarea: 'name rows cols maxlength minlength placeholder required readonly disabled spellcheck autofocus',
    output: 'for name',
    progress: 'value max',
    meter: 'value min max low high optimum',
    canvas: 'width height',
    fieldset: 'disabled name',
    time: 'datetime',
    ol: 'start reversed type',
    li: 'value',
    col: 'span',
    colgroup: 'span',
    td: 'colspan rowspan headers',
    th: 'colspan rowspan headers scope abbr'
  };
  const svgAttrs = new Set(('xmlns xmlns:xlink width height viewbox preserveaspectratio x y x1 y1 x2 y2 cx cy r rx ry d points transform ' +
    'fill fill-opacity fill-rule stroke stroke-opacity stroke-width stroke-linecap stroke-linejoin stroke-miterlimit ' +
    'stroke-dasharray stroke-dashoffset opacity vector-effect font-size font-family font-weight font-style ' +
    'text-anchor dominant-baseline alignment-baseline letter-spacing dx dy rotate textlength lengthadjust ' +
    'gradientunits gradienttransform spreadmethod fx fy fr offset stop-color stop-opacity clippathunits clip-path clip-rule ' +
    'mask maskunits maskcontentunits marker-start marker-mid marker-end markerwidth markerheight markerunits ' +
    'refx refy orient patternunits patterncontentunits patterntransform').split(' '));
  const paintAttrs = new Set('fill stroke clip-path mask marker-start marker-mid marker-end'.split(' '));
  const localUrl = /^#[^\s]*$/u;
  const imageUrl = /^data:image\/(png|jpeg|gif|webp|avif|bmp);base64,([a-z0-9+/]+={0,2})$/i;
  const fontUrl = /^data:font\/(?:woff2?|ttf|otf);base64,[a-z0-9+/]+={0,2}$/i;
  const scriptTypes = new Set(['','text/javascript','application/javascript','module','application/json','application/ld+json','text/plain']);
  // lesson-id・target は T-DX Lesson Slides が書き出す教材管理用の情報。表示や通信には使われない。
  const metadataNames = new Set(['viewport', 'description', 'author', 'generator', 'color-scheme', 'theme-color', 'lesson-id', 'target']);
  const allowedCssRules = new Set(['media', 'supports', 'layer', 'container', 'keyframes', '-webkit-keyframes', 'page', 'starting-style', 'charset', 'scope', 'font-face']);
  const cssIdentifier = /[-_a-z][-_a-z0-9]*/iy;
  const forbiddenCssFunctions = new Set(['image', 'image-set', '-webkit-image-set', 'src', 'paint', 'expression']);
  const whitespace = /[\t\n\f\r ]/;
  const tagName = /[a-z][a-z0-9-]*/iy;
  const attributeName = /[a-z_:][a-z0-9_.:-]*/iy;
  const unquoted = /[^\t\n\f\r <>"'=`]+/y;
  const doctype = /<!doctype[\t\n\f\r ]+html[\t\n\f\r ]*>/iy;
  const entities = {amp: '&', quot: '"', apos: "'", lt: '<', gt: '>'};
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; " +
    "object-src 'none'; worker-src 'none'; connect-src 'none'; media-src 'none'; form-action 'none'; base-uri 'none'";
  const framePermissions = "fullscreen *; camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'";
  const frameFlags = ' sandbox="allow-scripts" referrerpolicy="no-referrer" allow="' + framePermissions + '"';
  const framePolicies = frames=>'<meta http-equiv="Content-Security-Policy" content="' + csp + '; frame-src ' + frames
    + '"><meta name="referrer" content="no-referrer"><meta http-equiv="x-dns-prefetch-control" content="off">';

  function reject(message) {
    throw new Error(message);
  }

  function read(pattern, source, offset) {
    pattern.lastIndex = offset;
    return pattern.exec(source)?.[0];
  }

  function skipWhitespace(source, offset) {
    while (offset < source.length && whitespace.test(source[offset])) offset++;
    return offset;
  }

  function uint32(bytes, offset, littleEndian) {
    let value = 0;
    for (let i = 0; i < 4; i++) value = value * 256 + bytes.charCodeAt(offset + (littleEndian ? 3 - i : i));
    return value;
  }

  function isEmbeddedRaster(value) {
    const match = imageUrl.exec(value);
    if (!match) return false;
    let bytes;
    try {
      bytes = atob(match[2]);
    } catch {
      return false;
    }
    switch (match[1].toLowerCase()) {
      case 'png':
        return bytes.length >= 45 && bytes.startsWith('\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR')
          && bytes.endsWith('\x00\x00\x00\x00IEND\xaeB\x60\x82');
      case 'jpeg':
        return bytes.length >= 16 && bytes.startsWith('\xff\xd8\xff') && bytes.endsWith('\xff\xd9');
      case 'gif':
        return bytes.length >= 14 && /^GIF8[79]a/.test(bytes) && bytes.endsWith(';');
      case 'webp':
        return bytes.length >= 20 && bytes.startsWith('RIFF') && uint32(bytes, 4, true) === bytes.length - 8
          && /^WEBPVP8[ LX]/.test(bytes.slice(8, 16));
      case 'bmp':
        return bytes.length >= 26 && bytes.startsWith('BM') && uint32(bytes, 2, true) === bytes.length;
      case 'avif': {
        if (bytes.length < 24 || bytes.slice(4, 8) !== 'ftyp') return false;
        const headerLength = uint32(bytes, 0, false);
        if (headerLength < 16 || headerLength % 4 || headerLength > bytes.length - 8) return false;
        const brands = bytes.slice(8, 12) + bytes.slice(16, headerLength);
        for (let i = 0; i < brands.length; i += 4) {
          if (['avif', 'avis'].includes(brands.slice(i, i + 4))) return true;
        }
        return false;
      }
      default:
        return false;
    }
  }

  function decodeInlineStyle(value) {
    const reference = /&(#x[0-9a-f]+|#[0-9]+|amp|quot|apos|lt|gt);/iy;
    return value.replace(/&/g, (amp, offset, original) => {
      if (!read(reference, original, offset)) reject('style 属性内の文字参照には対応していません。');
      return amp;
    }).replace(/&(#x[0-9a-f]+|#[0-9]+|amp|quot|apos|lt|gt);/gi, (match, name) => {
      if (name[0] !== '#') {
        if (!Object.hasOwn(entities, name)) reject('style 属性内の文字参照には対応していません。');
        return entities[name];
      }
      const code = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
      if (code < 32 || code > 0x10ffff || (code >= 0x7f && code <= 0x9f)) reject('style 属性内の文字参照が不正です。');
      return String.fromCodePoint(code);
    });
  }

  function quotedEnd(source, start) {
    let end = start + 1;
    while (end < source.length && source[end] !== source[start]) {
      if (source[end] === '\\') end++;
      else if (/[\r\n\f]/.test(source[end])) reject('CSS の文字列が途中で改行されています。');
      end++;
    }
    if (end >= source.length) reject('CSS の文字列が閉じられていません。');
    return end;
  }

  function inspectCss(source) {
    let offset = 0;
    while (offset < source.length) {
      const char = source[offset];
      if (source.startsWith('/*', offset)) {
        const end = source.indexOf('*/', offset + 2);
        if (end < 0) reject('CSS コメントが閉じられていません。');
        offset = end + 2;
      } else if (char === '"' || char === "'") {
        offset = quotedEnd(source, offset) + 1;
      } else if (char === '\\') {
        reject('CSS では文字列以外のエスケープ表記に対応していません。');
      } else if (char === '@') {
        const rule = read(cssIdentifier, source, offset + 1);
        if (!rule || !allowedCssRules.has(rule.toLowerCase())) reject('外部 CSS の読み込みなど、未対応の CSS 規則があります。');
        offset += rule.length + 1;
      } else {
        const word = read(cssIdentifier, source, offset);
        if (!word) {
          offset++;
          continue;
        }
        offset += word.length;
        if (source[offset] !== '(') continue;
        const name = word.toLowerCase();
        if (forbiddenCssFunctions.has(name)) reject('外部画像などを指定できる CSS 関数には対応していません。');
        if (name !== 'url') continue;
        const start = skipWhitespace(source, offset + 1);
        const quote = source[start];
        const quoted = quote === '"' || quote === "'";
        const end = quoted ? quotedEnd(source, start) : source.indexOf(')', start);
        const close = quoted ? skipWhitespace(source, end + 1) : end;
        const url = end < 0 ? '' : source.slice(quoted ? start + 1 : start, end).trim();
        if (source[close] !== ')' || (!localUrl.test(url) && !isEmbeddedRaster(url) && !fontUrl.test(url))) {
          reject('CSS は HTML 内に埋め込んだ画像またはフォントを使用してください。');
        }
        offset = close + 1;
      }
    }
  }

  function inspectAttributes(tag, attrs, svg) {
    const specific = Object.hasOwn(htmlAttrs, tag) ? htmlAttrs[tag].split(' ') : [];
    for (const [key, value] of attrs) {
      if (key === 'style') {
        inspectCss(decodeInlineStyle(value));
        continue;
      }
      if (generalAttrs.has(key) || /^(?:(?:aria|data)-[a-z0-9_.:-]+|on[a-z]+)$/.test(key)) continue;
      if (svg) {
        if (tag === 'use' && (key === 'href' || key === 'xlink:href') && localUrl.test(value)) continue;
        if (svgAttrs.has(key)) {
          if (paintAttrs.has(key)) inspectCss(decodeInlineStyle(value));
          continue;
        }
      } else if (specific.includes(key)) {
        continue;
      }
      reject('HTML 内に未対応の属性があります。スクリプトや画像は同じHTMLに埋め込んでください。');
    }
    if (!svg && tag === 'img' && !isEmbeddedRaster(attrs.get('src') ?? '')) {
      reject('画像には形式に合った埋め込みの data:image（PNG・JPEG・GIF・WebP・AVIF・BMP）を使用してください。');
    }
    if (!svg && tag === 'a' && attrs.has('href') && !localUrl.test(attrs.get('href'))) {
      reject('HTML 内のリンクは # から始まるページ内の参照を使用してください。');
    }
    if (!svg && tag === 'script' && !scriptTypes.has((attrs.get('type') ?? '').trim().toLowerCase())) {
      reject('スクリプトはHTML内に記述したJavaScriptまたはJSONを使用してください。');
    }
    if (!svg && tag === 'meta') {
      const charset = attrs.get('charset');
      const name = attrs.get('name');
      if (charset !== undefined && /^utf-8$/i.test(charset) && name === undefined && !attrs.has('content')) return;
      if ((name && metadataNames.has(name.toLowerCase())) && charset === undefined && attrs.has('content')) return;
      reject('meta タグには UTF-8 の文字コード指定か、スライドの表示・説明・教材管理用の情報（lesson-id・target）を使用してください。');
    }
  }

  function openTag(source, offset) {
    const name = read(tagName, source, offset + 1);
    const attrs = new Map();
    let cursor = offset + name.length + 1;
    while (cursor < source.length) {
      const start = skipWhitespace(source, cursor);
      if (source[start] === '>') return {tag: name.toLowerCase(), attrs, end: start + 1, selfClosing: false};
      if (source.startsWith('/>', start)) return {tag: name.toLowerCase(), attrs, end: start + 2, selfClosing: true};
      const parsed = start > cursor && read(attributeName, source, start);
      if (!parsed) reject('開始タグの属性を読み取れません。');
      const key = parsed.toLowerCase();
      cursor = start + parsed.length;
      const equals = skipWhitespace(source, cursor);
      let value = '';
      if (source[equals] === '=') {
        cursor = skipWhitespace(source, equals + 1);
        const quote = source[cursor];
        if (quote === '"' || quote === "'") {
          const end = source.indexOf(quote, cursor + 1);
          if (end < 0) reject('属性値が閉じられていません。');
          value = source.slice(cursor + 1, end);
          cursor = end + 1;
        } else {
          const found = read(unquoted, source, cursor);
          if (!found) reject('属性値を読み取れません。');
          value = found;
          cursor += found.length;
        }
      }
      if (attrs.has(key)) reject('同じ開始タグ内に重複する属性があります。');
      attrs.set(key, value);
    }
    reject('開始タグが閉じられていません。');
  }

  function inspect(html) {
    if (typeof html !== 'string' || !html.trim()) reject('表示するスライド HTML を指定してください。');
    if (html.length > slideHtmlMaxBytes || new TextEncoder().encode(html).length > slideHtmlMaxBytes) {
      reject('スライド HTML は 16 MiB 以下にしてください。');
    }
    if (/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/.test(html)) reject('HTML 内に制御文字があります。');
    const stack = [];
    let offset = html.charCodeAt(0) === 0xfeff ? 1 : 0;
    let hasTag = false;
    let headAt = -1;
    let leading = true;
    let seenDoctype = false;
    while (offset < html.length) {
      const start = html.indexOf('<', offset);
      const text = html.slice(offset, start < 0 ? undefined : start);
      if (/[^\t\n\f\r ]/.test(text)) leading = false;
      if (start < 0) break;
      if (html.startsWith('<!--', start)) {
        const end = html.indexOf('-->', start + 4);
        const comment = html.slice(start + 4, end);
        if (end < 0 || /^(?:>|->)|<!--|--!>/.test(comment)) reject('HTML コメントが不正です。');
        offset = end + 3;
        continue;
      }
      if (html.startsWith('<!', start)) {
        const declaration = read(doctype, html, start);
        if (!declaration || !leading || hasTag || seenDoctype) reject('文書型は冒頭に <!doctype html> と指定してください。');
        seenDoctype = true;
        offset = start + declaration.length;
        continue;
      }
      if (html.startsWith('</', start)) {
        const closed = read(tagName, html, start + 2);
        const end = closed ? skipWhitespace(html, start + 2 + closed.length) : -1;
        if (html[end] !== '>' || stack.at(-1)?.tag !== closed.toLowerCase()) reject('HTML の開始タグと終了タグが対応していません。');
        stack.pop();
        offset = end + 1;
        leading = false;
        continue;
      }
      if (!read(tagName, html, start + 1)) {
        if (html[start + 1] === '?') reject('未対応の HTML 宣言があります。');
        offset = start + 1;
        leading = false;
        continue;
      }
      const {tag, attrs, end, selfClosing} = openTag(html, start);
      const svg = tag === 'svg' || stack.at(-1)?.svg === true;
      if (!(svg ? svgTags : htmlTags).has(tag)) {
        reject('HTML 内に未対応のタグがあります。外部ファイルや埋め込みページは使用できません。');
      }
      inspectAttributes(tag, attrs, svg);
      if (tag === 'head' && leading && stack.length <= 1) headAt = end;
      if (tag !== 'html') leading = false;
      hasTag = true;
      offset = end;
      if (!svg && voidTags.has(tag)) continue;
      if (selfClosing) {
        if (!svg) reject('HTML の開始タグと終了タグを明記してください。');
        continue;
      }
      stack.push({tag, svg});
      if (!svg && ['script','style','title','textarea','noscript'].includes(tag)) {
        const closing = new RegExp('</' + tag + '(?=[\\t\\n\\f\\r />])','ig');
        closing.lastIndex = end;
        const match = closing.exec(html);
        if (!match) reject('HTML の終了タグが見つかりません。');
        if (tag === 'style') inspectCss(html.slice(end, match.index));
        offset = match.index;
      }
    }
    if (!hasTag || stack.length) reject('HTML の開始タグと終了タグを確認してください。');
    return headAt;
  }

  function error(html) {
    try {
      inspect(html);
      return '';
    } catch (failure) {
      return failure.message;
    }
  }

  function encodeDeck(html){
    const bytes=new TextEncoder().encode(html);
    if(typeof bytes.toBase64==='function')return bytes.toBase64();
    const chunks=[];
    for(let i=0;i<bytes.length;i+=32768)chunks.push(String.fromCharCode(...bytes.subarray(i,i+32768)));
    return btoa(chunks.join(''));
  }

  function frame(slide) {
    const html = slide?.html;
    let headAt;
    try {
      headAt = inspect(html);
    } catch {
      return '';
    }
    const policy = framePolicies("'none'");
    const deck = headAt < 0 ? '<!doctype html>' + policy + html
      : html.slice(0, headAt) + policy + html.slice(headAt);
    const dataUrl = 'data:text/html;charset=utf-8;base64,' + encodeDeck(deck);
    const title = typeof slide.title === 'string' && slide.title.trim() ? slide.title : '解説スライド';
    // A data document has its own URL for fragment links. The wrapper limits frame navigation to data:.
    const wrapper = '<!doctype html><html lang="ja"><head><meta charset="utf-8">' + framePolicies('data:') +
      '<style>html,body{width:100%;height:100%;margin:0}iframe{display:block;width:100%;height:100%;border:0}</style>' +
      '</head><body><iframe title="' + esc(title) + '"' + frameFlags + ' src="' + dataUrl + '"></iframe></body></html>';
    return '<iframe class="lesson-slide-frame" title="' + esc(title) + '"' + frameFlags + ' srcdoc="' + esc(wrapper) + '"></iframe>';
  }

  return {error, frame};
})();

export const slideHtmlError = lessonSlides.error;
export const lessonSlideFrameHtml = lessonSlides.frame;
