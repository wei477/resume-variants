import type { ResumeData } from '@/types/resume'
import { uid } from './utils'

export { SECTION_LABELS } from './labelsZh'

export function emptyResume(): ResumeData {
  return {
    basics: {
      name: '',
      title: '',
      phone: '',
      email: '',
      city: '',
      links: [],
      avatar: '',
    },
    summary: '',
    education: [],
    experience: [],
    projects: [],
    skills: [],
    awards: [],
    certificates: [],
    meta: { language: 'zh', tags: [] },
  }
}

/**
 * 示例数据：仅用于让用户快速看到模板效果。
 * 所有内容均为虚构示例，界面中标注「示例数据」，不代表任何真实个人。
 */
export function sampleResume(): ResumeData {
  return {
    basics: {
      name: '林一舟',
      title: '后端开发工程师',
      phone: '138-0000-0000',
      email: 'yizhou.lin@example.com',
      city: '杭州',
      links: [
        { id: uid('lnk'), label: 'GitHub', url: 'github.com/example' },
        { id: uid('lnk'), label: '博客', url: 'example.com/blog' },
      ],
      avatar: '',
    },
    summary:
      '四年服务端研发经验，主要做高并发交易链路与数据服务。习惯先用指标定位问题、再动手改造，也擅长把跨团队的口径争议推成可执行的规范。',
    education: [
      {
        id: uid('edu'),
        school: '示例大学',
        degree: '本科',
        major: '计算机科学与技术',
        start: '2018.09',
        end: '2022.06',
        highlights: ['主修课程：数据结构、操作系统、数据库系统、分布式系统', 'GPA 3.7/4.0，专业前 10%'],
      },
    ],
    experience: [
      {
        id: uid('exp'),
        company: '示例科技有限公司',
        role: '高级后端开发工程师',
        location: '杭州',
        start: '2023.10',
        end: '至今',
        bullets: [
          {
            id: uid('b'),
            text: '主导订单服务拆分：把单体中的下单、库存、支付回调拆成三个独立服务，接口 P99 从 480ms 降到 120ms，发布回滚次数由每月 4 次降到 0 次。',
            tags: ['后端', '架构', '性能'],
          },
          {
            id: uid('b'),
            text: '设计并落地对账任务调度：用分片 + 幂等表替代原有的人工核对，日均处理 260 万条流水，差错定位时间从半天缩短到 10 分钟。',
            tags: ['后端', '数据'],
          },
          {
            id: uid('b'),
            text: '搭建接口压测基线，接入 CI 后在合并前拦截了 7 次性能回退，平均响应时间稳定在 90ms 以内。',
            tags: ['性能', '工程效率'],
          },
        ],
      },
      {
        id: uid('exp'),
        company: '示例网络科技',
        role: '后端开发工程师',
        location: '杭州',
        start: '2022.07',
        end: '2023.09',
        bullets: [
          {
            id: uid('b'),
            text: '负责活动页配置接口，把硬编码的活动规则抽成配置表，运营自助上线活动的平均耗时从 2 天降到 2 小时。',
            tags: ['后端'],
          },
        ],
      },
    ],
    projects: [
      {
        id: uid('prj'),
        name: '实时指标看板',
        role: '技术负责人',
        stack: ['Go', 'Kafka', 'ClickHouse', 'React'],
        start: '2024.08',
        end: '2025.02',
        bullets: [
          {
            id: uid('b'),
            text: '用 Kafka 做埋点缓冲、ClickHouse 做聚合查询，支撑 12 个业务看板，页面首屏加载稳定在 1.2s 内。',
            tags: ['后端', '数据', '前端'],
          },
          {
            id: uid('b'),
            text: '定义指标口径文档与校验任务，把口径争议导致的返工从每周 3 次降到接近 0。',
            tags: ['数据', '协作'],
          },
        ],
        link: 'github.com/example/metrics-board',
      },
      {
        id: uid('prj'),
        name: '个人作品集站点',
        role: '独立开发',
        stack: ['React', 'TypeScript', 'Zustand'],
        start: '2025.05',
        end: '2025.07',
        bullets: [
          {
            id: uid('b'),
            text: '实现「内容与样式分离」的模板引擎，一份资料复用到多套版式，改版时不再重复录入。',
            tags: ['前端', '工程效率'],
          },
        ],
        link: '',
      },
    ],
    skills: [
      { id: uid('sk'), group: '语言', items: ['Go', 'TypeScript', 'Python', 'SQL'] },
      { id: uid('sk'), group: '后端', items: ['MySQL', 'Redis', 'Kafka', 'gRPC'] },
      { id: uid('sk'), group: '工程', items: ['Docker', 'Kubernetes', 'GitHub Actions'] },
    ],
    awards: [{ id: uid('aw'), title: '示例奖学金（一等）', issuer: '示例大学', date: '2020.10' }],
    certificates: [{ id: uid('cer'), name: 'CET-6', issuer: '教育部考试中心', date: '2020.06' }],
    meta: { language: 'zh', tags: [] },
  }
}

/**
 * 英文示例：用于演示 meta.language = 'en' 时的模块标题、日期格式与字体栈。
 * 同样是虚构数据。
 */
export function sampleResumeEn(): ResumeData {
  return {
    basics: {
      name: 'Yizhou Lin',
      title: 'Backend Engineer',
      phone: '+86 138 0000 0000',
      email: 'yizhou.lin@example.com',
      city: 'Hangzhou, China',
      links: [
        { id: uid('lnk'), label: 'GitHub', url: 'github.com/example' },
        { id: uid('lnk'), label: 'Blog', url: 'example.com/blog' },
      ],
      avatar: '',
    },
    summary:
      'Backend engineer with 4 years of experience in high-traffic transaction systems and data services. I start from metrics, then change the system; comfortable turning cross-team disagreements about definitions into executable specs.',
    education: [
      {
        id: uid('edu'),
        school: 'Example University',
        degree: 'B.Eng.',
        major: 'Computer Science',
        start: '2018.09',
        end: '2022.06',
        highlights: ['Coursework: Data Structures, Operating Systems, Database Systems, Distributed Systems', 'GPA 3.7/4.0, top 10% of major'],
      },
    ],
    experience: [
      {
        id: uid('exp'),
        company: 'Example Technology Co.',
        role: 'Senior Backend Engineer',
        location: 'Hangzhou',
        start: '2023.10',
        end: '至今',
        bullets: [
          {
            id: uid('b'),
            text: 'Led the order service split: separated checkout, inventory and payment callbacks into three services, cutting P99 latency from 480ms to 120ms and rollbacks from 4 per month to zero.',
            tags: ['Backend', 'Architecture', 'Performance'],
          },
          {
            id: uid('b'),
            text: 'Designed the reconciliation scheduler: replaced manual checks with sharded jobs and an idempotency table, processing 2.6M records per day and cutting error triage from half a day to 10 minutes.',
            tags: ['Backend', 'Data'],
          },
          {
            id: uid('b'),
            text: 'Built an API load-testing baseline in CI, blocking 7 performance regressions before merge and keeping average response time under 90ms.',
            tags: ['Performance', 'Tooling'],
          },
        ],
      },
      {
        id: uid('exp'),
        company: 'Example Network Tech',
        role: 'Backend Engineer',
        location: 'Hangzhou',
        start: '2022.07',
        end: '2023.09',
        bullets: [
          {
            id: uid('b'),
            text: 'Owned the campaign configuration API: replaced hard-coded rules with a config table, cutting campaign launch time from 2 days to 2 hours.',
            tags: ['Backend'],
          },
        ],
      },
    ],
    projects: [
      {
        id: uid('prj'),
        name: 'Realtime Metrics Board',
        role: 'Tech lead',
        stack: ['Go', 'Kafka', 'ClickHouse', 'React'],
        start: '2024.08',
        end: '2025.02',
        bullets: [
          {
            id: uid('b'),
            text: 'Buffered events in Kafka and aggregated in ClickHouse to serve 12 dashboards, keeping first paint under 1.2s.',
            tags: ['Backend', 'Data', 'Frontend'],
          },
          {
            id: uid('b'),
            text: 'Wrote the metric definitions doc and validation jobs, reducing rework caused by definition disputes from 3 times a week to near zero.',
            tags: ['Data', 'Collaboration'],
          },
        ],
        link: 'github.com/example/metrics-board',
      },
      {
        id: uid('prj'),
        name: 'Personal Portfolio Site',
        role: 'Solo developer',
        stack: ['React', 'TypeScript', 'Zustand'],
        start: '2025.05',
        end: '2025.07',
        bullets: [
          {
            id: uid('b'),
            text: 'Built a content/style separated template engine so one profile can be reused across multiple layouts without re-entering data.',
            tags: ['Frontend', 'Tooling'],
          },
        ],
        link: '',
      },
    ],
    skills: [
      { id: uid('sk'), group: 'Languages', items: ['Go', 'TypeScript', 'Python', 'SQL'] },
      { id: uid('sk'), group: 'Backend', items: ['MySQL', 'Redis', 'Kafka', 'gRPC'] },
      { id: uid('sk'), group: 'Tooling', items: ['Docker', 'Kubernetes', 'GitHub Actions'] },
    ],
    awards: [{ id: uid('aw'), title: 'Example Scholarship (First Class)', issuer: 'Example University', date: '2021.10' }],
    certificates: [{ id: uid('cer'), name: 'CET-6', issuer: 'NEEA', date: '2020.06' }],
    meta: { language: 'en', tags: [] },
  }
}
