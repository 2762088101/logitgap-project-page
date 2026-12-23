"""Reproduce the six-class UCI digits experiment. Requires Python 3.10+ and NumPy."""
import argparse
import csv
import hashlib
import io
import json
import urllib.request
import zipfile
from pathlib import Path

import numpy as np

URL = "https://archive.ics.uci.edu/static/public/80/optical+recognition+of+handwritten+digits.zip"
SHA256 = "0d7b054fea010270e9b3f06411c654c5e59547732ad626381980baffe0a23fb0"
HERE = Path(__file__).resolve().parent

def dataset(path):
    if path:
        raw = path.read_bytes()
    else:
        with urllib.request.urlopen(URL, timeout=60) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise ValueError("Unexpected UCI archive. Check the source before reproducing.")
    with zipfile.ZipFile(io.BytesIO(raw)) as data:
        train, test = [np.loadtxt(data.open("optdigits." + split), delimiter=",", dtype=int)
                       for split in ("tra", "tes")]
    return train[train[:, -1] < 6], test

def fit(train, test, seed):
    """64-64-6 MLP with ReLU and minibatch cross-entropy gradient descent."""
    rng = np.random.default_rng(seed)
    x, y = train[:, :-1] / 16, np.eye(6)[train[:, -1]]
    w1 = rng.normal(0, np.sqrt(2 / 64), (64, 64))
    w2 = rng.normal(0, np.sqrt(2 / 64), (64, 6))
    b1, b2 = np.zeros(64), np.zeros(6)
    for epoch in range(40):
        order = rng.permutation(len(x))
        for start in range(0, len(x), 64):
            idx = order[start:start + 64]
            h = np.maximum(0, x[idx] @ w1 + b1)
            z = h @ w2 + b2
            exp = np.exp(z - z.max(axis=1, keepdims=True))
            dz = (exp / exp.sum(axis=1, keepdims=True) - y[idx]) / len(idx)
            dh = (dz @ w2.T) * (h > 0)
            rate = 0.1 if epoch < 30 else 0.03
            w2 -= rate * h.T @ dz
            b2 -= rate * dz.sum(axis=0)
            w1 -= rate * x[idx].T @ dh
            b1 -= rate * dh.sum(axis=0)
    return np.maximum(0, (test[:, :-1] / 16) @ w1 + b1) @ w2 + b2

def measures(score, known):
    """ID is positive. Use the highest cutoff accepting at least 95% of test ID."""
    pos, neg = np.sort(score[known]), np.sort(score[~known])
    cut = pos[len(pos) // 20]
    left = np.searchsorted(neg, pos, "left")
    right = np.searchsorted(neg, pos, "right")
    auc = np.mean((left + right) / (2 * len(neg)))
    return [float(x) for x in (cut, 100 * (pos >= cut).mean(), 100 * (neg >= cut).mean(), 100 * auc)]

def run(path):
    train, test = dataset(path)
    known = test[:, -1] < 6
    rows = []
    for seed in range(5):
        z = fit(train, test, seed)
        ranked = np.sort(z, axis=1)[:, ::-1]
        scores = {"MaxLogit": ranked[:, 0],
                  "MSP": 1 / np.exp(z - ranked[:, :1]).sum(axis=1)}
        for n in range(2, 7):
            scores[f"Gap{n}"] = ranked[:, 0] - ranked[:, 1:n].mean(axis=1)
        acc = 100 * np.mean(z[known].argmax(axis=1) == test[known, -1])
        for name, score in scores.items():
            rows.append([seed, name, float(acc), *measures(score, known)])
        if seed == 0:
            # Store all six logits, not just a curated set of examples.
            draws = [{"y": int(row[-1]), "z": logits.tolist(),
                      "pixels": "".join("0123456789abcdefg"[v] for v in row[:-1])}
                     for row, logits in zip(test, z)]
    results = {"train": len(train), "runs": rows, "samples": draws}
    (HERE / "digits.js").write_text("const digitsRun = " + json.dumps(
        results, separators=(",", ":")) + ";\n", encoding="utf-8")
    with (HERE / "metrics.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["seed", "method", "id_accuracy_pct", "threshold",
                         "id_recall_pct", "fpr95_pct", "auroc_pct"])
        writer.writerows(rows)
    print(f"Train: {len(train)}, test ID: {known.sum()}, test OOD: {(~known).sum()}")
    for name in scores:
        values = np.array([row[2:] for row in rows if row[1] == name])
        print(name, "accuracy / threshold / recall / FPR95 / AUROC",
              values.mean(axis=0).round(3), "SD", values.std(axis=0, ddof=1).round(3))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="Use a local UCI zip instead of downloading.")
    run(parser.parse_args().archive)
