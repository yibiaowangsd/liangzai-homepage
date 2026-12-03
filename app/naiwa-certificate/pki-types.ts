export const profiles = {
  classic: { label: "传统证书", algorithm: "ECDSA P-256 / SHA-256" },
  pq: { label: "抗量子证书", algorithm: "ML-DSA-65" },
} as const;
export type Profile = keyof typeof profiles;
export type IssueMode = Profile | "both" | "picture";
export type Credential = {
  facts: ReturnType<typeof import("./read-certificate.ts").readCertificate>;
  profile: Profile;
  rootPem: string;
  certificatePem: string;
  privateKeyPem: string;
  issuer: string;
  expires: string;
};
