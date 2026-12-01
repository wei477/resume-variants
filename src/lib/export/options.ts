/**
 * Word 导出的排版选项。
 *
 * 这三项正好对应 docx 格式原先的三个硬性妥协：
 * 1. 侧栏 → Word 里可以用无边框表格还原（而不是全部压成单栏）；
 * 2. 头像 / 色块 → 可以嵌入图片与单元格底色（渐变仍无法表达，按主色近似）；
 * 3. 分页 → 只能「减少错位」（标题不孤立、段落不拆行），无法与 PDF 完全一致。
 */
export interface DocxOptions {
  /** 'template' 保留模板的双栏 / 侧栏；'single' 全部单栏（对 ATS 更友好） */
  layout: 'template' | 'single'
  /** 是否把头像嵌进文档 */
  avatar: boolean
  /** 是否用主色块还原横幅页眉 */
  band: boolean
}

export const DEFAULT_DOCX_OPTIONS: DocxOptions = {
  layout: 'template',
  avatar: true,
  band: true,
}
