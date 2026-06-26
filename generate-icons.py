"""
Genererer icon-192.png og icon-512.png til NoteScan AI PWA
Bruger kun stdlib + pillow (installeres inline)
"""
import subprocess, sys

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    subprocess.check_call([sys.executable, '-m', 'pip', 'install', 'Pillow', '--break-system-packages', '-q'])
    from PIL import Image, ImageDraw, ImageFont

def make_icon(size):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Baggrund: mørk blå gradient-agtig
    for y in range(size):
        r = int(15  + (26  - 15)  * y / size)
        g = int(28  + (47  - 28)  * y / size)
        b = int(46  + (74  - 46)  * y / size)
        draw.rectangle([(0, y), (size, y+1)], fill=(r, g, b, 255))

    # Afrundede hjørner (manuel mask)
    radius = size // 5
    mask = Image.new('L', (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle([0, 0, size-1, size-1], radius=radius, fill=255)
    img.putalpha(mask)

    # Baggrund med afrundede hjørner
    bg = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    for y in range(size):
        r = int(15  + (26  - 15)  * y / size)
        g = int(28  + (47  - 28)  * y / size)
        b = int(46  + (74  - 46)  * y / size)
        bg_draw = ImageDraw.Draw(bg)
        bg_draw.rectangle([(0, y), (size, y+1)], fill=(r, g, b, 255))
    bg.putalpha(mask)

    # Accent streg øverst
    draw2 = ImageDraw.Draw(bg)
    stripe_h = max(4, size // 16)
    draw2.rounded_rectangle([0, 0, size-1, stripe_h + radius],
                             radius=radius, fill=(59, 130, 246, 255))
    draw2.rectangle([0, stripe_h, size, stripe_h + radius], fill=(59, 130, 246, 255))

    # Ikon-elementer: tre linjer (notebook-look)
    padding = size // 5
    line_gap = size // 8
    y_start  = size // 2 - line_gap
    lw = max(2, size // 40)
    colors = [(255,255,255,220), (255,255,255,160), (255,255,255,100)]
    widths = [size - padding*2, size - padding*2 - size//8, size - padding*2 - size//4]

    for i, (color, width) in enumerate(zip(colors, widths)):
        y = y_start + i * line_gap * 1.4
        draw2.rounded_rectangle(
            [padding, int(y), padding + width, int(y) + lw + 2],
            radius=lw, fill=color
        )

    # AI dot accent
    dot_r = max(4, size // 18)
    cx, cy = size - padding - dot_r, size - padding - dot_r
    draw2.ellipse([cx-dot_r, cy-dot_r, cx+dot_r, cy+dot_r], fill=(59, 130, 246, 255))
    draw2.ellipse([cx-dot_r//2, cy-dot_r//2, cx+dot_r//2, cy+dot_r//2],
                  fill=(255, 255, 255, 200))

    return bg

for size in [192, 512]:
    icon = make_icon(size)
    path = f'/home/claude/notescan-ai/icon-{size}.png'
    icon.save(path, 'PNG')
    print(f'✓ Gemt {path} ({size}x{size}px)')

print('Ikoner genereret.')
