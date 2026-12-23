# LogitGap · An interactive paper guide

Open **index.html** in a current browser. Keep all files together. The page runs offline without a build step. Only the external references need an internet connection.

This course project explains [Liang et al., NeurIPS 2025](https://papers.neurips.cc/paper_files/paper/2025/hash/1ddb4c2ff63e01d8d72e57c5cf2f1b90-Abstract-Conference.html). It builds on the [original course demo](https://github.com/2762088101/logitgap-project-page). See the [authors’ implementation](https://github.com/GIT-LJc/LogitGap) for their benchmark code.

## What to inspect

- The walkthrough, ranking lab and proxy selector use constructed examples. In the lab, set the threshold to 6.3 and choose **Show reversal**. At N = 6, only B passes. Try switching the proxy to see the selected N move from 3 to 6.
- The new digits study compares maximum logit, maximum softmax probability and five fixed choices of N on the same trained networks. The explorer scores all 1,797 test inputs from the first run. An ID acceptance describes the detector’s decision, regardless of whether the classifier chose the correct digit.
- The final table reports the authors’ CLIP results from Table 1. The small CPU experiment tests scoring rules on a different model and dataset. It does not evaluate the full adaptive selection procedure.

## Reproduce the results

Use Python 3.10+ and NumPy (tested with 2.4.4). Run the following commands from this folder.

```sh
python -m pip install numpy
python experiment.py
node check.cjs
```

The script downloads the UCI archive and verifies its SHA-256 digest. To use a local copy, run `python experiment.py --archive digits.zip`. The script overwrites `metrics.csv` and `digits.js`. Small numerical differences can arise across numerical libraries. The tests require Node.js and no npm packages.

Training uses only digits 0–5 from the original training split. Each of five seeds trains a 64–64–6 ReLU network for 40 epochs. Every scorer uses the same six logits for each test image within a seed. We use the highest cutoff retaining at least 95% of ID test samples and count ties as accepted. This is an ROC evaluation point. A deployed detector needs a separate calibration set. The results table reports the mean and sample standard deviation across seeds. AUROC counts ties as half.

To regenerate the silent 24-second video and poster, install Matplotlib and an FFmpeg build with libx264, then run `python make_video.py`. Use `--ffmpeg PATH` to specify an executable. The written discussion in the page refers to the bundled results.

## Data credit

E. Alpaydin and C. Kaynak (1998). [Optical Recognition of Handwritten Digits](https://doi.org/10.24432/C50P49), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The test grids were encoded as 64 base-17 intensity values per sample and paired with our classifier outputs. The video includes examples from the test split.
