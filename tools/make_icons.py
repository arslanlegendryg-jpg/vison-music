"""Make the Vison Music app icons (PNG) with no external libraries.

Draws an Apple Music style tile: a blue rounded square with one white
music note. Writes icons/icon-512.png, icon-192.png, apple-touch-icon.png
and icon-maskable-512.png.
"""
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")

# Note geometry in a 512 x 512 design space (already centred).
HEADS = [
    (164.0, 350.0, 48.0, 35.0, math.radians(-20)),
    (344.0, 316.0, 48.0, 35.0, math.radians(-20)),
]
STEMS = [
    (189.0, 142.0, 219.0, 352.0),
    (369.0, 108.0, 399.0, 318.0),
]
BEAM = [(189.0, 142.0), (399.0, 108.0), (399.0, 158.0), (189.0, 192.0)]
# Blue background, light at the top and deep at the bottom.
STOPS = [(0.0, (74, 163, 255)), (0.5, (31, 107, 255)), (1.0, (13, 71, 224))]


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def mix(a, b, t):
    return a + (b - a) * t


def grad(t):
    t = clamp(t, 0.0, 1.0)
    if t <= STOPS[1][0]:
        u = t / STOPS[1][0]
        a, b = STOPS[0][1], STOPS[1][1]
    else:
        u = (t - STOPS[1][0]) / (1.0 - STOPS[1][0])
        a, b = STOPS[1][1], STOPS[2][1]
    return (mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u))


def rrect_sdf(x, y, s, r):
    qx = abs(x - s * 0.5) - (s * 0.5 - r)
    qy = abs(y - s * 0.5) - (s * 0.5 - r)
    ax = qx if qx > 0 else 0.0
    ay = qy if qy > 0 else 0.0
    return math.hypot(ax, ay) + min(max(qx, qy), 0.0) - r


def in_ellipse(px, py, cx, cy, rx, ry, ang):
    dx = px - cx
    dy = py - cy
    c = math.cos(ang)
    s = math.sin(ang)
    u = dx * c + dy * s
    v = -dx * s + dy * c
    return (u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1.0


def in_quad(px, py, pts):
    sign = 0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        cr = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1)
        if cr != 0:
            s = 1 if cr > 0 else -1
            if sign == 0:
                sign = s
            elif s != sign:
                return False
    return True


def in_note(x, y, size, k):
    # Map a canvas point into the 512 design space.
    dx = (x - size * 0.5) / (size / 512.0 * k) + 256.0
    dy = (y - size * 0.5) / (size / 512.0 * k) + 256.0
    if dx < 100 or dx > 420 or dy < 90 or dy > 400:
        return False
    for cx, cy, rx, ry, ang in HEADS:
        if in_ellipse(dx, dy, cx, cy, rx, ry, ang):
            return True
    for x1, y1, x2, y2 in STEMS:
        if x1 <= dx <= x2 and y1 <= dy <= y2:
            return True
    return in_quad(dx, dy, BEAM)


def sample(x, y, size, full_bleed, k):
    """Return (r, g, b, a) for one sample point, values 0..1."""
    if not full_bleed:
        sd = rrect_sdf(x, y, size, size * 0.225)
        if sd > 0:
            return (0.0, 0.0, 0.0, 0.0)

    u = x / size
    v = y / size
    r, g, b = grad(v * 0.82 + u * 0.18)

    # Soft light from the top-left, like a lit glass tile.
    d = math.hypot(u - 0.3, v - 0.08) / 0.7
    if d < 1.0:
        a = 0.26 * (1.0 - d) ** 2
        r, g, b = mix(r, 255.0, a), mix(g, 255.0, a), mix(b, 255.0, a)

    # Faint note shadow, then the white note.
    if in_note(x, y - size * 0.016, size, k):
        r, g, b = r * 0.78, g * 0.78, b * 0.84

    if in_note(x, y, size, k):
        r, g, b = 255.0, 255.0, 255.0

    return (r, g, b, 1.0)


def render(size, ss, full_bleed, k):
    """Render RGBA bytes with supersampling."""
    inv = 1.0 / ss
    offsets = [(i + 0.5) * inv for i in range(ss)]
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            ar = ag = ab = aa = 0.0
            for oy in offsets:
                y = py + oy
                for ox in offsets:
                    r, g, b, a = sample(px + ox, y, size, full_bleed, k)
                    ar += r * a
                    ag += g * a
                    ab += b * a
                    aa += a
            n = ss * ss
            if aa > 0:
                row += bytes([
                    int(clamp(ar / aa, 0, 255) + 0.5),
                    int(clamp(ag / aa, 0, 255) + 0.5),
                    int(clamp(ab / aa, 0, 255) + 0.5),
                    int(clamp(aa / n * 255.0, 0, 255) + 0.5),
                ])
            else:
                row += b"\x00\x00\x00\x00"
        rows.append(bytes(row))
    return rows


def write_png(path, size, rows):
    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = b"".join(rows)
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)
    print("wrote", os.path.relpath(path, ROOT), size)


def main():
    os.makedirs(OUT, exist_ok=True)
    # Rounded blue tile for the web and for Android.
    write_png(os.path.join(OUT, "icon-512.png"), 512, render(512, 3, False, 1.0))
    write_png(os.path.join(OUT, "icon-192.png"), 192, render(192, 2, False, 1.0))
    # Full-bleed blue square: the OS adds its own mask on iOS and Android.
    write_png(os.path.join(OUT, "apple-touch-icon.png"), 180, render(180, 2, True, 0.85))
    write_png(os.path.join(OUT, "icon-maskable-512.png"), 512, render(512, 2, True, 0.8))


if __name__ == "__main__":
    main()
