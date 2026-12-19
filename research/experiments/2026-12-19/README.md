# ML-DSA 中间 CA 轮换：完整 TLS 1.3 回环对照

环境：Debian 13.7 x86-64、Python 3.12.16、OpenSSL 3.5.10，GNU stdbuf。仅监听 127.0.0.1。
从仓库根目录运行：

```sh
python3 research/experiments/2026-12-19/run.py > /tmp/ca-rotation.csv
diff -u research/experiments/2026-12-19/results.csv /tmp/ca-rotation.csv
```

脚本生成临时 ML-DSA-44 根、同名不同钥的中间 CA A/B 和由 B 签发的叶证书；无 AIA，不启用 partial_chain 或系统信任库。临时目录退出时清理；发布只含代码和计数，不含密钥、证书或完整 trace。离线控制确认 B 单独不能取代根。每次重启服务端、新建客户端、关闭票据，分别仅允许 X25519 或 X25519MLKEM768。每轮 12 次、两轮重新生成身份，CSV 一致。测试失败会返回非零。

`certificate_message` 是客户端 OpenSSL -msg 在 TLS 记录解密后看到的完整 Certificate 握手消息大小，包含 4 字节消息头，不含 TLS 记录、TCP、EAP 开销。`client_observed_certificate_verify=0` 表示客户端 trace 在失败前未解析到该消息，不表示服务端一定没发。`verified_http=1` 同时要求验证通过、连接成功和 HTTP 200 回应；0 不是软失败。`verify_code` 为该客户端的核验状态，20 找不到签发者、62 主机名不匹配。ServerHello 组号从最终 key_share 扩展独立读取。未测 EAP、EST、TLCP、部署或时延。
