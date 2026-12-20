// 博客手记清单：新增文章时，在这里放上摘要与元数据，再把 Markdown 放进 pages/blog/posts/。
export const POSTS = [
  {
    id: 'test',
    title: '测试文章',
    date: '2026-03-08',
    summary: '这是测试这个博客框架运行是否正常的文章',
    cover: 'pages/blog/assets/img/cover-test.webp',
    tags: ['随笔', '建站手记'],
    readingTime: '约 1 分钟',
  },
];

export const TAGLINES = [
  '记录生活中清澈的灵感与代码。',
  'Code less, create more.',
  '探索未知，保持好奇。',
  '在数字世界里构建诗意。',
];
// 原博客每次打开会从这五张原图中随机挑选一张；这里保留同样的随机体验，只是换成了轻量 WebP。
export const BLOG_BACKGROUNDS = [
  'pages/blog/assets/backgrounds/bg-aurora.webp',
  'pages/blog/assets/backgrounds/bg-mountain.webp',
  'pages/blog/assets/backgrounds/bg-twilight.webp',
  'pages/blog/assets/backgrounds/bg-dream.webp',
  'pages/blog/assets/backgrounds/bg-sky.webp',
];

export function pickBlogBackground(random = Math.random) {
  return BLOG_BACKGROUNDS[Math.floor(random() * BLOG_BACKGROUNDS.length)] || BLOG_BACKGROUNDS[0];
}
