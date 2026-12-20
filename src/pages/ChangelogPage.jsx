import React from 'react';
import { TextBox } from 'react-uwp/TextBox';
import { Toggle } from 'react-uwp/Toggle';
import { ListView } from 'react-uwp/ListView';
import Glyph from '../components/Icons';
import { UButton, SiteHeader, Tag } from '../components/Ui';
import { CHANGELOG, CHANGE_TYPES } from '../data/changelog';
import { RELEASES, classNames, openExternal } from '../lib/site';

const TYPE_TONE = { '新功能': 'new', '优化': 'improved', '修复': 'fixed' };
const TYPE_ICON = { '新功能': 'sparkles', '优化': 'bolt', '修复': 'check' };
const TYPE_COLOR = { '新功能': 'cyan', '优化': 'amber', '修复': 'mint' };

export default function ChangelogPage() {
  const [query, setQuery] = React.useState('');
  const [type, setType] = React.useState('all');
  const [downloadOnly, setDownloadOnly] = React.useState(false);
  const [resetKey, setResetKey] = React.useState(0);
  const [selectedId, setSelectedId] = React.useState(CHANGELOG[0].id);
  const keyword = query.trim().toLowerCase();
  const stats = React.useMemo(() => ({ total: CHANGELOG.length, changes: CHANGELOG.reduce((sum, item) => sum + item.changes.length, 0), newCount: CHANGELOG.reduce((sum, item) => sum + item.changes.filter(change => change.type === '新功能').length, 0) }), []);
  const visibleReleases = CHANGELOG.map((release, index) => {
    const searchable = [release.version, release.date].concat(release.changes.map(change => change.type + ' ' + change.text)).join(' ').toLowerCase();
    if (keyword && !searchable.includes(keyword)) return null;
    if (downloadOnly && !release.download) return null;
    const changes = type === 'all' ? release.changes : release.changes.filter(change => change.type === type);
    if (changes.length === 0) return null;
    return { ...release, index, changes };
  }).filter(Boolean);
  const shownChanges = visibleReleases.reduce((sum, item) => sum + item.changes.length, 0);
  const selected = visibleReleases.find(release => release.id === selectedId) || null;
  const resetFilters = () => { setQuery(''); setType('all'); setDownloadOnly(false); setResetKey(value => value + 1); };
  React.useEffect(() => {
    if (!visibleReleases.some(release => release.id === selectedId)) setSelectedId(visibleReleases[0] ? visibleReleases[0].id : null);
  }, [query, type, downloadOnly]);

  return (
    <div className='app-shell changelog-page release-app'>
      <SiteHeader active='changelog' />
      <main className='workspace-app release-workspace'>
        <header className='workspace-head'>
          <span className='workspace-head__icon'><Glyph name='clock' size={25} /></span>
          <div className='workspace-head__copy'><small>NANFLAS VIRUS TRAINER · RELEASE NOTES</small><h1>更新日志</h1><p>每一次进步，都值得被认真记录。从 2022 年迈出的第一步，到全新的主题与界面，这些文字是沿途留下的闪光足迹。</p></div>
          <div className='workspace-stats' aria-label='更新日志统计'><div><strong>{stats.total}</strong><span>个版本</span></div><i /><div><strong>{stats.changes}</strong><span>条记录</span></div><i /><div><strong>{stats.newCount}</strong><span>项新功能</span></div></div>
        </header>

        <section className='workspace-toolbar changelog-toolbar' aria-label='搜索和筛选版本'>
          <div className='changelog-search'><TextBox key={resetKey} placeholder='搜索版本号、日期或更新内容…' leftNode={<span className='search-leading'><Glyph name='search' size={18} /></span>} onChangeValue={setQuery} style={{ width: '100%', fontSize: 14 }} background='#ffffff' /></div>
          <div className='changelog-filters' role='group' aria-label='按更新类型筛选'>
            <UButton tone={type === 'all' ? 'accent' : 'ghost'} onClick={() => setType('all')} aria-pressed={type === 'all'}>全部</UButton>
            {CHANGE_TYPES.map(item => <UButton key={item} tone={type === item ? 'accent' : 'ghost'} onClick={() => setType(item)} aria-pressed={type === item}><i className={'type-pin type-pin--' + TYPE_TONE[item]} />{item}</UButton>)}
          </div>
          <div className='changelog-download-toggle'><Toggle key={'toggle-' + resetKey} defaultToggled={downloadOnly} onToggle={value => setDownloadOnly(Boolean(value))} label='仅看有下载入口的版本' size={20} /></div>
        </section>

        <div className='workspace-result changelog-result-line'><span>共找到 <strong>{visibleReleases.length}</strong> 个版本 · <strong>{shownChanges}</strong> 条记录</span>{(keyword || type !== 'all' || downloadOnly) && <button type='button' className='text-link' onClick={resetFilters}>清除筛选 <Glyph name='close' size={15} /></button>}</div>

        <div className='workspace-split release-split'>
          <section className='master-pane release-list-pane' aria-label='版本列表'>
            <div className='master-pane__head'><div><strong>版本</strong><span>按发布时间排列</span></div><small>{visibleReleases.length} / {CHANGELOG.length}</small></div>
            {visibleReleases.length > 0 ? (
              <div className='master-pane__scroll release-list-native'>
                {/* WinUI 2 ListView：鼠标选择、焦点索引与 Reveal 高光由库提供，选中项与右侧详情同步。 */}
                <ListView
                  listSource={visibleReleases.map(release => ({
                    itemNode: (
                      <div className={classNames('release-row', selected && selected.id === release.id && 'is-selected')}>
                        <span className={classNames('release-row__icon', release.index === 0 && 'is-latest')}><Glyph name={release.index === 0 ? 'sparkles' : 'clock'} size={19} /></span>
                        <div className='release-row__copy'><div><strong>{release.version}</strong>{release.index === 0 && <Tag tone='cyan' dot>最新</Tag>}</div><span>{release.date.replace(/^发布于\s*/, '')}</span><small>{release.changes.length} 条更新{release.download ? ' · 有下载入口' : ' · 无独立下载'}</small></div>
                      </div>
                    ),
                    onClick: () => setSelectedId(release.id),
                  }))}
                  defaultFocusListIndex={Math.max(0, visibleReleases.findIndex(release => selected && release.id === selected.id))}
                  onChooseItem={index => { if (visibleReleases[index]) setSelectedId(visibleReleases[index].id); }}
                  style={{ width: '100%', display: 'block', padding: 0, margin: 0, border: 'none', background: 'transparent', color: 'inherit', fontSize: 'inherit' }}
                  listItemStyle={{ padding: 0, width: '100%' }}
                />
              </div>
            ) : (
              <div className='workspace-empty'><span><Glyph name='search' size={30} /></span><strong>没有符合条件的更新记录</strong><p>换一个关键词，或放宽筛选条件，再看看这条时间线吧。</p><UButton onClick={resetFilters}>重置全部筛选</UButton></div>
            )}
          </section>

          <section className='detail-pane release-detail-pane' aria-label='选中版本详情'>
            {selected ? (
              <article className='release-detail'>
                <header className='release-detail__head'>
                  <div><small>RELEASE · {selected.index === 0 ? 'LATEST' : 'ARCHIVED'}</small><div className='release-detail__title'><h2>{selected.version}</h2>{selected.index === 0 && <Tag tone='cyan' dot>当前最新</Tag>}</div><span className='release-detail__date'><Glyph name='calendar' size={16} />{selected.date}</span></div>
                  {selected.download ? <UButton tone={selected.index === 0 ? 'accent' : 'secondary'} onClick={() => openExternal(selected.download)}>{selected.index === 0 ? '下载此版本' : '浏览 Releases'} <Glyph name='external' size={15} /></UButton> : <span className='release-detail__nodl'><Glyph name='clock' size={15} />此版本未提供独立下载入口</span>}
                </header>
                <div className='release-detail__summary'>
                  <span>本版本共 <strong>{selected.changes.length}</strong> 条{type === 'all' ? '更新' : '「' + type + '」记录'}</span>
                  <div>{CHANGE_TYPES.map(kind => { const count = selected.changes.filter(change => change.type === kind).length; return count > 0 ? <Tag key={kind} tone={TYPE_COLOR[kind]} dot>{kind} × {count}</Tag> : null; })}</div>
                </div>
                <ul className='release-changes release-detail__changes'>
                  {selected.changes.map((change, index) => (
                    <li key={change.type + index} className={'release-change release-change--' + TYPE_TONE[change.type]}>
                      <span className='release-change__icon'><Glyph name={TYPE_ICON[change.type]} size={17} /></span>
                      <span className='release-change__type'>{change.type}</span>
                      <p>{change.text}</p>
                    </li>
                  ))}
                </ul>
                <footer className='release-detail__foot'><Glyph name='sparkles' size={16} /><span>版本日期与内容依照原有日志保留。下载按钮会前往 <a href={RELEASES.nvt} target='_blank' rel='noopener noreferrer'>OpenNVT Releases</a>，实际可用版本以发布页为准。</span></footer>
              </article>
            ) : (
              <div className='workspace-empty'><span><Glyph name='clock' size={32} /></span><strong>选择左侧的一个版本</strong><p>选中后，这里会显示完整的更新内容与下载入口。</p></div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}