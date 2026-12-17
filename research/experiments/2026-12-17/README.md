# X-Wing -11 / RFC 10024 离线对照

只使用草案附录 C 中的三组公开定值种子，不读写业务密钥。不使用这些固定种子生成实际密钥。本实验是向量与接口对照，未发起 TLS 或 HPKE 握手，也不测性能或侧信道。

## 复现

环境：Debian 13 x86-64；Go 1.27.5（依赖由 go.mod、go.sum 固定）；Python 3.12.16，kyber-py 1.2.0 和 cryptography 50.0.0。下载规范与依赖后，执行本身离线。

```sh
curl --fail --silent --show-error --location \
  https://www.ietf.org/archive/id/draft-connolly-cfrg-xwing-kem-11.txt -o draft.txt
printf '%s  %s\n' 1353f61f0d706199d86b6802eab83cabbb5195b2d99fb35bca20f5e4f83db786 draft.txt |
  sha256sum --check -
python3 extract.py draft.txt > vectors.json
go mod download
GOPROXY=off go run . vectors.json > go-results.txt
python3 -m venv .venv
.venv/bin/python -m pip install kyber-py==1.2.0 cryptography==50.0.0
.venv/bin/python verify.py vectors.json > py-results.txt
grep '^tls_ikm_sha256=' go-results.txt > go-ikm.txt
grep '^tls_ikm_sha256=' py-results.txt > py-ikm.txt
diff -u go-ikm.txt py-ikm.txt
```

Go 检查 CIRCL 的完整公钥、封装密文、共享秘密和对规范密文的解封装；组合器复核使用 Go 标准库 SHA3 与 X25519 以及 CIRCL 的 ML-KEM 组件接口。Python 使用不同的 ML-KEM 和 X25519 实现重构相同的正向向量，并核对共享秘密。两端输出的 SHA-256 只是对应公开测试输入的比较指纹，**不是 TLS 密钥调度步骤**。Go 组合对照只改标签位置、去掉标签或交换两份秘密的输入次序。这些结果不能证明异常输入处理等价或某一方案安全性更高。

CIRCL v1.6.3 源码头自述实现 -05。本试验只确认它与 -11 附录 C 的三组正向向量逐字节相符。参考输出见 results.txt。
