/* Перевод сборника (английский, испанский; русский — исходный текст страниц). Подключается первым скриптом в <head>.
   Язык: window.DVOE_LANG (ставит приложение iPhone/Android) → localStorage 'dvoeplay:lang' (выбор игрока) → языки устройства;
   русский — для ru/uk/be/kk/ky/uz/tg/hy/az/ka и т. п., испанский — es, остальное — английский.
   Словари — i18n-en.js / i18n-es.js: { 'русская фраза': 'перевод' }. Фраза с {} — шаблон: {} совпадает с любым
   куском текста (число, имя), и этот кусок сам переводится, если он есть в словаре.
   Страница переводит себя сама: текст и атрибуты (placeholder, aria-label, title, alt) при разборе разметки и при каждом
   изменении (MutationObserver), плюс document.title. Код игр почти не меняется; для строк, собираемых в коде,
   есть window.T('фраза'). «5 букв» и «Виселица» подключают words-en.js и words-es.js сами (window.DVOE_WORDS_ALL):
   по сети язык слов — язык комнаты, а не телефона. */
(function(){
  var RU = /^(ru|uk|be|kk|ky|uz|tg|hy|az|ka|tt|ba|cv|os|mo|ro-md)\b/i;
  function pick(){
    var w = window.DVOE_LANG, s = null, i, l, list;
    if (w === 'ru' || w === 'en' || w === 'es') return w;
    try { s = localStorage.getItem('dvoeplay:lang'); } catch(e){}
    if (s === 'ru' || s === 'en' || s === 'es') return s;
    try { if (/[?&]lang=(ru|en|es)\b/.test(location.search)) return RegExp.$1; } catch(e){}
    list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'ru'];
    for (i = 0; i < list.length; i++){
      l = String(list[i] || '').toLowerCase();
      if (RU.test(l)) return 'ru';
      if (/^es\b/.test(l)) return 'es';
      if (/^en\b/.test(l)) return 'en';
    }
    return 'en';
  }
  var LANG = pick();
  window.LANG = LANG;
  document.documentElement.setAttribute('lang', LANG);
  window.T = function(s){ return s; };
  window.I18N = { lang: LANG, translate: window.T, set: function(l){ try { localStorage.setItem('dvoeplay:lang', l); } catch(e){} location.reload(); } };
  if (LANG === 'ru') return;

  /* словари этого языка — синхронно, до разбора страницы: без мигания русского текста */
  document.write('<script src="i18n-' + LANG + '.js"><\/script>');

  var dict = null, pats = null, cache = Object.create(null);
  var CYR = /[А-Яа-яЁё]/;
  function load(){
    if (dict) return true;
    var all = window.DVOE_I18N && window.DVOE_I18N[LANG];
    if (!all) return false;
    dict = Object.create(null); pats = [];
    for (var k in all){
      if (!Object.prototype.hasOwnProperty.call(all, k)) continue;
      if (k.indexOf('{}') >= 0){
        var re = '^' + k.split('{}').map(function(p){ return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('(.*?)') + '$';
        pats.push({ re: new RegExp(re), to: all[k], n: k.split('{}').length - 1, len: k.length });
      } else dict[k] = all[k];
    }
    pats.sort(function(a, b){ return b.len - a.len; });      // сначала длинные шаблоны: они точнее
    return true;
  }
  function core(s, depth){
    if (s in dict) return dict[s];
    var m, i, j, out, parts;
    for (i = 0; i < pats.length; i++){
      m = pats[i].re.exec(s);
      if (!m) continue;
      parts = pats[i].to.split('{}'); out = parts[0];
      for (j = 1; j < parts.length; j++){
        var g = m[j] != null ? m[j] : '';
        out += (depth < 3 && CYR.test(g) ? list(g, depth + 1) : g) + parts[j];
      }
      return out;
    }
    return null;
  }
  /* кусок из шаблона: «молния, клевер, ключ» — переводим по словам, если целиком в словаре нет */
  function list(g, depth){
    if (g.indexOf(', ') >= 0){
      var ok = true, out = g.split(', ').map(function(x){ var t = tr(x, depth); if (t === x && CYR.test(x)) ok = false; return t; });
      if (ok) return out.join(', ');
    }
    return tr(g, depth);
  }
  function tr(s, depth){
    if (!s || !CYR.test(s) || !load()) return s;
    var key = s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
    if (!key) return s;
    var hit = cache[key];
    if (hit === undefined){
      hit = core(key, depth || 0);
      if (hit == null && /\s[—–:·]\s|[.!?]\s/.test(key)){
        /* составная фраза «А — Б» / «А. Б»: переводим по частям */
        var bits = key.split(/(\s[—–:·]\s|[.!?]\s)/), ok = true;
        hit = bits.map(function(b, bi){
          if (!CYR.test(b)) return b;
          var d = (depth || 0) + 1, t = core(b.trim(), d), nx = bits[bi + 1] || '';
          if (t == null && /^[.!?]/.test(nx)){             // «Фраза.» есть в словаре вместе с точкой
            t = core(b.trim() + nx.charAt(0), d);
            if (t != null) t = t.replace(/[.!?]$/, '');
          }
          if (t == null) ok = false;
          return t == null ? b : t;
        }).join('');
        if (!ok) hit = null;
      }
      cache[key] = hit === undefined ? null : hit;
      if (hit == null && key.length > 1 && window.DVOE_I18N_MISS) window.DVOE_I18N_MISS(key);
    }
    if (hit == null) return s;
    var lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
    return lead + hit + tail;
  }
  window.T = function(s){ return tr(String(s == null ? '' : s)); };
  window.I18N.translate = window.T;

  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'data-label'];
  var busy = false;
  function node(n){
    if (n.nodeType === 3){
      var p = n.parentNode;
      if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA' || p.nodeName === 'NOSCRIPT') return;
      if (p.closest && p.closest('[data-notr]')) return;      // имена игроков и прочее, что не переводим
      var v = n.nodeValue;
      if (CYR.test(v)){ var t = tr(v); if (t !== v) n.nodeValue = t; }
      return;
    }
    if (n.nodeType !== 1 || n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE') return;
    if (n.hasAttribute && n.hasAttribute('data-notr')) return;
    for (var i = 0; i < ATTRS.length; i++){
      var a = n.getAttribute(ATTRS[i]);
      if (a && CYR.test(a)){ var ta = tr(a); if (ta !== a) n.setAttribute(ATTRS[i], ta); }
    }
    if (n.nodeName === 'META' && /description/.test(n.getAttribute('name') || n.getAttribute('property') || '')){
      var c = n.getAttribute('content'); if (c && CYR.test(c)) n.setAttribute('content', tr(c));
    }
    if (n.nodeName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && CYR.test(n.value)) n.value = tr(n.value);
    for (var k = n.firstChild; k; k = k.nextSibling) node(k);
  }
  var lastTitle = '';
  function title(){
    var t = document.title;
    if (t !== lastTitle && CYR.test(t)){ lastTitle = tr(t); document.title = lastTitle; }
  }
  var mo = new MutationObserver(function(list){
    if (busy || !load()) return;
    busy = true;
    try {
      for (var i = 0; i < list.length; i++){
        var r = list[i];
        if (r.type === 'childList'){ for (var j = 0; j < r.addedNodes.length; j++) node(r.addedNodes[j]); }
        else if (r.type === 'characterData') node(r.target);
        else if (r.type === 'attributes') node(r.target);
      }
      title();
    } finally { busy = false; }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['content', 'value']) });
  document.addEventListener('DOMContentLoaded', function(){ if (load()){ busy = true; try { node(document.documentElement); title(); } finally { busy = false; } } });

  /* alert/confirm/prompt из игр — тоже переводим */
  ['alert', 'confirm', 'prompt'].forEach(function(f){
    var o = window[f]; if (!o) return;
    window[f] = function(m){ var a = [].slice.call(arguments); a[0] = tr(String(m == null ? '' : m)); return o.apply(window, a); };
  });
})();
