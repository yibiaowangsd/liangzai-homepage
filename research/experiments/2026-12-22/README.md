# TLS 混合协商与证书签名三分法

实验环境：Debian 13.7 x86-64、OpenSSL 3.5.10、Python 3.12。
从仓库根目录运行，需要 C 编译器、pkg-config、OpenSSL 命令及头文件：

```sh
python3 research/experiments/2026-12-22/run.py | diff -u research/experiments/2026-12-22/results.csv -
```

脚本自生成五套实验 CA 和叶子密钥，在临时目录编译并运行探针，不监听网络。
客户端固定信任指定根并核对名称。消息回调只记录 ServerHello 及成功握手中的
CertificateVerify 标识，不是抓取 TCP 流量。证书 OID 取自成功验证的叶子；
错误名称行不输出证书 OID 或 CertificateVerify，不表示服务端一定没有发送后者。
固定 P-256 曲线由生成参数确定；SPKI 中 id-ecPublicKey 的 OID 本身不标识曲线。
数据不保存任何私钥，不是复合证书合规或 FIPS 测试。
