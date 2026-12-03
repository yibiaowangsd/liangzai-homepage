export const profiles = {
  classic: { label: "传统证书", algorithm: "ECDSA P-256 / SHA-256" },
  pq: { label: "抗量子证书", algorithm: "ML-DSA-65" },
} as const;
export type Profile = keyof typeof profiles;
export type Credential = {
  facts: ReturnType<typeof import("./read-certificate.ts").readCertificate>;
  profile: Profile;
  rootPem: string;
  certificatePem: string;
  issuer: string;
  expires: string;
};

export type Receipt = {
  id: string;
  status: "issued";
  issuedAt: string;
  certificates: { profile: Profile; rootPem: string; certificatePem: string }[];
};
export type Prepared = { profile: Profile; csr: string; name: string; privateKeyPem?: string };
