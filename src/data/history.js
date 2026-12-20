// 历史项目档案：按原表的工作室分组整理，保留型号、语言、日期与官方入口。
const NVT_RELEASES = 'https://github.com/Nanflas202202/OpenNVT/releases';

export const HISTORY_GROUPS = [
  {
    id: 'cs2b-senior', studio: 'CS2B Studio', title: '初三二班工作室', tone: 'amber', index: '01',
    projects: [
      { name: 'Nanflas Virus Trainer', language: 'Python', state: 'active', versions: [{ name: '当前主线', date: '持续更新' }], links: [{ label: '查看项目', to: 'pages/products/nfls-virus-trainer.html' }] },
      { name: 'JIV Toolkit', language: 'Python', versions: [{ name: '项目档案', date: '查看官网' }], links: [{ label: '点此查看', to: 'https://info.elysianrealm.xyz/', external: true }] },
    ],
  },
  {
    id: 'ce2b', studio: 'CE2B Studio', title: '初二二班工作室', tone: 'mint', index: '02',
    projects: [
      { name: 'Virus Trainer (Alpha 6)', language: 'Python, C++', versions: [{ name: 'V0.6.20240813 PyVer', date: '2024/8/13' }, { name: 'V0.6 CppVer', date: 'N/A' }], links: [{ label: '点此下载', to: NVT_RELEASES, external: true }] },
      { name: 'NFLS Toolkit', badge: '未发布', language: 'C++, BatchFile, Python', dates: [{ label: '立项时间', value: '2024/2' }, { label: '项目终止时间', value: '2024/9' }], links: [] },
      { name: 'VirusTrainer Alpha 7 Hybrid', badge: '未发布', language: 'C++, Python', dates: [{ label: '立项时间', value: '2024-9' }, { label: '项目终止时间', value: '2024-12' }], links: [] },
    ],
  },
  {
    id: 'kwy-sy', studio: 'KWY Tech / SY Tech', title: 'KWY Tech / SY Tech', tone: 'cyan', index: '03',
    projects: [
      { name: 'KWY Virus Trainer', badge: 'Reset Versions', language: 'C++', versions: [{ name: 'V3.1R (KWY Tech)', date: '2022/12' }, { name: 'V3.2', date: '2023/6/1st' }], links: [{ label: '点此跳转', to: 'pages/legacy/kwy-virus-trainer.html' }] },
      { name: 'KWY Virustrainer', badge: '孔维杀毒', language: 'C++', versions: [{ name: 'V0.4', date: '2023/1/21' }, { name: 'V0.4 Lite', date: '2023/1/24' }], links: [{ label: '点此跳转', to: 'https://kwytech.github.io/PM/KVT.html', external: true }] },
      { name: 'SY Virus Trainer', badge: '原 KWY VirusTrainer V4 Python 版', language: 'Python', versions: [{ name: 'KVT Alpha 4/5', date: '2023/2/10th' }, { name: 'SYVT', date: '2023/3/10 (V6)' }], links: [{ label: '点此下载', to: NVT_RELEASES, external: true }] },
      { name: 'KWY OS', badge: '未发布', language: 'N/A · 无编程语言', languageNote: '此为系统镜像修改项目', dates: [{ label: '立项时间', value: '2023/1/23' }, { label: '项目终止时间', value: '2024/1' }], links: [{ label: '点此查看', to: 'https://kwytech.github.io/PM/Kindows.html', external: true }] },
    ],
  },
  {
    id: 'cs2b-junior', studio: 'CS2B Studio', title: '初一二班工作室', tone: 'rose', index: '04',
    projects: [
      { name: 'NFLS Virus Trainer Rebuild', badge: 'CS2B Version', language: 'C++', versions: [{ name: 'Alpha 3.1 Rebuild', date: '2022/11/17' }, { name: 'ClassicVT / NewNVT', date: '2022/12/26' }], links: [{ label: '点此查看详情', to: 'pages/legacy/nfls-virus-trainer-classic.html' }, { label: '点此下载', to: NVT_RELEASES, external: true }] },
      { name: 'NFLS Virus Trainer Batch Versions', badge: 'Batchfile', language: 'Batchfile', versions: [{ name: 'Batch Code', date: '2022/10/9th' }, { name: 'Compiled Version', date: '2022/10/26' }], links: [{ label: '点此查看详情', to: 'pages/legacy/nfls-virus-trainer-classic.html' }, { label: '点此下载', to: NVT_RELEASES, external: true }] },
    ],
  },
];
