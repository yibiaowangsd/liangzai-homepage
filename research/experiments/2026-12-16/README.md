# CMS：一份密文，两条独立解密路径

需要 JDK 21 或以上，以及 Bouncy Castle Java 1.87 的 bcprov-jdk18on、bcutil-jdk18on、bcpkix-jdk18on。将三个已校验的 JAR 放在一个目录，在此目录运行：

```sh
BC_DIR=/absolute/path/to/verified-bc-jars
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
javac --release 21 -cp "$BC_DIR/*" -d "$out" CmsRecipientPaths.java
java -cp "$out:$BC_DIR/*" CmsRecipientPaths > "$out/run1.txt"
java -cp "$out:$BC_DIR/*" CmsRecipientPaths > "$out/run2.txt"
diff -u "$out/run1.txt" "$out/run2.txt"
cat "$out/run1.txt"
```

文章实验的 JAR SHA-256（不要把这些摘要当作厂商签名）：

- bcprov：12d2d3dd82a9ec15e92ec7c7943ee64f6097c6dc12c07e984f1693b77565b9aa
- bcutil：af46dd381553fdc466cd0c18f8bf2144c7dbcb7337eee3e16cab15e96613ddf0
- bcpkix：a44be2660d72ed88673372b8cc2d53a25a5aaf27122fb803ed93f07147536aa1

每轮用 6 对新生成的 RSA-2048 与 ML-KEM-768 密钥，每组产生三种 CMS 封套，校验四次单钥路径。另有一个用库默认 KDF 的对照。用临时公钥标识符，不使用证书链；实验不收发邮件、不输出密钥/密文、不测性能。results.txt 是两轮相同的长度及断言状态，不是固定随机值的字节向量。实验运行于 Debian 13 x86-64 的 OpenJDK 21.0.13.1，编译使用 javac --release 21。
