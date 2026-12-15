import { ObjectIdentifier } from "asn1js";
import type { readCsr } from "./csr.ts";
import type { DocumentField } from "./DocumentMap";
import { profiles } from "./pki-types.ts";

export function csrFields({ req, profile, name, hasAttributesTag }: ReturnType<typeof readCsr>) {
  const spki = req.subjectPublicKeyInfo;
  const key = spki.subjectPublicKey.valueBlock.valueHexView;
  const signature = req.signatureValue.valueBlock.valueHexView;
  const alg = profiles[profile].algorithm;
  const param = spki.algorithm.algorithmParams;
  const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return {
    info: { label: "申请正文", path: "certificationRequestInfo", value: req.tbsView.length + " 字节", hex: hex(req.tbsView),
      help: "你用自己的私钥签的是这一段正文的 DER 字节。正文包含版本、主体、公钥信息和属性。CA 收到后，用申请书内的公钥验证签名。" },
    version: { label: "申请版本", path: "certificationRequestInfo.version", value: "v1 · 编码值 " + req.version,
      help: "PKCS#10 第 1 版把版本编码为整数 0。签发后 X.509 证书会有独立的版本字段。" },
    subject: { label: "申请人", path: "certificationRequestInfo.subject.commonName", value: name,
      help: "主体使用可分辨名称（DN）表示。这份昵称申请只填写通用名 CN，CA 核验通过后将它写入持有人证书。" },
    algorithm: { label: "申请人公钥算法", path: "certificationRequestInfo.subjectPKInfo.algorithm",
      value: spki.algorithm.algorithmId + (param instanceof ObjectIdentifier ? " · 曲线 " + param.getValue() : ""),
      preview: profile === "classic" ? "EC · P-256" : "ML-DSA-65",
      help: "算法标识符说明如何读取公钥。P-256 的标识还带有曲线参数。ML-DSA-65 的算法编号直接指明参数集。" },
    key: { label: "申请人公钥", path: "certificationRequestInfo.subjectPKInfo.subjectPublicKey", value: key.length + " 字节", hex: hex(key),
      help: "CA 用这把公钥验证申请签名，确认你持有对应私钥，再将公钥写入证书。" },
    attributes: { label: "申请属性", path: "certificationRequestInfo.attributes [0]", value: hasAttributesTag ? (req.attributes?.length ?? 0) + " 项" : "文件中未编码",
      help: "属性集合可以携带扩展请求，比如申请一个备用名称。本实验只接受空属性或省略属性的申请。证书的有效期和密钥用途由 CA 填写。" },
    sigAlgorithm: { label: "申请签名算法", path: "signatureAlgorithm", value: alg + " · " + req.signatureAlgorithm.algorithmId, preview: alg,
      help: "这是申请人给正文签名时采用的算法。CA 据此选择验签算法，用申请人的公钥核验签名。" },
    sig: { label: "申请人签名", path: "signature", value: signature.length + " 字节", hex: hex(signature),
      help: "这是申请人对正文生成的签名值。改动昵称或公钥后，原签名就无法通过核验。证书上的另一份签名由 CA 生成。" },
  } satisfies Record<string, DocumentField>;
}
