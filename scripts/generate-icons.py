"""Generate real RGBA PNG icons (180x180, 192x192, 512x512) using Python stdlib only."""

import math
import os
import struct
import zlib


def write_png(path: str, width: int, height: int, rgba_bytes: bytes) -> None:
    """Write a valid RGBA PNG file."""
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # filter type 0
        start = y * stride
        raw.extend(rgba_bytes[start : start + stride])

    compressed = zlib.compress(bytes(raw), level=9)

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", compressed)
        + chunk(b"IEND", b"")
    )
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * max(0.0, min(1.0, t))


def blend(bg: tuple, fg: tuple, alpha: float) -> tuple:
    a = max(0.0, min(1.0, alpha))
    return (
        bg[0] * (1.0 - a) + fg[0] * a,
        bg[1] * (1.0 - a) + fg[1] * a,
        bg[2] * (1.0 - a) + fg[2] * a,
        255.0,
    )


def sd_rounded_rect(px: float, py: float, cx: float, cy: float, hw: float, hh: float, r: float) -> float:
    dx = abs(px - cx) - (hw - r)
    dy = abs(py - cy) - (hh - r)
    qx = max(dx, 0.0)
    qy = max(dy, 0.0)
    return math.hypot(qx, qy) + min(max(dx, dy), 0.0) - r


def render_icon(size: int) -> bytes:
    """Render an anti-aliased Big Island ocean + volcanic peak + compass pin icon."""
    buf = bytearray(size * size * 4)
    aa = 1.25 / size  # anti-alias edge width in normalized [0..1] space

    navy_top = (15.0, 41.0, 66.0)      # #0f2942
    ocean_bot = (14.0, 116.0, 144.0)   # #0e7490
    sunset_gold = (245.0, 158.0, 11.0) # #f59e0b
    coral = (234.0, 88.0, 12.0)        # #ea580c
    volcano_dark = (24.0, 38.0, 56.0)
    wave_teal = (56.0, 189.0, 248.0)
    white = (255.0, 255.0, 255.0)

    for py in range(size):
        ny = (py + 0.5) / size
        bg_base = (
            lerp(navy_top[0], ocean_bot[0], ny),
            lerp(navy_top[1], ocean_bot[1], ny),
            lerp(navy_top[2], ocean_bot[2], ny),
            255.0,
        )
        for px in range(size):
            nx = (px + 0.5) / size
            col = bg_base

            # Warm golden sun glow behind volcanic ridge
            sun_dist = math.hypot(nx - 0.50, ny - 0.42)
            if sun_dist < 0.34:
                glow = max(0.0, 1.0 - sun_dist / 0.34) ** 2 * 0.45
                col = blend(col, sunset_gold, glow)

            # Sun disc
            sun_edge = (0.155 - sun_dist) / aa
            if sun_edge > 0.0:
                sun_c = (
                    lerp(sunset_gold[0], coral[0], max(0.0, (ny - 0.26) / 0.32)),
                    lerp(sunset_gold[1], coral[1], max(0.0, (ny - 0.26) / 0.32)),
                    lerp(sunset_gold[2], coral[2], max(0.0, (ny - 0.26) / 0.32)),
                )
                col = blend(col, sun_c, min(1.0, sun_edge))

            # Volcanic twin peaks silhouette (Mauna Kea & Mauna Loa)
            ridge_y = 0.66 - 0.22 * math.exp(-((nx - 0.38) / 0.19) ** 2) - 0.16 * math.exp(-((nx - 0.68) / 0.22) ** 2)
            if ny > ridge_y - aa and ny < 0.74:
                alpha = min(1.0, max(0.0, (ny - ridge_y) / aa))
                col = blend(col, volcano_dark, alpha)

            # Ocean wave band at bottom
            wave1 = 0.71 + 0.025 * math.sin((nx * 2.0 * math.pi) + 0.6)
            if ny >= wave1 - aa:
                alpha = min(1.0, max(0.0, (ny - wave1) / aa))
                col = blend(col, (12.0, 74.0, 110.0), alpha)

            wave2 = 0.78 + 0.02 * math.sin((nx * 2.5 * math.pi) + 2.2)
            if ny >= wave2 - aa:
                alpha = min(1.0, max(0.0, (ny - wave2) / aa))
                col = blend(col, (15.0, 41.0, 66.0), alpha * 0.85)

            # Crisp white wave crest highlight
            crest_dist = abs(ny - wave1)
            if crest_dist < 0.012:
                col = blend(col, wave_teal, (1.0 - crest_dist / 0.012) * 0.75)

            # Center map pin teardrop in foreground
            pin_cx, pin_cy = 0.50, 0.43
            head_r = 0.12
            in_pin = False
            pin_dist = math.hypot(nx - pin_cx, ny - pin_cy) - head_r
            # Tapered lower point down to y=0.68
            if ny > pin_cy and ny <= 0.68:
                t = (ny - pin_cy) / (0.68 - pin_cy)
                half_w = head_r * (1.0 - t) * 1.05
                tri_dist = abs(nx - pin_cx) - half_w
                pin_dist = min(pin_dist, tri_dist)
            if pin_dist < aa:
                pin_alpha = min(1.0, max(0.0, -pin_dist / aa + 0.5))
                col = blend(col, white, pin_alpha)
                in_pin = pin_alpha > 0.5

            # Inner navy dot inside pin
            inner_d = math.hypot(nx - pin_cx, ny - pin_cy) - 0.05
            if inner_d < aa and (in_pin or inner_d < 0):
                dot_alpha = min(1.0, max(0.0, -inner_d / aa + 0.5))
                col = blend(col, coral, dot_alpha)

            # Subtle inner border highlight
            border_d = sd_rounded_rect(nx, ny, 0.5, 0.5, 0.48, 0.48, 0.14)
            if abs(border_d) < 0.008:
                col = blend(col, white, (1.0 - abs(border_d) / 0.008) * 0.22)

            idx = (py * size + px) * 4
            buf[idx] = int(max(0, min(255, round(col[0]))))
            buf[idx + 1] = int(max(0, min(255, round(col[1]))))
            buf[idx + 2] = int(max(0, min(255, round(col[2]))))
            buf[idx + 3] = 255

    return bytes(buf)


def main() -> None:
    targets = [
        ("public/icons/apple-touch-icon.png", 180),
        ("public/icons/icon-192.png", 192),
        ("public/icons/icon-512.png", 512),
    ]
    for path, size in targets:
        rgba = render_icon(size)
        write_png(path, size, size, rgba)
        print(f"Generated {path} ({size}x{size}, {os.path.getsize(path)} bytes)")


if __name__ == "__main__":
    main()
