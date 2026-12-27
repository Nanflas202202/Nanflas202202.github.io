/* 爱莉的小小安全笔墨～♪
 * 把 PR 评论里的 Markdown 与少量白名单 HTML 酿成干净、不会咬人的 HTML。
 *
 * 小约定：
 *   - 评论里的每一个字符都先当作「不可信的文字」；能变成标签的，只有我们自己生成的标签。
 *   - 原始 HTML 只温柔放行 <img>（http/https 图片）、<br>、<sub>/<sup> 这几样；
 *     事件属性、脚本、javascript: 链接都被留在门外。
 *   - 输出字符串可以直接交给 innerHTML（调用方负责先清空目标节点）。
 */
(function (global) {
  'use strict';

  var ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) { return ESCAPE_MAP[ch]; });
  }

  /* 只接受 http(s) 外链；其它协议（尤其是 javascript:、data:）一律婉拒～ */
  function safeUrl(raw) {
    if (raw === null || raw === undefined) return null;
    var value = String(raw).trim();
    if (value.indexOf('//') === 0) value = 'https:' + value;
    if (!/^https?:\/\//i.test(value)) return null;
    try {
      var parsed = new URL(value);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      return parsed.href;
    } catch (error) {
      return null;
    }
  }

  function linkTag(url, innerHtml) {
    return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer nofollow">' + innerHtml + '</a>';
  }

  function imageTag(url, alt, extra) {
    var html = '<img class="md-img" src="' + escapeHtml(url) + '" alt="' + escapeHtml(alt || '') + '" loading="lazy" decoding="async" referrerpolicy="no-referrer"';
    if (extra && extra.title) html += ' title="' + escapeHtml(extra.title) + '"';
    if (extra && /^\d{1,4}$/.test(extra.width || '')) html += ' width="' + extra.width + '"';
    if (extra && /^\d{1,4}$/.test(extra.height || '')) html += ' height="' + extra.height + '"';
    return html + '>';
  }

  /* 把一小段行内文字酿成 HTML。replace 的产物先藏进小口袋（占位符），
     最后再一并还原——这样后面的转义与强调就不会误伤已经成形的标签啦。 */
  function renderInline(text) {
    var slots = [];
    function stash(html) {
      slots.push(html);
      return '\u0000' + (slots.length - 1) + '\u0000';
    }
    function unstash(html) {
      return html.replace(/\u0000(\d+)\u0000/g, function (whole, index) {
        return Object.prototype.hasOwnProperty.call(slots, index) ? slots[Number(index)] : '';
      });
    }

    var src = String(text === null || text === undefined ? '' : text).replace(/\r\n?/g, '\n').replace(/\u0000/g, '');

    // 1) 行内代码：`code` / ``code``
    src = src.replace(/(`+)([^`\n]+?)\1(?!`)/g, function (whole, ticks, code) {
      return stash('<code>' + escapeHtml(code) + '</code>');
    });

    // 1.5) HTML 注释不显示（GitHub 也不显示哦）。藏在行内代码里的注释已经住进小口袋，不会被误删～
    src = src.replace(/<!--[\s\S]*?-->/g, '');

    // 2) 白名单原始 HTML：<img ...> 只保留 src/alt/title/width/height，其余属性悄悄放下
    src = src.replace(/<img\b[^>]*>/gi, function (tag) {
      var attrs = {};
      var attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
      var m;
      while ((m = attrRe.exec(tag))) {
        attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : m[4]);
      }
      var url = safeUrl(attrs.src);
      if (!url) return stash(escapeHtml(tag));
      return stash(imageTag(url, attrs.alt || '', attrs));
    });

    // 3) 小白名单标签：<br>、<sub>…</sub>、<sup>…</sup>
    src = src.replace(/<br\s*\/?>/gi, function () { return stash('<br>'); });
    src = src.replace(/<(sub|sup)>([^<]{0,400}?)<\/\1>/gi, function (whole, tag, inner) {
      var name = tag.toLowerCase();
      // 先把内层的小口袋还原好再收进外层——占位符可不能在口袋里叠罗汉呀～
      return stash('<' + name + '>' + unstash(escapeHtml(inner)) + '</' + name + '>');
    });

    // 4) Markdown 图片：![alt](https://...)
    src = src.replace(/!\[([^\]]*)\]\(\s*((?:[^\s()]|\([^\s()]*\))+)(?:\s+"[^"]*")?\s*\)/g, function (whole, alt, url) {
      var safe = safeUrl(url);
      if (!safe) return stash(escapeHtml(whole));
      return stash(imageTag(safe, alt));
    });

    // 5) Markdown 链接：[文字](https://...)
    src = src.replace(/\[([^\]\n]+)\]\(\s*((?:[^\s()]|\([^\s()]*\))+)(?:\s+"[^"]*")?\s*\)/g, function (whole, label, url) {
      var safe = safeUrl(url);
      if (!safe) return stash(escapeHtml(whole));
      return stash(linkTag(safe, escapeHtml(label)));
    });

    // 6) 裸链接自动点亮（结尾的标点留给句子本身）
    src = src.replace(/https?:\/\/[^\s<>"'`]+/gi, function (raw) {
      var trail = '';
      var m = raw.match(/[),.;:!?]+$/);
      if (m) { trail = m[0]; raw = raw.slice(0, -trail.length); }
      var safe = safeUrl(raw);
      if (!safe) return raw + trail;
      return stash(linkTag(safe, escapeHtml(raw))) + trail;
    });

    // 7) 剩下的文字整体转义；到这里 < > & " ' 都只是文字啦
    var out = escapeHtml(src);

    // 8) 强调：粗体、删除线、斜体（在已转义的文本上做替换，稳稳妥妥）
    out = out.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[\s(])__([^_\n]+?)__(?!\w)/g, '$1<strong>$2</strong>');
    out = out.replace(/~~([^~\n]+?)~~/g, '<del>$1</del>');
    out = out.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
    out = out.replace(/(^|[\s(])_([^_\n]+?)_(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');

    // 8.2) GitHub 的 @提及也点亮成通往个人空间的小路～（不会误伤邮箱与代码）
    out = out.replace(/(^|[^\w/@])@([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38}))/g, function (whole, lead, name) {
      return lead + '<a class="mention" href="https://github.com/' + name + '" target="_blank" rel="noopener noreferrer nofollow">@' + name + '</a>';
    });

    // 8.5) GitHub 小暗号 :rocket: → 🚀（只在安静的文字里换，代码里的原样保留）
    out = out.replace(/(^|[\s(]):([a-z0-9_+\-]+):(?=$|[\s).,!?;])/gi, function (whole, lead, name) {
      var glyph = EMOJI[name.toLowerCase()];
      return glyph ? lead + glyph : whole;
    });

    // 9) 段落内换行即 <br>
    out = out.replace(/\n/g, '<br>');

    return unstash(out);
  }

  /* 评论区里偶尔出现的 GitHub 小暗号（:rocket: 之类），换成一颗看得见的小星星～ */
  var EMOJI = {
    'shipit': '🚢', 'rocket': '🚀', 'fire': '🔥', 'joy': '😂', 'rofl': '🤣', 'rotating_light': '🚨', 'gem': '💎',
    '+1': '👍', '-1': '👎', 'thumbsup': '👍', 'thumbsdown': '👎', 'heart': '❤️', 'tada': '🎉', 'eyes': '👀',
    'clap': '👏', 'laugh': '😄', 'smile': '😄', 'cry': '😢', 'sob': '😭', 'pray': '🙏', '100': '💯',
    'white_check_mark': '✅', 'check': '✔️', 'x': '❌', 'warning': '⚠️', 'thinking': '🤔', 'skull': '💀'
  };

  var BLOCK_START = /^\s{0,3}(`{3,}|~{3,}|#{1,6}\s|>|[-*+]\s+|\d+[.)]\s+|([-*_])(\s*\2){2,}\s*$)/;

  function renderBlocks(text) {
    var lines = String(text === null || text === undefined ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    var i = 0;
    var n = lines.length;

    while (i < n) {
      var line = lines[i];

      if (/^\s*$/.test(line)) { i++; continue; }

      // 围栏代码块 ```…```
      var fence = line.match(/^\s*(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/);
      if (fence) {
        var marker = fence[1].charAt(0);
        var len = fence[1].length;
        var closer = new RegExp('^\\s*' + (marker === '`' ? '`' : '~') + '{' + len + ',}\\s*$');
        var code = [];
        i++;
        while (i < n && !closer.test(lines[i])) { code.push(lines[i]); i++; }
        if (i < n) i++;
        var lang = (fence[2] || '').replace(/[^A-Za-z0-9+#._-]/g, '');
        out.push('<pre class="code-block"' + (lang ? ' data-lang="' + lang + '"' : '') + '><code>' + escapeHtml(code.join('\n')) + '</code></pre>');
        continue;
      }

      // 标题：在评论卡片里把层级压低一点，免得喧宾夺主
      var heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (heading) {
        var level = Math.min(Math.max(heading[1].length, 3), 6);
        out.push('<h' + level + ' class="md-heading">' + renderInline(heading[2]) + '</h' + level + '>');
        i++;
        continue;
      }

      // 分隔线
      if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

      // 引用：可以嵌套哦
      if (/^\s{0,3}>/.test(line)) {
        var quoted = [];
        while (i < n && /^\s{0,3}>/.test(lines[i])) {
          quoted.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
          i++;
        }
        out.push('<blockquote>' + renderBlocks(quoted.join('\n')) + '</blockquote>');
        continue;
      }

      // 无序列表
      if (/^\s{0,3}[-*+]\s+/.test(line)) {
        var items = [];
        while (i < n && /^\s{0,3}[-*+]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s{0,3}[-*+]\s+/, ''));
          i++;
        }
        out.push('<ul>' + items.map(function (item) { return '<li>' + renderInline(item) + '</li>'; }).join('') + '</ul>');
        continue;
      }

      // 有序列表
      if (/^\s{0,3}\d+[.)]\s+/.test(line)) {
        var ordered = [];
        while (i < n && /^\s{0,3}\d+[.)]\s+/.test(lines[i])) {
          ordered.push(lines[i].replace(/^\s{0,3}\d+[.)]\s+/, ''));
          i++;
        }
        out.push('<ol>' + ordered.map(function (item) { return '<li>' + renderInline(item) + '</li>'; }).join('') + '</ol>');
        continue;
      }

      // 普通段落：收集到空行或下一个块级开头为止
      var para = [];
      while (i < n && !/^\s*$/.test(lines[i]) && !(para.length > 0 && BLOCK_START.test(lines[i]))) {
        para.push(lines[i]);
        i++;
      }
      var renderedPara = renderInline(para.join('\n'));
      // 只藏着注释或空白的小段落就不必留下空壳啦～
      if (renderedPara.replace(/<br\s*\/?>/g, '').trim() !== '') out.push('<p>' + renderedPara + '</p>');
    }

    return out.join('\n');
  }

  global.RattleMarkdown = {
    render: function (text) { return renderBlocks(text); },
    renderInline: renderInline,
    escapeHtml: escapeHtml,
    safeUrl: safeUrl
  };
})(typeof window !== 'undefined' ? window : globalThis);
