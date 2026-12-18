#!/usr/bin/env python3
"""Make the Brain Storm PWA icons: 192 px, 512 px and a maskable 512 px PNG.
Run from the project root: python3 tools/make-icons.py
Uses only the Python standard library (no packages)."""
import zlib, struct, math, os

def write_png(path, w, h, pixels):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        raw.extend(pixels[y*w*4:(y+1)*w*4])
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    open(path, 'wb').write(png)

# brain lobes in 512 space: (cx, cy, r)
LOBES = [(205,232,66),(305,232,66),(232,188,56),(282,188,56),(200,278,52),(314,278,52),(258,238,82),(258,318,34)]
BOLT = [(300,168),(235,266),(274,266),(244,352),(330,236),(288,236),(322,168)]
C1 = (76,29,149); C2 = (37,99,235); Y = (250,204,21); WHITE = (250,247,255)
FOLDS = [((188,250),(232,262)),((326,250),(286,262)),((206,302),(240,290)),((308,302),(276,290))]

def inside_poly(x, y, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]; xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi) + xi):
            inside = not inside
        j = i
    return inside

def render(size, maskable=False, ss=2):
    W = size * ss; H = size * ss
    sc = 0.72 if maskable else 1.0
    def tx(x): return 256.0 + (x - 256.0) * sc
    def ty(y): return 256.0 + (y - 256.0) * sc
    lobes = [(tx(x), ty(y), r * sc) for x, y, r in LOBES]
    bolt = [(tx(x), ty(y)) for x, y in BOLT]
    out = bytearray(W * H * 4)
    for py in range(H):
        fy = ((py + 0.5) / ss) * (512.0 / size)
        for px in range(W):
            fx = ((px + 0.5) / ss) * (512.0 / size)
            t = min(1.0, max(0.0, (fx + fy) / 1024.0))
            r = int(C1[0] + (C2[0] - C1[0]) * t)
            g = int(C1[1] + (C2[1] - C1[1]) * t)
            b = int(C1[2] + (C2[2] - C1[2]) * t)
            alpha = 255
            if not maskable:
                rad = 112.0
                dx = max(rad - fx, 0, fx - (512 - rad)); dy = max(rad - fy, 0, fy - (512 - rad))
                if dx > 0 and dy > 0:
                    dist = math.hypot(dx, dy)
                    if dist > rad: alpha = 0
                    elif dist > rad - 4: alpha = int(255 * (rad - dist) / 4)
            if alpha:
                inb = False
                for lx, ly, lr in lobes:
                    if (fx - lx) ** 2 + (fy - ly) ** 2 <= lr * lr:
                        inb = True; break
                if inb:
                    r, g, b = WHITE
                    if abs(fx - tx(258)) < 3.2 and ty(190) < fy < ty(300):
                        r, g, b = (124, 58, 237)
                    for (ax, ay), (bx, by) in FOLDS:
                        ax, ay, bx, by = tx(ax), ty(ay), tx(bx), ty(by)
                        vx, vy = bx - ax, by - ay; wx, wy = fx - ax, fy - ay
                        L = vx * vx + vy * vy or 1
                        p = max(0, min(1, (wx * vx + wy * vy) / L))
                        if (wx - p * vx) ** 2 + (wy - p * vy) ** 2 < (2.6 * sc) ** 2:
                            r, g, b = (124, 58, 237)
                if inside_poly(fx, fy, bolt):
                    r, g, b = Y
            i = (py * W + px) * 4
            out[i] = r; out[i+1] = g; out[i+2] = b; out[i+3] = alpha
    pixels = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            sr = sg = sb = sa = 0
            for dy in range(ss):
                for dx in range(ss):
                    i = ((y * ss + dy) * W + (x * ss + dx)) * 4
                    a = out[i+3]
                    sr += out[i] * a; sg += out[i+1] * a; sb += out[i+2] * a; sa += a
            j = (y * size + x) * 4
            if sa > 0:
                pixels[j] = sr // sa; pixels[j+1] = sg // sa; pixels[j+2] = sb // sa
            pixels[j+3] = sa // (ss * ss)
    return bytes(pixels)

def main():
    os.makedirs('icons', exist_ok=True)
    write_png('icons/icon-192.png', 192, 192, render(192, False, 3))
    write_png('icons/icon-512.png', 512, 512, render(512, False, 2))
    write_png('icons/maskable-512.png', 512, 512, render(512, True, 2))
    print('icons written')

if __name__ == '__main__':
    main()
