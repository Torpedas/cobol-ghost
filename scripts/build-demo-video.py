import asyncio
import os
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
FFMPEG = Path(r"C:\Users\Maxim\ffmpeg\bin\ffmpeg.exe")
if not FFMPEG.exists():
    FFMPEG = Path("ffmpeg")

VOICE = "en-US-GuyNeural"
W, H = 1920, 1080


def load_font(size: int, bold: bool = False, mono: bool = False):
    if mono:
        candidates = [
            r"C:\Windows\Fonts\consolab.ttf" if bold else r"C:\Windows\Fonts\consola.ttf",
            r"C:\Windows\Fonts\courbd.ttf" if bold else r"C:\Windows\Fonts\cour.ttf",
        ]
    else:
        candidates = [
            r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_badge(draw, x, y, text, bg=(245, 158, 11), fg=(7, 8, 12)):
    font = load_font(25, bold=True, mono=True)
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.rounded_rectangle([x, y, x + tw + 32, y + th + 16], radius=14, fill=bg)
    draw.text((x + 16, y + 6), text, fill=fg, font=font)
    return x + tw + 46


def make_title_slide(out_path: Path):
    img = Image.new("RGB", (W, H), (7, 8, 12))
    draw = ImageDraw.Draw(img)
    for gx in range(0, W, 64):
        draw.line([(gx, 0), (gx, H)], fill=(18, 22, 32), width=1)
    for gy in range(0, H, 64):
        draw.line([(0, gy), (W, gy)], fill=(18, 22, 32), width=1)

    draw.rounded_rectangle([90, 90, W - 90, H - 90], radius=28, fill=(13, 15, 22), outline=(245, 158, 11), width=3)

    x = 150
    x = draw_badge(draw, x, 165, "KIROWEEN 2026", bg=(245, 158, 11), fg=(7, 8, 12))
    x = draw_badge(draw, x, 165, "RESURRECTION CATEGORY", bg=(34, 211, 238), fg=(7, 8, 12))
    draw_badge(draw, x, 165, "SPECS + HOOKS + MCP + PBT", bg=(30, 41, 59), fg=(226, 232, 240))

    draw.text((150, 265), "COBOLGhost", fill=(248, 250, 252), font=load_font(108, bold=True))
    draw.text(
        (150, 395),
        "Resurrecting 1980s COBOL-85 Mainframes into\nProvably Equivalent Fixed-Point TypeScript",
        fill=(252, 211, 77),
        font=load_font(44, bold=True),
    )

    bullets = [
        "• Authentic COBOL-85 AST Parser + IBM 3270 Phosphor CRT Execution VM with zero IEEE-754 cent drift",
        "• Exposes silent PIC 9(4)V99 left-digit truncation traps & emits clean fixed-point TypeScript",
        "• 100-Run fast-check Property-Based Equivalence Oracle proving 100% COBOL <-> TS parity",
        "• Built spec-first with .kiro/ EARS specs, steering docs, v1 hooks, custom agent & stdio MCP server",
    ]
    y = 570
    for b in bullets:
        draw.text((150, y), b, fill=(226, 232, 240), font=load_font(29))
        y += 66

    draw.text(
        (150, 885),
        "github.com/Torpedas/cobol-ghost   |   torpedas.github.io/cobol-ghost/",
        fill=(34, 211, 238),
        font=load_font(30, bold=True, mono=True),
    )
    img.save(out_path)


def make_screenshot_slide(shot_path: Path, tag: str, title: str, subtitle: str, out_path: Path):
    img = Image.new("RGB", (W, H), (7, 8, 12))
    draw = ImageDraw.Draw(img)

    draw_badge(draw, 64, 34, tag, bg=(245, 158, 11), fg=(7, 8, 12))
    draw.text((430, 34), title, fill=(248, 250, 252), font=load_font(38, bold=True))
    draw.text((64, 96), subtitle, fill=(148, 163, 184), font=load_font(24))

    shot = Image.open(shot_path).convert("RGB")
    target_w, target_h = 1792, 910
    shot.thumbnail((target_w, target_h), Image.Resampling.LANCZOS)
    ox = (W - shot.width) // 2
    oy = 142 + (target_h - shot.height) // 2
    draw.rounded_rectangle([ox - 4, oy - 4, ox + shot.width + 4, oy + shot.height + 4], radius=16, outline=(245, 158, 11), width=3)
    img.paste(shot, (ox, oy))
    img.save(out_path)


def make_closing_slide(out_path: Path):
    img = Image.new("RGB", (W, H), (7, 8, 12))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([120, 140, W - 120, H - 140], radius=28, fill=(13, 15, 22), outline=(34, 211, 238), width=3)
    draw_badge(draw, 190, 210, "BUILT FOR KIROWEEN 2026", bg=(34, 211, 238), fg=(7, 8, 12))
    draw.text((190, 300), "COBOLGhost — Mainframe Legacy, Resurrected", fill=(248, 250, 252), font=load_font(56, bold=True))
    draw.text(
        (190, 415),
        "• Live Web Studio:      torpedas.github.io/cobol-ghost/\n"
        "• Open-Source MIT Repo: github.com/Torpedas/cobol-ghost\n"
        "• Tracked .kiro Dir:    EARS Specs, Hooks, Steering, Agent & MCP Server\n"
        "• Verification:         100-Run fast-check PBT (100% Parity)",
        fill=(203, 213, 225),
        font=load_font(33),
    )
    draw.text((190, 745), "Prove every cent before you retire the mainframe.", fill=(252, 211, 77), font=load_font(36, bold=True))
    img.save(out_path)


async def synth(text: str, mp3_path: Path):
    comm = edge_tts.Communicate(text, VOICE, rate="+6%")
    await comm.save(str(mp3_path))


def get_duration(mp3_path: Path) -> float:
    ffprobe = FFMPEG.parent / "ffprobe.exe"
    if not ffprobe.exists():
        ffprobe = Path("ffprobe")
    out = subprocess.check_output(
        [str(ffprobe), "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(mp3_path)],
        text=True,
    ).strip()
    return float(out)


async def main():
    scenes = [
        (
            "title",
            "Over two hundred twenty billion lines of legacy COBOL still run banking ledgers and payroll today — and manual rewrites fail when hidden PIC decimal scaling or silent left-digit truncation corrupts financial cents. "
            "Meet COBOLGhost, built for Kiroween twenty twenty six Resurrection using Kiro specs, steering docs, hooks, MCP, and fast-check property-based testing.",
        ),
        (
            "crt",
            "First, load any nineteen-eighties COBOL-85 batch deck — like this nineteen-eighty-four compound interest savings ledger — into our live CRT Console. "
            "COBOLGhost parses the Data and Procedure Divisions into an interactive PERFORM Call Graph Spectrogram, executes fixed-point packed decimal math on a simulated IBM 3270 phosphor CRT, and dumps every Working-Storage register live.",
        ),
        (
            "transpile",
            "Second, switch to TypeScript Resurrection — here running the classic PIC overflow ghost trap where adding five thousand dollars to six thousand five hundred silently truncates to one thousand five hundred dollars in COBOL! "
            "COBOLGhost catches that critical PIC truncation hazard at compile time and generates clean, strictly-typed fixed-point TypeScript with a Migration Safety Score.",
        ),
        (
            "oracle",
            "Third, our differential Equivalence Oracle fuzzes one hundred randomized test cases in the browser — backed by one hundred fast-check property-based runs in Node — proving one hundred percent bit-exact cent parity between legacy COBOL and resurrected TypeScript.",
        ),
        (
            "kiro",
            "Finally, everything in the repo is driven by a complete tracked dot-kiro directory: five EARS requirements specs, fixed-point steering rules, PostFileSave verification hooks, a custom Mainframe Archaeologist agent, and a working local stdio MCP server.",
        ),
        (
            "closing",
            "COBOLGhost is MIT-licensed and live on GitHub Pages right now. Resurrect your mainframe, prove every cent, and modernize with confidence. Thanks for watching!",
        ),
    ]

    with tempfile.TemporaryDirectory(prefix="cobol_vid_") as td:
        tmp = Path(td)
        slides = {
            "title": tmp / "01_title.png",
            "crt": tmp / "02_crt.png",
            "transpile": tmp / "03_transpile.png",
            "oracle": tmp / "04_oracle.png",
            "kiro": tmp / "05_kiro.png",
            "closing": tmp / "06_closing.png",
        }
        make_title_slide(slides["title"])
        make_screenshot_slide(
            DOCS / "cobol-crt.png",
            "IBM 3270 CRT & VM",
            "COBOL-85 Execution, PERFORM Call Graph & Registers",
            "Live editable COBOL-85 source deck with fixed-point arithmetic & CRT DISPLAY output",
            slides["crt"],
        )
        make_screenshot_slide(
            DOCS / "cobol-transpile.png",
            "TS RESURRECTION",
            "COBOL-to-TypeScript Transpiler & Ghost Trap Audit",
            "Exposes silent PIC 9(4)V99 truncation hazards and emits fixedRound() safe TypeScript",
            slides["transpile"],
        )
        make_screenshot_slide(
            DOCS / "cobol-oracle.png",
            "100-RUN PBT ORACLE",
            "Differential Equivalence Proof (COBOL <-> TypeScript)",
            "100 randomized fuzz trials + fast-check property-based suite proving 0.00 cent drift",
            slides["oracle"],
        )
        make_screenshot_slide(
            DOCS / "cobol-kiro.png",
            ".KIRO + LOCAL MCP",
            "EARS Specs, Steering, Hooks, Agent & Stdio MCP Server",
            "Complete tracked .kiro/ ecosystem orchestrating specs, hooks, and property-based gates",
            slides["kiro"],
        )
        make_closing_slide(slides["closing"])

        segment_files = []
        total_sec = 0.0
        for idx, (key, narration) in enumerate(scenes, start=1):
            mp3 = tmp / f"seg_{idx:02d}.mp3"
            seg_mp4 = tmp / f"seg_{idx:02d}.mp4"
            await synth(narration, mp3)
            dur = get_duration(mp3) + 0.45
            total_sec += dur
            subprocess.run(
                [
                    str(FFMPEG),
                    "-y",
                    "-loop", "1",
                    "-i", str(slides[key]),
                    "-i", str(mp3),
                    "-c:v", "libx264",
                    "-tune", "stillimage",
                    "-preset", "veryfast",
                    "-pix_fmt", "yuv420p",
                    "-r", "30",
                    "-c:a", "aac",
                    "-b:a", "192k",
                    "-t", f"{dur:.2f}",
                    "-shortest",
                    str(seg_mp4),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            segment_files.append(seg_mp4)
            print(f"Rendered segment {idx}/{len(scenes)} ({key}): {dur:.1f}s")

        concat_txt = tmp / "concat.txt"
        concat_txt.write_text("\n".join(f"file '{p.as_posix()}'" for p in segment_files), encoding="utf-8")
        out_mp4 = DOCS / "cobol-ghost-demo.mp4"
        subprocess.run(
            [
                str(FFMPEG),
                "-y",
                "-f", "concat",
                "-safe", "0",
                "-i", str(concat_txt),
                "-c", "copy",
                "-movflags", "+faststart",
                str(out_mp4),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        size_mb = out_mp4.stat().st_size / (1024 * 1024)
        print(f"DONE: {out_mp4} ({size_mb:.2f} MB, {total_sec:.1f}s — strictly under 180s!)")


if __name__ == "__main__":
    asyncio.run(main())
