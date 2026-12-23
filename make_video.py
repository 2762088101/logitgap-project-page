"""Render the experiment summary with Matplotlib and an H.264-capable FFmpeg."""
import argparse
import csv
import json
from pathlib import Path
import subprocess
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parent
FPS = 15
MINT, AMBER, WHITE, SOFT, BG = "#8af4d6", "#f8bc75", "#f7fbfa", "#bdd1d7", "#0c1922"

def render(ffmpeg):
    with (ROOT / "metrics.csv").open(encoding="utf8") as f:
        rows = list(csv.DictReader(f))
    samples = json.loads((ROOT / "digits.js").read_text(encoding="utf8").split("=", 1)[1].strip()[:-1])["samples"]
    keys = ["Gap2", "Gap3", "Gap4", "Gap5", "Gap6", "MSP", "MaxLogit"]
    rates = np.array([[float(r["fpr95_pct"]) for r in rows if r["method"] == key] for key in keys])
    mean, sd = rates.mean(axis=1), rates.std(axis=1, ddof=1)
    fig = plt.figure(figsize=(12.8, 7.2), dpi=100, facecolor=BG)

    def text(x, y, s, size, color=WHITE, weight="normal", **kw):
        return fig.text(x, y, s, color=color, fontsize=size, weight=weight, **kw)

    text(.052, .919, "LOGITGAP    /    UCI HANDWRITTEN DIGITS", 13, MINT, "bold")
    text(.052, .824, "Which score rejects unfamiliar digits?", 29, WHITE, "bold")
    text(.052, .764, "False accepts at 95% ID recall    /    Lower is better    /    Mean ± 1 SD across five runs", 15, SOFT)
    ax = fig.add_axes([.19, .279, .72, .439], facecolor=BG)
    ax.set(xlim=(0, 60), ylim=(6.5, -.5))
    ax.set_xticks(range(0, 61, 10), [f"{n}%" for n in range(0, 61, 10)])
    ax.set_yticks(range(7), [f"Gap   N = {n}" for n in range(2, 7)] + ["Max softmax", "MaxLogit"])
    ax.tick_params(colors=SOFT, length=0, pad=10, labelsize=13)
    ax.spines[:].set_visible(False)
    ax.grid(axis="x", color="#26404a")
    bars = ax.barh(range(7), mean, height=.48, color=[MINT]*5+[AMBER]*2, zorder=2)
    errors = [ax.errorbar(m, i, xerr=s, capsize=5, color=WHITE, lw=2, zorder=3)
              for i, (m, s) in enumerate(zip(mean, sd))]
    labels = [ax.text(m+s+1, i, f"{m:.2f}%", va="center", fontsize=13,
                      color=WHITE, weight="bold") for i, (m, s) in enumerate(zip(mean, sd))]
    title = text(.052, .118, "", 18, MINT, "bold")
    body = text(.052, .057, "", 15)
    examples = []
    for i, label in enumerate([0, 2, 5, 6, 8, 9]):
        pic = next(d["pixels"] for d in samples if d["y"] == label)
        thumbnail = fig.add_axes([.065+.15*i, .375, .112, .2])
        thumbnail.imshow(np.array([int(c,17) for c in pic]).reshape(8,8),
                         cmap="gray", interpolation="nearest", vmin=0, vmax=16)
        thumbnail.set_axis_off()
        thumbnail.set_title(f"{'ID' if i<3 else 'OOD'}   {label}", pad=12,
                            fontsize=15, color=MINT if i<3 else AMBER)
        examples.append(thumbnail)
    scenes = [
        ("Train on digits 0–5", "A six-class network sees 2,297 training examples. Digits 6–9 appear only at test time."),
        ("Set a cutoff for each score", "Keep at least 95% of 1,083 familiar digits. Count how many of the 714 unseen digits pass."),
        ("Compare the number of logits", f"Mean false accepts fall from {mean[0]:.2f}% with two logits to {mean[4]:.2f}% with all six."),
        ("Check the baselines", f"MaxLogit has the lowest mean at {mean[6]:.2f}%. Its {mean[4]-mean[6]:.2f} point lead is small compared with seed variation.")
    ]
    command = [ffmpeg, "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba",
               "-s", "1280x720", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-crf", "18",
               "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(ROOT / "experiment.mp4")]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for frame in range(24*FPS):
            t = frame/FPS
            scene = min(3, int(t//6))
            title.set_text(scenes[scene][0])
            body.set_text(scenes[scene][1])
            ax.set_visible(scene > 0)
            for i, pic in enumerate(examples):
                pic.set_visible(scene == 0 and t >= .42*i)
            for i, start in enumerate([6.3, 12, 12.7, 13.4, 14.1, 18, 18.9]):
                fraction = np.clip((t-start)/.87, 0, 1)
                bars[i].set_width(mean[i]*(1-(1-fraction)**3))
                labels[i].set_visible(fraction == 1)
                for part in errors[i].get_children():
                    part.set_visible(fraction == 1)
            fig.canvas.draw()
            encoder.stdin.write(fig.canvas.buffer_rgba())
            if frame == 22*FPS:
                fig.savefig(ROOT / "poster.png")
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("FFmpeg encoding failed")
    plt.close(fig)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    render(parser.parse_args().ffmpeg)
