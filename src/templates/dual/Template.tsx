import { ResumeDoc, type TemplateProps } from '../shared/ResumeDoc'

/** dual 模板：结构由 meta.json 声明，外观由 resume.css 中的 .rs-v-dual 变体定义 */
export default function DualTemplate(props: TemplateProps) {
  return <ResumeDoc {...props} />
}
