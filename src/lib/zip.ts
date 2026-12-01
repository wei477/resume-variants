import JSZip from 'jszip'

export interface ZipEntry {
  name: string
  blob: Blob
}

export class ZipBuilder {
  private zip = new JSZip()
  private used = new Set<string>()

  add(entry: ZipEntry) {
    let name = entry.name
    let i = 2
    while (this.used.has(name)) {
      const dot = entry.name.lastIndexOf('.')
      const base = dot > 0 ? entry.name.slice(0, dot) : entry.name
      const ext = dot > 0 ? entry.name.slice(dot) : ''
      name = `${base}(${i})${ext}`
      i += 1
    }
    this.used.add(name)
    this.zip.file(name, entry.blob)
  }

  get size() {
    return this.used.size
  }

  async generate(): Promise<Blob> {
    return this.zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } })
  }
}

export async function zipBlobs(entries: ZipEntry[]): Promise<Blob> {
  const builder = new ZipBuilder()
  for (const e of entries) builder.add(e)
  return builder.generate()
}
