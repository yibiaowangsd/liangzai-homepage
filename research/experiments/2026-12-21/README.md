# TLS 1.3 信道绑定与票据恢复

Debian 13.7 x86-64，OpenSSL 库与头文件 3.5.10，使用进程内 BIO pair。
本测试生成专用自签名 P-256 身份，客户端固定信任这张证书并核对 localhost。
不监听端口，不接触第三方。以下命令从本目录运行，需要支持混合组的 OpenSSL 3.5 和 C 编译器：

```sh
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
openssl version
pkg-config --modversion openssl
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -days 1 -subj /CN=localhost -addext subjectAltName=DNS:localhost \
  -keyout "$d/key.pem" -out "$d/cert.pem"
cc -Wall -Wextra -Werror exporter.c $(pkg-config --cflags --libs openssl) -o "$d/exporter"
"$d/exporter" "$d/cert.pem" "$d/key.pem" > "$d/results.csv" &&
  diff -u results.csv "$d/results.csv"
```

每组前一连接握手后读到票据，第二条连接显式使用该票据，
第三条新连接不提交票据；每个分组重复 10 次。ServerHello 回调在
客户端读取入站握手消息，实验只覆盖没有 HelloRetryRequest 的路径。
CSV 只存布尔比较和公开协议字段，不输出导出值、票据或密钥。
