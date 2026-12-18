
# LogitGap 论文解读

课程 Project Page。论文为 Liang 等的 *Revisiting Logit Distributions for Reliable Out-of-Distribution Detection*（NeurIPS 2025 主会）。

- 直接打开 index.html 即可查看。交互采用本地原生 JavaScript。
- 页面可放到 GitHub Pages 的发布分支根目录。保持 ZIP 解包后的文件同级。
- 交互图由 lab.js 从三组公开写明的构造向量生成。N 为 2 到 6，阈值使用 S_N ≥ λ 的接受方向。
- 演示计算无需 GPU。原论文表 1 的对照指标独立列出，页面显示出处。
- 以 Node.js 执行 node check.cjs 可运行纯函数边界、公式和逆序检查。

[论文](https://papers.neurips.cc/paper_files/paper/2025/hash/1ddb4c2ff63e01d8d72e57c5cf2f1b90-Abstract-Conference.html)  
[作者代码](https://github.com/GIT-LJc/LogitGap)


