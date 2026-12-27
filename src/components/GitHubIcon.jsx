import React from 'react';
import {
  AppsIcon,
  ArrowRightIcon,
  BookIcon,
  CheckIcon,
  ClockIcon,
  CommentDiscussionIcon,
  CommentIcon,
  HomeIcon,
  LinkExternalIcon,
  PencilIcon,
  PeopleIcon,
  SearchIcon,
  ShieldCheckIcon,
  SyncIcon,
  XIcon,
  ZapIcon,
} from '@primer/octicons-react';

// GitHub 官方 Octicons：与 GitHub 页面同源的开源图标组件，仅用于独立的 Rattle 页面。
const ICONS = {
  chat: CommentDiscussionIcon,
  mail: CommentIcon,
  home: HomeIcon,
  apps: AppsIcon,
  external: LinkExternalIcon,
  refresh: SyncIcon,
  people: PeopleIcon,
  check: CheckIcon,
  edit: PencilIcon,
  book: BookIcon,
  search: SearchIcon,
  sparkles: ZapIcon,
  shield: ShieldCheckIcon,
  clock: ClockIcon,
  arrow: ArrowRightIcon,
  close: XIcon,
};

export default function GitHubIcon({ name, size = 20, className = '', ...rest }) {
  const Icon = ICONS[name];
  if (!Icon) return null;
  return <Icon size={size} className={('github-icon ' + className).trim()} {...rest} />;
}
