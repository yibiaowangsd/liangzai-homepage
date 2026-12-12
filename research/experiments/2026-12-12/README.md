# PostgreSQL 18.7：混合组与数据库监控的证据对照

## 环境与复现

Debian 13 x86-64、GCC 14.2.0、OpenSSL 3.5.10（2026-12-01）、Python 3.12；服务端、psql 与 libpq 均由同一套 PostgreSQL 18.7（2026-11-12）源码构建。ldd 确认 psql 链接本次构建的 libpq，双方使用系统的 libssl.so.3 和 libcrypto.so.3。所用源压缩包在 PostgreSQL 官方发布站，SHA-256 为 `441dfae4280cae3e0425e5f876f80559fb0731c140f1aae22b3e5a54d0411bfd`。

在隔离的开发机准备 C 编译工具、GNU make、Perl、Bison、M4、Flex、OpenSSL 3.5.10（含开发文件）、Python；以非 root 运行。以下命令不要用于现有数据库：

```sh
curl -fSLO https://ftp.postgresql.org/pub/source/v18.7/postgresql-18.7.tar.bz2
printf '%s  %s\n' 441dfae4280cae3e0425e5f876f80559fb0731c140f1aae22b3e5a54d0411bfd postgresql-18.7.tar.bz2 | sha256sum -c -
tar -xf postgresql-18.7.tar.bz2
cd postgresql-18.7
./configure --prefix="$PWD/pq-fixture" --with-ssl=openssl --without-icu --without-readline --without-zlib
make -j4
make install
cd ..
python3 run.py --bindir "$PWD/postgresql-18.7/pq-fixture/bin" > replay.jsonl
cmp results.jsonl replay.jsonl
```

须允许本地 IPv4 回环 TCP；不需要 Unix socket、DNS 或远程数据库。脚本启动并停止自己的临时数据库，以隔离的临时测试 CA 签发两天有效的 ECDSA P-256 证书。临时库的数据库角色使用 trust，仅为消除实验变量，不能照搬到生产。代理仅转发 TCP；不终止 TLS、不解密、不把原始记录写盘。脚本从 TLS 记录识别最终 ServerHello，不把 HRR 当成组协商完成。保留的只有组号、长度、客户端退出状态、是否明确因主机名不符被拒，以及本次会话视图字段与无害 SQL 常量。

## 判读

- 一共 24 行，6 格，每格 4 次。成功的 16 行都是 `t|TLSv1.3|TLS_AES_128_GCM_SHA256|128|42`。用错名的 8 次 verify-full 都拒绝，未形成 SQL 结果，但仍可观察最终 ServerHello。
- 正确名的 8 个 verify-full 会话同时提供选组、主机名验证及 SQL 结果。错名的 8 个 verify-ca 会话只证明链校验与 SQL 通过，不证明主机名已验证。
- 不用于解读线上连接、第三方网络、未知构建或经过 TLS 终止的连接池。不测性能、恢复、算法安全、PKI 合规、失败率或 PostgreSQL 其它版本。
