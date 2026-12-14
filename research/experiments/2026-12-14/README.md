# SMTP STARTTLS：首包份额与接收端选组

Debian 13 x86-64、GCC 14.2.0、OpenSSL 3.5.10、Python 3.12.16。在本目录运行：

```sh
openssl version
python3 run.py > local.jsonl
cmp local.jsonl results.jsonl
```

需可编译、链接 OpenSSL 3.5.10 的头文件和 libssl/libcrypto；先确认链接库与 CLI 版本一致。脚本生成临时自签名 P-256 证书，只连接随机分配的回环端口。Python 驱动问候和 STARTTLS，两个 C 进程在原 TCP 套接字上完成真实 TLS 1.3。TLS 成功后只收发加密 EHLO/250，不生成、不传输邮件。回调解析 ClientHello 的握手消息长度、组列表和份额，并区分 HRR 与最终 ServerHello；客户端成功才记录已协商组。每格四次；另完整重跑一次，两个 32 行 JSONL 一致。原始密钥、证书及报文字节不记录，端口、随机数和运行时间不进入对照。
