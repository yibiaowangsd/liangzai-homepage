import * as asn1 from "asn1js";
import { AttributeTypeAndValue, CertificationRequest, RelativeDistinguishedNames } from "pkijs";
import type { Profile } from "./pki-types.ts";

export const signatureOid = { classic: "1.2.840.10045.4.3.2", pq: "2.16.840.1.101.3.4.3.18" };
export const ecPublicKey = "1.2.840.10045.2.1";
export const p256 = "1.2.840.10045.3.1.7";
export function pem(label: string, bytes: ArrayBuffer) {
  const b64 = btoa(String.fromCharCode(...new Uint8Array(bytes)));
  return `-----BEGIN ${label}-----\n${b64.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}

export function commonName(value: string) {
  return new RelativeDistinguishedNames({ typesAndValues: [
    new AttributeTypeAndValue({ type: "2.5.4.3", value: new asn1.Utf8String({ value }) }),
  ] });
}


export function readCsr(text: string) {
  if (typeof text !== "string" || text.length > 18000) throw new Error("申请文件过大或格式错误。");
  const match = /^-----BEGIN CERTIFICATE REQUEST-----\s+([A-Za-z0-9+/=\s]+)-----END CERTIFICATE REQUEST-----$/.exec(text.trim());
  if (!match) throw new Error("请提供一份 PEM 格式的 CERTIFICATE REQUEST 文件。");
  const der = Uint8Array.from(atob(match[1].replace(/\s/g, "")), c => c.charCodeAt(0));
  const decoded = asn1.fromBER(der);
  if (decoded.offset !== der.length) throw new Error("申请书编码无效。");
  const req = new CertificationRequest({ schema: decoded.result });
  const fields = req.subject.typesAndValues;
  const cn = fields[0]?.value;
  if (fields.length !== 1 || fields[0].type !== "2.5.4.3" ||
      !(cn instanceof asn1.Utf8String || cn instanceof asn1.PrintableString || cn instanceof asn1.BmpString))
    throw new Error("请在主体中只填写一个昵称（CN）。");
  const name = cn.valueBlock.value;
  if (!validName(name)) throw new Error("昵称须为 1 至 20 个可见字符，首尾请勿留空。");
  if (req.version !== 0 || req.attributes?.length) throw new Error("此签发模板仅接受无附加属性的昵称申请。");
  const alg = req.subjectPublicKeyInfo.algorithm;
  const profile: Profile = alg.algorithmId === ecPublicKey ? "classic" : "pq";
  const bits = req.subjectPublicKeyInfo.subjectPublicKey.valueBlock;
  const classic = alg.algorithmParams instanceof asn1.ObjectIdentifier && alg.algorithmParams.getValue() === p256 &&
    bits.valueHexView.length === 65 && bits.valueHexView[0] === 4;
  const pq = alg.algorithmId === signatureOid.pq && !alg.algorithmParams && bits.valueHexView.length === 1952;
  if (!(profile === "classic" ? classic : pq) || req.signatureAlgorithm.algorithmId !== signatureOid[profile] ||
      req.signatureAlgorithm.algorithmParams || bits.unusedBits || req.signatureValue.valueBlock.unusedBits)
    throw new Error("请选择 ECDSA P-256 / SHA-256 或 ML-DSA-65 签名申请。");
  // PKIjs leaves attributes undefined for both an omitted tag and an encoded empty SET.
  const info = decoded.result instanceof asn1.Sequence ? decoded.result.valueBlock.value[0] : undefined;
  const hasAttributesTag = info instanceof asn1.Sequence &&
    info.valueBlock.value.some(item => item.idBlock.tagClass === 3 && item.idBlock.tagNumber === 0);
  return { req, name, profile, der, hasAttributesTag };
}

export function validName(name: string) {
  return name === name.trim() && [...name].length >= 1 && [...name].length <= 20 &&
    !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(name);
}
