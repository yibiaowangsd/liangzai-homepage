# age 混合收件人与随机读取

Go 1.25.5；Debian 13 linux/amd64；age v1.3.0。使用临时自动生成的身份，没有写出任何密钥、密文或明文。每组先全量串行解密逐字节检查，再用记录调用数和实际返回字节数的内存 ReaderAt 执行固定读取序列。

```sh
go mod verify
go run . > /tmp/age-range.csv
diff -u results.csv /tmp/age-range.csv
```

对照：单 X25519 vs 单 MLKEM768-X25519，各 8 块，最后一块分别为 1 KiB 和 64 KiB。阶段开销为增量；构造阶段的首读受实现预读影响。读至末尾时接受返回全部所求字节并同时返回 io.EOF；不接受短读。计数是 ReaderAt 返回给库的字节，不是网络请求、磁盘 I/O、耗时或独立互操作数据。
