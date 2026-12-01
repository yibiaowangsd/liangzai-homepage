const portraits = [
  ["nai-ying", "奶瀛"],
  ["nai-ke", "奶轲"],
  ["nai-shi", "奶诗"],
  ["nai-lin", "奶琳"],
  ["nai-bo", "奶博"],
  ["nai-jing", "奶静"],
  ["nai-biao", "奶彪"],
  ["nai-feng", "奶峰", 586],
  ["nai-ning", "奶宁"],
  ["nai-chen", "奶晨", 549, "?v=garden"],
] as const;

export const familyMembers = [
  { id: "naiwa", name: "奶蛙", image: "/assets/naiwa/stand.webp", width: 760, height: 1140 },
  ...portraits.map(([id, name, height = 550, version = ""]) => ({
    id, name, image: `/assets/milk-family/${id}.webp${version}`, width: 440, height,
  })),
] as const;

export type FamilyMemberId = (typeof familyMembers)[number]["id"];

export const familyMemberPath = (id: FamilyMemberId) => `/milk-family/${id}`;
