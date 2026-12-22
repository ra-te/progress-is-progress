"""Generate a minimalist dark-and-green multi-resolution Windows .ico app icon."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


def _lerp_color(
    c1: tuple[int, int, int], c2: tuple[int, int, int], t: float
) -> tuple[int, int, int]:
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
    steps = 32
    for i in range(steps, 0, -1):
        frac = i / steps
        r = radius * frac
        alpha = int(max_alpha * ((1.0 - frac) ** 2.0))
        if alpha <= 0:
            continue
        draw.ellipse(
            (cx - r, cy - r, cx + r, cy + r),
            fill=(color[0], color[1], color[2], alpha),
        )
    return layer.filter(ImageFilter.GaussianBlur(radius=size * 0.04))


def render_master_icon(size: int = 1024) -> Image.Image:
    """Render a clean, understated dark-obsidian & lime-green squircle icon."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))

    margin = int(size * 0.06)
    corner = int(size * 0.23)
    box = (margin, margin, size - margin, size - margin)

    # Squircle clip mask
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=corner, fill=255)

    # 1. Clean deep dark obsidian base
    base = Image.new("RGBA", (size, size), (11, 13, 15, 255))

    # 2. Subtle dark-green ambient depth (strictly green + dark)
    glow_top = _draw_radial_glow(
        size, (size * 0.34, size * 0.26), size * 0.56, (108, 225, 1), 62
    )
    glow_center = _draw_radial_glow(
        size, (size * 0.58, size * 0.62), size * 0.52, (175, 255, 102), 38
    )
    base = Image.alpha_composite(base, glow_top)
    base = Image.alpha_composite(base, glow_center)

    # 3. Clean outer dark-green hairline border
    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rdraw = ImageDraw.Draw(rim)
    rdraw.rounded_rectangle(
        box,
        radius=corner,
        outline=(175, 255, 102, 74),
        width=max(3, size // 96),
    )
    base = Image.alpha_composite(base, rim)

    # 4. Crisp minimalist geometric checkmark in Greens palette (#D4FFAD -> #AFFF66 -> #8AFF1F)
    p1 = (size * 0.28, size * 0.53)
    p2 = (size * 0.44, size * 0.69)
    p3 = (size * 0.74, size * 0.35)
    stroke = int(size * 0.10)

    # Subtle green halo behind checkmark
    halo = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    hdraw = ImageDraw.Draw(halo)
    hdraw.line([p1, p2, p3], fill=(138, 255, 31, 95), width=stroke + int(size * 0.025), joint="curve")
    for pt in (p1, p2, p3):
        r = (stroke + int(size * 0.025)) / 2
        hdraw.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=(138, 255, 31, 95))
    halo = halo.filter(ImageFilter.GaussianBlur(radius=size * 0.03))
    base = Image.alpha_composite(base, halo)

    # Checkmark alpha mask
    check_mask = Image.new("L", (size, size), 0)
    cmdraw = ImageDraw.Draw(check_mask)
    cmdraw.line([p1, p2, p3], fill=255, width=stroke, joint="curve")
    for pt in (p1, p2, p3):
        r = stroke / 2
        cmdraw.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=255)

    # Smooth Greens-only gradient (#D4FFAD -> #AFFF66 -> #8AFF1F)
    grad = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = grad.load()
    c_start = (212, 255, 173)  # #D4FFAD
    c_mid = (175, 255, 102)    # #AFFF66
    c_end = (138, 255, 31)     # #8AFF1F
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
    print(f"Generated dark-and-green icon: {ico_path}")


if __name__ == "__main__":
    main()
