# ML-KEM 正确性：数值证书与实现分别复核

环境：Debian 13 x86-64、Python 3.12.16、Node.js 24.24.0；数值依赖 NumPy 2.4.6、gmpy2 2.3.1；互通为站点锁文件中的 @noble/post-quantum 0.7.1 与 kyber-py 1.2.0。

使用独立临时目录克隆作者仓库，脚本会覆盖临时副本的数值日志。站点依赖按仓库锁文件安装。以下命令从站点仓库根目录运行：

```sh
python3 -m venv /tmp/mlkem-check
/tmp/mlkem-check/bin/pip install numpy==2.4.6 gmpy2==2.3.1 kyber-py==1.2.0
npm ci
git clone https://github.com/dstehle/correctness_of_mlkem.git /tmp/mlkem-certificate
git -C /tmp/mlkem-certificate checkout 4acf73950cf4ca0d6055947e86bffa497bb01c20
/tmp/mlkem-check/bin/python research/experiments/2026-12-11/certificate.py /tmp/mlkem-certificate > /tmp/certificate.json
PYTHON=/tmp/mlkem-check/bin/python node research/experiments/2026-12-11/interop.mjs > /tmp/interop.jsonl
cmp /tmp/certificate.json research/experiments/2026-12-11/certificate.json
cmp /tmp/interop.jsonl research/experiments/2026-12-11/interop.jsonl
```

第一组重跑作者的数值代码，不是独立推导或 Lean 重放；比对四份标准输出和最终 JSON，对外记录文件哈希与六个指数。第二组各参数集 24 个公开测试夹具，逐字节对比 ek、dk、密文、共享密钥，并单独检查双向解封装；JSONL 只记录长度和判定，不含密钥材料。固定种子仅供测试，不能用于产品。没有使用 NIST 官方 ACVP 向量，也没有跑 Lean、异常输入、生产硬件、协议互通或性能。

[正式标准 FIPS 203](https://doi.org/10.6028/NIST.FIPS.203) · [预印本原文](https://opencryptology.org/2026/3104.pdf) · [作者固定版本](https://github.com/dstehle/correctness_of_mlkem/tree/4acf73950cf4ca0d6055947e86bffa497bb01c20)
