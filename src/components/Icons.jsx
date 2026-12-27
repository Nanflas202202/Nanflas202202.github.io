import React from 'react';
import { Icon } from 'react-uwp/Icon';

// 所有界面图标都来自 react-uwp 内置的 Windows 10 MDL2 Assets 图标字体。
// 源图标集中没有语义合适的名字时返回 null，保留空位，不再自绘 SVG。
const ICON_NAMES = {
  home: 'Home',
  shield: 'DefenderApp',
  hourglass: 'Stopwatch',
  download: 'Download',
  clock: 'ClockLegacy',
  sparkles: 'FavoriteStar',
  bolt: 'LightningBolt',
  feather: 'Edit',
  spark: 'Lightbulb',
  palette: 'Color',
  calendar: 'Calendar',
  terminal: 'CommandPrompt',
  arrow: 'Forward',
  arrowLeft: 'Back',
  chevron: 'ChevronRight',
  external: 'OpenInNewWindow',
  check: 'CheckMark',
  bell: 'Ringer',
  puzzle: 'Puzzle',
  mail: 'Mail',
  menu: 'GlobalNavButton',
  close: 'Cancel',
  layers: 'List',
  book: 'Library',
  search: 'Search',
  grid: 'ViewAll',
  moon: 'QuietHours',
  people: 'People',
  add: 'Add',
  chat: 'Comment',
  apps: 'ViewAll',
  edit: 'Edit',
  refresh: 'Refresh',
};

export default function Glyph({ name, size = 20, strokeWidth, className = '', ...rest }) {
  const iconName = ICON_NAMES[name];
  if (!iconName) return null;
  return <Icon {...rest} className={'glyph ' + className} style={{ fontSize: size, width: size, height: size, lineHeight: size + 'px' }}>{iconName}</Icon>;
}