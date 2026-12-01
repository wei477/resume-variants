import type { Bullet, JobVersion, ResumeData } from '@/types/resume'
import { uid } from './utils'

/**
 * 岗位描述（JD）匹配引擎 —— 纯本地规则，不联网、不调用任何模型。
 * 作用：把「模板 × 岗位版本」的岗位维度落地成可计算的排序信号，
 * 让同一份资料在不同 JD 下呈现不同的条目顺序与技能突出程度。
 */

/** 常见技术 / 职能词表（中英同义词合并到同一个规范名） */
const LEXICON: Array<[canonical: string, aliases: string[]]> = [
  ['前端', ['前端', 'frontend', 'front-end', 'web前端']],
  ['后端', ['后端', '服务端', 'backend', 'back-end']],
  ['全栈', ['全栈', 'fullstack', 'full-stack']],
  ['移动端', ['移动端', '客户端', 'android', 'ios', 'app开发']],
  ['小程序', ['小程序', 'miniprogram', 'weapp']],
  ['算法', ['算法', 'algorithm', '机器学习', 'machine learning', '深度学习', 'deep learning']],
  ['数据分析', ['数据分析', 'data analysis', '数据挖掘', 'data mining', 'bi']],
  ['数据开发', ['数据开发', '数仓', '数据仓库', 'etl', 'data warehouse']],
  ['测试', ['测试', 'qa', '自动化测试', 'test automation']],
  ['运维', ['运维', 'devops', 'sre', 'ci/cd']],
  ['产品', ['产品经理', '产品', 'product manager', 'pm']],
  ['运营', ['运营', 'operation', 'operations', '增长', 'growth']],
  ['设计', ['设计', 'ui', 'ux', '视觉设计', '交互设计', 'design']],
  ['市场', ['市场', 'marketing', '品牌']],
  ['销售', ['销售', 'sales', '商务', 'bd']],
  ['人力', ['人力', 'hr', '招聘', 'recruiting']],
  ['财务', ['财务', 'finance', '会计', '审计']],
  ['法务', ['法务', 'legal', '合规']],
  ['咨询', ['咨询', 'consulting']],
  ['供应链', ['供应链', 'supply chain', '采购']],
  ['架构', ['架构', 'architecture', '微服务', 'microservice', '分布式', 'distributed']],
  ['性能', ['性能', 'performance', '优化', '高并发', '并发']],
  ['工程效率', ['工程效率', '研发效能', 'devops', '工具链', '自动化']],
  ['协作', ['协作', '沟通', '跨部门', '团队']],
  ['数据', ['数据', 'data', '指标', '看板']],
  ['JavaScript', ['javascript', 'js', 'es6', 'ecmascript']],
  ['TypeScript', ['typescript', 'ts']],
  ['React', ['react', 'react.js', 'reactjs']],
  ['Vue', ['vue', 'vue.js', 'vuejs']],
  ['Angular', ['angular']],
  ['Node.js', ['node', 'node.js', 'nodejs']],
  ['Next.js', ['next.js', 'nextjs']],
  ['Go', ['go', 'golang']],
  ['Java', ['java', 'jvm', 'spring', 'springboot', 'spring boot']],
  ['Python', ['python', 'django', 'flask', 'fastapi']],
  ['C++', ['c++', 'cpp']],
  ['C#', ['c#', '.net', 'dotnet']],
  ['Rust', ['rust']],
  ['PHP', ['php', 'laravel']],
  ['Swift', ['swift', 'swiftui']],
  ['Kotlin', ['kotlin']],
  ['SQL', ['sql', 'mysql', 'postgresql', 'postgres', 'oracle']],
  ['NoSQL', ['nosql', 'mongodb', 'redis', 'hbase', 'cassandra']],
  ['Redis', ['redis']],
  ['Kafka', ['kafka', '消息队列', 'mq', 'rabbitmq', 'rocketmq']],
  ['Elasticsearch', ['elasticsearch', 'es', 'opensearch']],
  ['ClickHouse', ['clickhouse']],
  ['Hadoop', ['hadoop', 'hdfs', 'mapreduce']],
  ['Spark', ['spark', 'pyspark', 'flink']],
  ['Docker', ['docker', '容器']],
  ['Kubernetes', ['kubernetes', 'k8s']],
  ['Linux', ['linux', 'unix', 'shell']],
  ['Git', ['git', 'github', 'gitlab']],
  ['AWS', ['aws', 'amazon web services']],
  ['阿里云', ['阿里云', 'aliyun', 'ecs']],
  ['腾讯云', ['腾讯云', 'tencent cloud']],
  ['gRPC', ['grpc', 'protobuf', 'thrift']],
  ['REST', ['rest', 'restful', 'api设计', 'http']],
  ['GraphQL', ['graphql']],
  ['单元测试', ['单元测试', 'unit test', 'jest', 'vitest', 'pytest', 'junit']],
  ['监控', ['监控', 'monitoring', '可观测', 'observability', 'prometheus', 'grafana', '日志']],
  ['安全', ['安全', 'security', '风控', '加密']],
  ['Figma', ['figma', 'sketch', 'axure', '蓝湖']],
  ['Photoshop', ['photoshop', 'ps', 'illustrator', 'ai', 'sketchup']],
  ['视频剪辑', ['剪辑', 'premiere', 'pr', 'after effects', 'ae', '短视频']],
  ['文案', ['文案', '内容运营', 'copywriting']],
  ['Excel', ['excel', 'vlookup', '数据透视']],
  ['Tableau', ['tableau', 'power bi', 'powerbi', 'finebi', '帆软']],
  ['A/B 测试', ['ab测试', 'a/b测试', 'a/b test', 'abtest']],
  ['用户研究', ['用户研究', '用户调研', 'user research', '问卷']],
  ['项目管理', ['项目管理', 'project management', '敏捷', 'scrum', 'okr']],
  ['英语', ['英语', 'english', 'cet-6', 'cet6', '雅思', 'ielts', '托福', 'toefl']],
  ['论文', ['论文', 'paper', 'sci', 'ei', '专利', 'publication']],
]

const STOPWORDS = new Set([
  'the','and','for','with','you','your','are','our','will','have','has','this','that','from','not','but','all','can','who','how','what','when','where','job','team','work','role','able','using','use','used','more','than','other','into','their','them','its','also','may','should','must','need','needs','good','strong','excellent','familiar','experience','years','year','plus','etc','about','within','across','such','as','to','of','in','on','at','by','is','be','or','an','a','we','it','if','do','one','two','three','new','well','help','join','us','per','both','each','any','some','most','very','highly','related','relevant','preferred','required','requirements','responsibilities','qualifications','description','company','position','salary','location','full','time','part','remote','office',
])

const CJK = /[\u4e00-\u9fa5]/

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u3000]/g, ' ')
    .replace(/[，。；、！？：“”‘’（）【】《》,.;:!?"'()\[\]{}<>|/\\~`@#$%^&*=+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 词表匹配：返回规范名 -> 出现次数 */
function matchLexicon(text: string): Map<string, number> {
  const hits = new Map<string, number>()
  for (const [canonical, aliases] of LEXICON) {
    let count = 0
    for (const alias of aliases) {
      const a = alias.toLowerCase()
      if (!a) continue
      if (CJK.test(a)) {
        count += text.split(a).length - 1
      } else {
        // 英文按词边界匹配，避免 "go" 命中 "google"
        const re = new RegExp(`(^|[^a-z0-9+#.])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9+#]|$)`, 'g')
        count += (text.match(re) ?? []).length
      }
    }
    if (count > 0) hits.set(canonical, count)
  }
  return hits
}

/** 从 JD 中抽取关键词（词表优先，英文技术词兜底） */
export function extractKeywords(jd: string, limit = 18): string[] {
  const text = normalizeText(jd)
  if (!text) return []
  const lex = matchLexicon(text)
  const scored: Array<[string, number]> = [...lex.entries()].map(([k, v]) => [k, v * 3])

  // 英文技术词兜底（不在词表里的专有名词，如 Kafka 之外的 Spark MLlib）
  const enTokens = text.match(/[a-z][a-z0-9+#.]{1,15}/g) ?? []
  const freq = new Map<string, number>()
  for (const t of enTokens) {
    if (STOPWORDS.has(t)) continue
    if (t.length < 2) continue
    freq.set(t, (freq.get(t) ?? 0) + 1)
  }
  const lexCanon = new Set([...lex.keys()].map((k) => k.toLowerCase()))
  for (const [t, c] of freq) {
    if (c < 2) continue
    if (lexCanon.has(t)) continue
    scored.push([t.toUpperCase() === t ? t : t, c])
  }

  return scored
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([k]) => k)
}

/** 简历全文（用于关键词覆盖判断） */
export function resumeFullText(data: ResumeData): string {
  const parts: string[] = [
    data.basics.name,
    data.basics.title,
    data.summary,
    ...data.education.flatMap((e) => [e.school, e.degree, e.major, ...e.highlights]),
    ...data.experience.flatMap((e) => [
      e.company,
      e.role,
      ...e.bullets.flatMap((b) => [b.text, ...b.tags]),
    ]),
    ...data.projects.flatMap((p) => [p.name, p.role, ...p.stack, ...p.bullets.flatMap((b) => [b.text, ...b.tags])]),
    ...data.skills.flatMap((s) => [s.group, ...s.items]),
    ...data.awards.map((a) => a.title),
    ...data.certificates.map((c) => c.name),
  ]
  return normalizeText(parts.filter(Boolean).join(' '))
}

function aliasesOf(keyword: string): string[] {
  const found = LEXICON.find(([canonical]) => canonical.toLowerCase() === keyword.toLowerCase())
  return found ? [found[0], ...found[1]] : [keyword]
}

/** 判断简历是否覆盖某关键词 */
export function covers(text: string, keyword: string): boolean {
  return aliasesOf(keyword).some((a) => {
    const al = a.toLowerCase()
    if (!al) return false
    if (CJK.test(al)) return text.includes(al)
    const re = new RegExp(`(^|[^a-z0-9+#.])${al.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9+#]|$)`)
    return re.test(text)
  })
}

/** 单条 bullet 与关键词的相关度 */
export function bulletRelevance(bullet: Bullet, keywords: string[]): number {
  if (!keywords.length) return 0
  const text = normalizeText(`${bullet.text} ${bullet.tags.join(' ')}`)
  let hit = 0
  for (const kw of keywords) {
    if (covers(text, kw)) hit += 1
  }
  // 标签命中加权：标签是用户显式标注的「能力维度」
  const tagHit = bullet.tags.filter((t) => keywords.some((kw) => covers(normalizeText(t), kw))).length
  return hit + tagHit * 1.5
}

/** 按岗位版本给 bullets 排序（稳定：相关度相同保持原顺序） */
export function rankBullets(bullets: Bullet[], job?: JobVersion | null): Bullet[] {
  if (!job || !job.keywords.length) return bullets
  return bullets
    .map((b, i) => ({ b, i, s: bulletRelevance(b, job.keywords) }))
    .sort((x, y) => y.s - x.s || x.i - y.i)
    .map((x) => x.b)
}

/** 遍历简历中所有 bullet（含项目） */
export function allBullets(data: ResumeData): Bullet[] {
  return [...data.experience.flatMap((e) => e.bullets), ...data.projects.flatMap((p) => p.bullets)]
}

/** 从 JD 生成一个岗位版本 */
export function createJobVersion(name: string, jd: string, data: ResumeData): JobVersion {
  const keywords = extractKeywords(jd)
  const text = resumeFullText(data)
  const matched: string[] = []
  const missing: string[] = []
  for (const kw of keywords) {
    if (covers(text, kw)) matched.push(kw)
    else missing.push(kw)
  }
  const coverage = keywords.length ? matched.length / keywords.length : 0

  return {
    id: uid('job'),
    name: name.trim() || '未命名岗位',
    jd,
    keywords,
    matched,
    missing,
    coverage,
    enabled: true,
    createdAt: Date.now(),
  }
}

/** 重算匹配度（资料改动后） */
export function recalcJob(job: JobVersion, data: ResumeData): JobVersion {
  const text = resumeFullText(data)
  const matched = job.keywords.filter((kw) => covers(text, kw))
  const missing = job.keywords.filter((kw) => !covers(text, kw))
  const coverage = job.keywords.length ? matched.length / job.keywords.length : 0
  return {
    ...job,
    matched,
    missing,
    coverage,
  }
}
