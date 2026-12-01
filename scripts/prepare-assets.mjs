/**
 * 把仓库里以 base64 存放的二进制资源解码到 public/ 下。
 *
 * 为什么这么做：字体（1.15MB）和图标是二进制，直接进 Git 会产生无法审查的 diff，
 * 而我们又需要通过只接受文本的 API 发布仓库。base64 文本可以被审查、可以被 diff，
 * 构建前一行命令还原成真实文件。
 *
 * 目标文件已存在时跳过，不会覆盖你本地替换过的版本。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))

const TASKS = [
  ['assets/resume-text-cjk.ttf.b64', 'public/fonts/resume-text-cjk.ttf'],
  ['assets/icons/icon-192.png.b64', 'public/icons/icon-192.png'],
  ['assets/icons/icon-512.png.b64', 'public/icons/icon-512.png'],
  ['assets/icons/icon-maskable-512.png.b64', 'public/icons/icon-maskable-512.png'],
  ['assets/icons/apple-touch-icon.png.b64', 'public/icons/apple-touch-icon.png'],
]

let restored = 0
for (const [src, dst] of TASKS) {
  const srcPath = path.join(root, src)
  const dstPath = path.join(root, dst)
  if (fs.existsSync(dstPath)) continue
  if (!fs.existsSync(srcPath)) {
    console.warn(`[assets] 缺少 ${src}，跳过 ${dst}`)
    continue
  }
  fs.mkdirSync(path.dirname(dstPath), { recursive: true })
  fs.writeFileSync(dstPath, Buffer.from(fs.readFileSync(srcPath, 'utf8').trim(), 'base64'))
  restored += 1
}
if (restored) console.log(`[assets] 已还原 ${restored} 个二进制资源`)
