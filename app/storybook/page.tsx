import type { Metadata } from "next";
import { pageIndex } from "./reading";
import StoryBook from "./StoryBook";

export const metadata: Metadata = {
  title: "星际漫游 量子星守护者",
  description: "一个睡前故事：翻开绘本，和量仔、奶龙（也就是奶蛙）一起迎战 Shor 大魔王。",
};

export default async function StorybookPage({ searchParams }: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const initial = pageIndex((await searchParams).page);
  return <StoryBook key={initial} initial={initial} />;
}
