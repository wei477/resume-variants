import { ResumeDoc, type TemplateProps } from '../shared/ResumeDoc'

/** academic 模板：结构由 meta.json 声明，外观由 resume.css 中的 .rs-v-academic 变体定义 */
export default function AcademicTemplate(props: TemplateProps) {
  return <ResumeDoc {...props} />
}
