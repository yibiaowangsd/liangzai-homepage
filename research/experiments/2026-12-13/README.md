# QR-UOV：签验、裸公钥压缩和缓存字节账（2026-12-13）

Debian 13 x86-64、GCC 14.2.0、CMake 4.2.0、OpenSSL 3.5.10、Python 3.12、zlib 1.3.2。固定 liboqs 0.17.0，源码来自官方 GitHub 标签；这是薄构建，只启用 q=127 的 12 个 QR-UOV 标识。以下命令在与本 README 同一目录开始，使用支持 OpenSSL 3 的编译环境；不会连接任何 TLS 端点。

```sh
exp="$PWD"
work="$(mktemp -d)"
cd "$work"
curl -fL https://codeload.github.com/open-quantum-safe/liboqs/tar.gz/refs/tags/0.17.0 -o oqs.tgz
echo '1f80061524a1db057e18197492cb5dc7aeea6210d24050fb314e2c94c22e11e7  oqs.tgz' | sha256sum -c
tar -xzf oqs.tgz
ml=$(sed -n 's/^cmake_dependent_option(OQS_ENABLE_\(SIG_qruov_[135]q127L\(3\|10\)\(aes\|shake\)\) .*/\1/p' liboqs-0.17.0/.CMake/alg_support.cmake | paste -sd';')
cmake -S liboqs-0.17.0 -B build -DOQS_MINIMAL_BUILD="$ml" -DOQS_BUILD_ONLY_LIB=ON -DCMAKE_BUILD_TYPE=Release -DOQS_USE_OPENSSL=ON
cmake --build build -j 6
gcc -O2 -Wall -Wextra "$exp/probe.c" -Ibuild/include build/lib/liboqs.a -lcrypto -lpthread -o probe
python3 "$exp/run.py" ./probe liboqs-0.17.0/docs/algorithms/sig/qruov.yml > first.json
python3 "$exp/run.py" ./probe liboqs-0.17.0/docs/algorithms/sig/qruov.yml > second.json
```

每轮有 12 × 4 次新密钥操作。C 夹具检查原文签验和不同消息拒绝，只把这次临时公钥写给 Python；Python 核对提交尺寸公式、标记的库长度和实际长度，压缩裸公钥，再核对解压字节，退出时删除临时公钥。两轮的尺寸记录完全一致；随机公钥、密钥、签名不留存，其他环境的压缩长度不承诺相同。最后三个模型条目的 miss_tie 是比例非百分数，数字不来自网络观测。没有 TLS、ASN.1、标准向量、时延或侧信道测试。
