"""Generate the custom multi-resolution Windows .ico app icon in the user's palette."""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


def _lerp_color(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(round(c1[0] + (c2[0] - c1[0]) * t)),
        int(round(c1[1] + (c2[1] - c1[1]) * t)),
        int(round(c1[2] + (c2[2] - c1[2]) * t)),
    )


def _draw_radial_glow(
    size: int,
    center: tuple[float, float],
    radius: float,
    color: tuple[int, int, int],
    max_alpha: int,
) -> Image.Image:
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    cx, cy = center
    steps = 36
    for i in range(steps, 0, -1):
        frac = i / steps
        r = radius * frac
        alpha = int(max_alpha * ((1.0 - frac) ** 1.8))
        if alpha <= 0:
            continue
        draw.ellipse(
            (cx - r, cy - r, cx + r, cy + r),
            fill=(color[0], color[1], color[2], alpha),
        )
    return layer.filter(ImageFilter.GaussianBlur(radius=size * 0.045))


def render_master_icon(size: int = 1024) -> Image.Image:
    """Render a crisp 1024x1024 glassmorphic geometric squircle icon."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))

    margin = int(size * 0.06)
    corner = int(size * 0.23)
    box = (margin, margin, size - margin, size - margin)

    # Squircle mask
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=corner, fill=255)

    # 1. Deep obsidian base
    base = Image.new("RGBA", (size, size), (10, 12, 22, 255))

    # 2. Luminous aurora glows using exact user palette colors
    glow_cyan = _draw_radial_glow(size, (size * 0.25, size * 0.24), size * 0.56, (1, 220, 225), 165)
    glow_purple = _draw_radial_glow(size, (size * 0.78, size * 0.78), size * 0.58, (148, 31, 255), 185)
    glow_lime = _draw_radial_glow(size, (size * 0.76, size * 0.24), size * 0.44, (175, 255, 102), 130)

    for glow in (glow_cyan, glow_purple, glow_lime):
        base = Image.alpha_composite(base, glow)

    # 3. Frosted inner glass card overlay
    glass = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glass)
    inner_margin = int(size * 0.125)
    inner_corner = int(size * 0.175)
    inner_box = (inner_margin, inner_margin, size - inner_margin, size - inner_margin)
    gdraw.rounded_rectangle(
        inner_box,
        radius=inner_corner,
        fill=(18, 22, 38, 128),
        outline=(255, 255, 255, 56),
        width=max(2, size // 128),
    )

    # Subtle diagonal specular sheen at top-left
    sheen = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(sheen)
    sdraw.polygon(
        [
            (margin, margin),
            (int(size * 0.72), margin),
            (margin, int(size * 0.56)),
        ],
        fill=(255, 255, 255, 22),
    )
    sheen = sheen.filter(ImageFilter.GaussianBlur(radius=size * 0.03))
    base = Image.alpha_composite(base, sheen)
    base = Image.alpha_composite(base, glass)

    # 4. Outer luminous rim border
    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rdraw = ImageDraw.Draw(rim)
    rdraw.rounded_rectangle(
        box,
        radius=corner,
        outline=(102, 252, 255, 110),
        width=max(3, size // 85),
    )
    base = Image.alpha_composite(base, rim)

    # 5. Bold layered geometric checkmark (Cyan -> Mint -> Lime gradient + Purple depth shadow)
    p1 = (size * 0.28, size * 0.53)
    p2 = (size * 0.44, size * 0.69)
    p3 = (size * 0.74, size * 0.34)
    stroke = int(size * 0.105)

    # Soft purple shadow glow behind checkmark
    shadow_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    shdraw = ImageDraw.Draw(shadow_layer)
    offset = int(size * 0.03)
    sp1 = (p1[0], p1[1] + offset)
    sp2 = (p2[0], p2[1] + offset)
    sp3 = (p3[0], p3[1] + offset)
    shdraw.line([sp1, sp2, sp3], fill=(182, 102, 255, 195), width=stroke, joint="curve")
    for pt in (sp1, sp2, sp3):
        r = stroke / 2
        shdraw.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=(182, 102, 255, 195))
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=size * 0.032))
    base = Image.alpha_composite(base, shadow_layer)

    # Checkmark mask for smooth gradient fill
    check_mask = Image.new("L", (size, size), 0)
    cmdraw = ImageDraw.Draw(check_mask)
    cmdraw.line([p1, p2, p3], fill=255, width=stroke, joint="curve")
    for pt in (p1, p2, p3):
        r = stroke / 2
        cmdraw.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=255)

    # Diagonal gradient matching GradBlueGreen (#66FCFF -> #C9FFEE -> #AFFF66)
    grad = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = grad.load()
    c_start = (102, 252, 255)   # #66FCFF
    c_mid = (201, 255, 238)     # #C9FFEE
    c_end = (175, 255, 102)     # #AFFF66
    x_min, x_max = int(size * 0.22), int(size * 0.80)
    span = max(1, x_max - x_min)
    for y in range(int(size * 0.26), int(size * 0.78)):
        for x in range(x_min, x_max):
            t = (x - x_min) / span
            if t < 0.5:
                rgb = _lerp_color(c_start, c_mid, t * 2.0)
            else:
                rgb = _lerp_color(c_mid, c_end, (t - 0.5) * 2.0)
            px[x, y] = (rgb[0], rgb[1], rgb[2], 255)

    check_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    check_layer.paste(grad, (0, 0), check_mask)
    base = Image.alpha_composite(base, check_layer)

    # Apply final squircle clip mask
    canvas.paste(base, (0, 0), mask)
    return canvas


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    assets_dir = repo_root / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)
    ico_path = assets_dir / "app.ico"
    png_path = assets_dir / "app-icon-256.png"

    master = render_master_icon(1024)
    sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    master.save(ico_path, format="ICO", sizes=sizes)
    master.resize((256, 256), Image.Resampling.LANCZOS).save(png_path, format="PNG")
    print(f"Generated icon: {ico_path} and preview: {png_path}")


if __name__ == "__main__":
    main()
