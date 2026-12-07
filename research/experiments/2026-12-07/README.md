# Java SSH 的 ML-KEM 能力与实际协商
只在本机回环跑独立 OpenSSH 客户端与 Apache MINA SSHD 服务端。不连接真实服务器、不启动真实 shell、不读取用户 SSH 配置；实验生成一次性 ECDSA 测试密钥，目录在脚本退出时清理。
## 依赖和运行
环境：Debian 13 x86-64，OpenSSH_10.0p2 Debian-7+deb13u4。服务端运行时为 Eclipse Temurin 27.0.1.1+4 和 Debian OpenJDK 21.0.13.1+2-1-deb13u1-Debian。用带 javac 的 JDK 27（实验实际用 OpenJDK 28 EA+26-2195 的 javac，以 --release 21 编译 KEM 对照，--release 17 编译 SSH 探针）。
```bash
set -e
mkdir -p deps
base=https://repo.maven.apache.org/maven2
for v in 2.15.0 2.19.0 3.0.0-M2; do
  for a in sshd-common sshd-core; do
    curl -fLsS "$base/org/apache/sshd/$a/$v/$a-$v.jar" -o "deps/$a-$v.jar"
  done
done
for v in 1.80 1.84; do
  for a in bcprov bcpkix bcutil; do
    curl -fLsS "$base/org/bouncycastle/$a-jdk18on/$v/$a-jdk18on-$v.jar" -o "deps/$a-$v.jar"
  done
done
curl -fLsS "$base/org/slf4j/slf4j-api/1.7.36/slf4j-api-1.7.36.jar" -o deps/slf4j-1.7.36.jar
sha256sum -c SHA256SUMS
javac --release 17 -cp deps/sshd-core-2.15.0.jar:deps/sshd-common-2.15.0.jar SshProbe.java
javac --release 21 KemServiceCheck.java
/path/to/temurin27/bin/java -cp . KemServiceCheck
/path/to/debian21/bin/java -cp . KemServiceCheck
bash run.sh /path/to/temurin27/bin/java /path/to/debian21/bin/java
```
哈希固定本次下载的具体字节，不代替供应链签名验证。run.sh 对 9 个用例各启动 3 次新 JVM，记录并断言客户端选中的 KEX、服务端 KeyEstablished、ECDSA 主机身份、用户认证事件和固定标记；拒绝分支要求无共同 KEX、退出 255、没有用户认证或标记。类加载位仅为线索，不代表该次握手执行了封装。
## 多版本 JAR 检查
用 unzip -Z1 查看 sshd-common-3.0.0-M2.jar，基础 JceKEM.class 和 META-INF/versions/24/ 下的替换版同时存在。基础源码的 isSupported 返回 false；用新版 javap --multi-release 24 检查 JceKEM 及 JceKEM\$KEMWrapper\$Server，可见 javax.crypto.KEM.getInstance 与 newEncapsulator/encapsulate。JCA 对照是独立 API 往返，不是 SSH 内部事件。
