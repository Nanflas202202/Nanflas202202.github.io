import React from 'react';
import { ListView } from 'react-uwp/ListView';
import Glyph from '../components/Icons';
import { UButton, SiteHeader, Eyebrow, Tag } from '../components/Ui';
import { HISTORY_GROUPS } from '../data/history';
import { classNames, go, openExternal } from '../lib/site';

const TOTAL_PROJECTS = HISTORY_GROUPS.reduce((sum, group) => sum + group.projects.length, 0);
const ALL_PROJECTS = HISTORY_GROUPS.reduce((all, group) => all.concat(group.projects.map((project, index) => ({ ...project, key: group.id + ':' + index, group }))), []);

export default function HistoryPage() {
  const [activeGroup, setActiveGroup] = React.useState('all');
  const [selectedKey, setSelectedKey] = React.useState(ALL_PROJECTS[0].key);
  const groups = HISTORY_GROUPS.filter(group => activeGroup === 'all' || group.id === activeGroup);
  const visibleProjects = ALL_PROJECTS.filter(project => activeGroup === 'all' || project.group.id === activeGroup);
  const selected = visibleProjects.find(project => project.key === selectedKey) || null;
  React.useEffect(() => {
    if (!visibleProjects.some(project => project.key === selectedKey)) setSelectedKey(visibleProjects[0] ? visibleProjects[0].key : null);
  }, [activeGroup]);

  return (
    <div className='app-shell history-page archive-app'>
      <SiteHeader active='history' />
      <main className='workspace-app archive-workspace'>
        <header className='workspace-head'>
          <span className='workspace-head__icon'><Glyph name='book' size={25} /></span>
          <div className='workspace-head__copy'><small>STUDIO ARCHIVE · 2022 — 2024</small><h1>历史项目合集</h1><p>从初一二班到初三二班，再到 KWY Tech 与 SY Tech，每一段并肩写代码的日子都被收进了这册档案。</p></div>
          <div className='workspace-stats' aria-label='历史档案统计'><div><strong>{HISTORY_GROUPS.length}</strong><span>个阶段</span></div><i /><div><strong>{TOTAL_PROJECTS}</strong><span>个收录项目</span></div><i /><div><strong>2022 — 2024</strong><span>时间跨度</span></div></div>
        </header>

        <div className='history-filter workspace-filter' role='group' aria-label='按工作室阶段筛选'>
          <UButton tone={activeGroup === 'all' ? 'accent' : 'ghost'} onClick={() => setActiveGroup('all')} aria-pressed={activeGroup === 'all'}><Glyph name='layers' size={17} />全部阶段 <small>{TOTAL_PROJECTS}</small></UButton>
          {HISTORY_GROUPS.map(group => <UButton key={group.id} tone={activeGroup === group.id ? 'accent' : 'ghost'} onClick={() => setActiveGroup(group.id)} aria-pressed={activeGroup === group.id}><i className={'history-filter__dot history-filter__dot--' + group.tone} />{group.studio} <small>{group.projects.length}</small></UButton>)}
        </div>

        <div className='workspace-split archive-split'>
          <section className='master-pane archive-list-pane' aria-label='历史项目列表'>
            <div className='master-pane__head'><div><strong>项目档案</strong><span>按工作室阶段分组</span></div><small>{visibleProjects.length} / {TOTAL_PROJECTS}</small></div>
            <div className='master-pane__scroll archive-list-scroll'>
              {groups.map(group => (
                <section className={'archive-list-group archive-list-group--' + group.tone} key={group.id} aria-labelledby={'group-' + group.id}>
                  <header className='archive-list-group__head'><span>{group.index}</span><div><small>{group.studio}</small><h2 id={'group-' + group.id}>{group.title}</h2></div><em>{group.projects.length} 个项目</em></header>
                  <ListView
                    aria-label={group.title + ' 的项目'}
                    listSource={group.projects.map((project, index) => ({
                      itemNode: (
                        <div className={classNames('project-row', selected && selected.key === group.id + ':' + index && 'is-selected')}>
                          <span className='project-row__icon'><Glyph name={project.state === 'active' ? 'shield' : 'terminal'} size={21} /></span>
                          <div className='project-row__copy'><div><strong>{project.name}</strong>{project.state === 'active' && <i className='project-row__live' title='当前主线' />}</div><span><Glyph name='code' size={13} />{project.language}</span>{project.badge && <small>{project.badge}</small>}</div>
                        </div>
                      ),
                      onClick: () => setSelectedKey(group.id + ':' + index),
                    }))}
                    defaultFocusListIndex={group.projects.findIndex((project, index) => selected && selected.key === group.id + ':' + index)}
                    onChooseItem={index => { if (group.projects[index]) setSelectedKey(group.id + ':' + index); }}
                    style={{ width: '100%', display: 'block', padding: 0, margin: 0, border: 'none', background: 'transparent', color: 'inherit', fontSize: 'inherit' }}
                    listItemStyle={{ padding: 0, width: '100%' }}
                  />
                </section>
              ))}
            </div>
          </section>

          <section className='detail-pane archive-detail-pane' aria-label='选中项目详情'>
            {selected ? (
              <article className={'archive-detail archive-detail--' + selected.group.tone}>
                <header className='archive-detail__head'>
                  <span className='archive-detail__icon'><Glyph name={selected.state === 'active' ? 'shield' : 'terminal'} size={36} strokeWidth={1.45} /></span>
                  <div className='archive-detail__identity'><small>{selected.group.studio} · ARCHIVE {selected.group.index}</small><h2>{selected.name}</h2><div className='archive-detail__badges'>{selected.state === 'active' && <Tag tone='mint' dot>当前主线</Tag>}{selected.badge && <Tag tone={selected.badge === '未发布' ? 'neutral' : 'amber'}>{selected.badge}</Tag>}<Tag tone='neutral'>{selected.group.title}</Tag></div></div>
                  <span className='archive-detail__status'>{selected.links && selected.links.length > 0 ? <><i />官方入口可用</> : <><Glyph name='clock' size={15} />暂无公开下载</>}</span>
                </header>

                <div className='archive-detail__facts'>
                  <section className='archive-fact'><div className='archive-fact__label'><span><Glyph name='code' size={17} /></span><div><small>PROGRAMMING LANGUAGE</small><strong>编程语言</strong></div></div><div className='archive-fact__value'><strong>{selected.language}</strong>{selected.languageNote && <p>{selected.languageNote}</p>}</div></section>
                  {selected.versions && <section className='archive-fact'><div className='archive-fact__label'><span><Glyph name='layers' size={17} /></span><div><small>VERSIONS</small><strong>版本印记</strong></div></div><ul className='archive-detail__versions'>{selected.versions.map(version => <li key={version.name}><span>{version.name}</span><time>{version.date}</time></li>)}</ul></section>}
                  {selected.dates && <section className='archive-fact'><div className='archive-fact__label'><span><Glyph name='calendar' size={17} /></span><div><small>TIMELINE</small><strong>项目日期</strong></div></div><dl className='archive-detail__dates'>{selected.dates.map(date => <div key={date.label}><dt>{date.label}</dt><dd>{date.value}</dd></div>)}</dl></section>}
                  <section className='archive-fact'><div className='archive-fact__label'><span><Glyph name='book' size={17} /></span><div><small>STUDIO STAGE</small><strong>所属阶段</strong></div></div><div className='archive-fact__value'><strong>{selected.group.title}</strong><p>{selected.group.studio} · 第 {selected.group.index} 阶段 · 本阶段共收录 {selected.group.projects.length} 个项目</p></div></section>
                </div>

                <footer className='archive-detail__foot'>
                  <div className='archive-detail__note'><Glyph name='sparkles' size={16} /><span>历史页面保留当时的界面与文字，仅供查阅。部分入口由第三方或 GitHub 提供，若已失效还请轻轻放过它。</span></div>
                  {selected.links && selected.links.length > 0 && <div className='archive-detail__actions'>{selected.links.map(link => <UButton key={link.label} tone={link.external ? 'secondary' : 'accent'} onClick={() => link.external ? openExternal(link.to) : go(link.to)}>{link.label}{link.external && <Glyph name='external' size={14} />}</UButton>)}</div>}
                  <UButton tone='ghost' onClick={() => go('pages/products/nfls-virus-trainer.html')}>查看新版 NVT <Glyph name='arrow' size={16} /></UButton>
                </footer>
              </article>
            ) : (
              <div className='workspace-empty'><span><Glyph name='book' size={32} /></span><strong>选择左侧的一个项目</strong><p>选中后，这里会显示编程语言、版本日期与可用的官方入口。</p></div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
