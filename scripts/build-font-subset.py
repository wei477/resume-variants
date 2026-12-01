"""
构建 PDF 文字层用的中文字体子集。

用法：
    python scripts/build-font-subset.py <源字体.ttf> <输出.ttf>

源字体需为 SIL OFL 许可（如 Noto Sans SC / 思源黑体），可从
https://fonts.google.com/noto/specimen/Noto+Sans+SC 下载 TTF 版本。

子集范围：ASCII + GB2312 符号区 + GB2312 一级汉字（3755 字）。
覆盖现代中文文本 99% 以上的用字，体积约 1.5MB，仅在批量导出时按需加载。
"""
import sys
from fontTools import subset

def gb2312_chars():
    chars = set()
    # 符号区 A1A1-A9FE
    for hi in range(0xA1, 0xAA):
        for lo in range(0xA1, 0xFF):
            try:
                chars.add(bytes([hi, lo]).decode('gb2312'))
            except UnicodeDecodeError:
                pass
    # 一级汉字 B0A1-D7F9
    for hi in range(0xB0, 0xD8):
        for lo in range(0xA1, 0xFF):
            try:
                chars.add(bytes([hi, lo]).decode('gb2312'))
            except UnicodeDecodeError:
                pass
    return chars

def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    src, dst = sys.argv[1], sys.argv[2]

    chars = set(chr(c) for c in range(0x20, 0x7F))
    chars |= gb2312_chars()
    chars |= set('·—–…“”‘’《》〈〉「」『』【】％‰°±×÷≈≤≥→←↑↓√℃€£¥•◦▪')
    unicodes = ','.join(f'U+{ord(c):04X}' for c in sorted(chars))

    args = [
        src,
        f'--unicodes={unicodes}',
        f'--output-file={dst}',
        '--drop-tables+=DSIG',
        '--layout-features=',
        '--no-hinting',
        '--desubroutinize',
        '--recommended-glyphs',
    ]
    subset.main(args)
    import os
    print(f'字形数 {len(chars)}，输出 {dst} {os.path.getsize(dst)/1024/1024:.2f} MB')

if __name__ == '__main__':
    main()
