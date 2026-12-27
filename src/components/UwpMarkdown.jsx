import React from 'react';
import { getMd } from 'react-uwp/MarkdownRender';
import { CheckBox } from 'react-uwp/CheckBox';
import { HyperLink } from 'react-uwp/HyperLink';
import { Image } from 'react-uwp/Image';
import { Separator } from 'react-uwp/Separator';

// 继续由 react-uwp 自带的 markdown-it 工厂解析；能对应到库组件的语法交给库组件渲染。
const md = getMd();

function attrsOf(token) {
  const result = {};
  (token.attrs || []).forEach(pair => { if (Array.isArray(pair)) result[pair[0]] = pair[1]; });
  return result;
}
function buildTree(tokens) {
  const root = { children: [] }; const stack = [root];
  (tokens || []).forEach(token => {
    if (token.nesting === 1) { const node = { type: token.type, tag: token.tag, attrs: attrsOf(token), children: [] }; stack[stack.length - 1].children.push(node); stack.push(node); }
    else if (token.nesting === -1) { if (stack.length > 1) stack.pop(); }
    else stack[stack.length - 1].children.push({ ...token, attrs: attrsOf(token) });
  });
  return root.children;
}
function renderInlineTokens(tokens, keyPrefix) {
  const tree = buildTree(tokens);
  return tree.map((node, index) => renderInlineNode(node, keyPrefix + '-' + index));
}
function renderInlineNode(node, key) {
  if (node.type === 'text') return node.content;
  if (node.type === 'softbreak') return ' ';
  if (node.type === 'hardbreak') return <br key={key} />;
  if (node.type === 'code_inline') return <code key={key}>{node.content}</code>;
  if (node.type === 'image') return <Image key={key} className='uwp-md-image' src={node.attrs.src} alt={node.content || ''} title={node.attrs.title || undefined} />;
  if (node.type === 'html_inline') return <span key={key} dangerouslySetInnerHTML={{ __html: node.content }} />;
  const children = node.children ? node.children.map((child, index) => renderInlineNode(child, key + '-' + index)) : [];
  if (node.type === 'link_open') return <HyperLink key={key} className='uwp-md-link' href={node.attrs.href} target={node.attrs.target || (String(node.attrs.href || '').startsWith('http') ? '_blank' : undefined)} rel={String(node.attrs.href || '').startsWith('http') ? 'noopener noreferrer' : undefined}>{children}</HyperLink>;
  if (node.type === 'strong_open') return <strong key={key}>{children}</strong>;
  if (node.type === 'em_open') return <em key={key}>{children}</em>;
  if (node.type === 's_open') return <del key={key}>{children}</del>;
  return <React.Fragment key={key}>{children}</React.Fragment>;
}
function extractTask(itemNode) {
  const paragraph = itemNode.children.find(child => child.type === 'paragraph_open');
  if (!paragraph) return null;
  const inline = paragraph.children.find(child => child.type === 'inline');
  if (!inline || !/^\[[ xX]\]\s+/.test(inline.content)) return null;
  const checked = /^\[[xX]\]/.test(inline.content);
  let stripped = false;
  const children = (inline.children || []).map(token => { if (!stripped && token.type === 'text') { stripped = true; return { ...token, content: token.content.replace(/^\[[ xX]\]\s+/, '') }; } return token; });
  return { checked, inline: <React.Fragment>{renderInlineTokens(children, 'task')}</React.Fragment> };
}
function TaskItem({ initiallyChecked, children }) {
  const [checked, setChecked] = React.useState(initiallyChecked);
  React.useEffect(() => { setChecked(initiallyChecked); }, [initiallyChecked]);
  return <li className={'uwp-task-item' + (checked ? ' is-checked' : '')} data-task-checked={checked ? 'true' : 'false'}><span className='uwp-task-checkbox'><CheckBox defaultChecked={checked} size={20} onCheck={next => setChecked(!!next)} label={<span className='uwp-task-text'>{children}</span>} /></span></li>;
}
function renderBlock(node, key) {
  if (!node || typeof node !== 'object') return null;
  if (node.type === 'inline') return <React.Fragment key={key}>{renderInlineTokens(node.children || [], key)}</React.Fragment>;
  if (node.type === 'fence' || node.type === 'code_block') { const language = String(node.info || '').trim().split(/\s+/)[0]; return <pre key={key}><code className={language ? 'language-' + language : undefined}>{node.content}</code></pre>; }
  if (node.type === 'hr') return <Separator key={key} direction='row' className='uwp-md-separator' />;
  if (node.type === 'html_block') return <div key={key} className='uwp-md-html' dangerouslySetInnerHTML={{ __html: node.content }} />;
  if (node.type === 'list_item_open') {
    const task = extractTask(node);
    if (task) return <TaskItem key={key} initiallyChecked={task.checked}>{task.inline}</TaskItem>;
  }
  if (node.type === 'bullet_list_open') { const taskList = node.children.some(child => child.type === 'list_item_open' && extractTask(child)); return <ul key={key} className={taskList ? 'uwp-task-list' : undefined}>{node.children.map((child, index) => renderBlock(child, key + '-' + index))}</ul>; }
  if (node.type === 'ordered_list_open') return <ol key={key} start={node.attrs && node.attrs.start ? Number(node.attrs.start) : undefined}>{node.children.map((child, index) => renderBlock(child, key + '-' + index))}</ol>;
  if (node.children) {
    const tag = node.tag || ({ paragraph_open: 'p', blockquote_open: 'blockquote', list_item_open: 'li', table_open: 'table', thead_open: 'thead', tbody_open: 'tbody', tr_open: 'tr', th_open: 'th', td_open: 'td' }[node.type]);
    if (tag) return React.createElement(tag, { key, className: node.type === 'table_open' ? 'uwp-md-table' : undefined }, node.children.map((child, index) => renderBlock(child, key + '-' + index)));
  }
  return null;
}

export default function UwpMarkdown({ text = '', className = '' }) {
  const htmlTitle = React.useMemo(() => { const match = /^#\s+(.+)$/m.exec(String(text)); return match ? match[1].replace(/\s*\{#[^}]+\}\s*$/, '').trim() : ''; }, [text]);
  const nodes = React.useMemo(() => buildTree(md.parse(String(text), {})).map((node, index) => renderBlock(node, 'md-' + index)), [text]);
  return <div className={('article-markdown mail-prose uwp-markdown ' + className).trim()} data-uwp-markdown='true' data-markdown-title={htmlTitle || undefined}>{nodes}</div>;
}