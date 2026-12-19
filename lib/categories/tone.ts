import type { CategoryTone } from "./constants";

export const categoryToneStyles: Record<
  CategoryTone,
  { dot: string; chip: string; line: string; soft: string }
> = {
  green: {
    dot: "bg-[#1d5c43]",
    chip: "border-[#d4e3d8] bg-[#e5f0e9] text-[#1d5c43]",
    line: "border-[#1d5c43]/20",
    soft: "bg-[#e5f0e9]",
  },
  blue: {
    dot: "bg-[#315f86]",
    chip: "border-[#d7e3ed] bg-[#e8f0f7] text-[#315f86]",
    line: "border-[#315f86]/20",
    soft: "bg-[#e8f0f7]",
  },
  rust: {
    dot: "bg-[#a14627]",
    chip: "border-[#ecd6c8] bg-[#f8ebe3] text-[#a14627]",
    line: "border-[#a14627]/20",
    soft: "bg-[#f8ebe3]",
  },
  ochre: {
    dot: "bg-[#8a6215]",
    chip: "border-[#eadfc5] bg-[#fbf2df] text-[#8a6215]",
    line: "border-[#8a6215]/20",
    soft: "bg-[#fbf2df]",
  },
  violet: {
    dot: "bg-[#665187]",
    chip: "border-[#ddd6e8] bg-[#f0ebf8] text-[#665187]",
    line: "border-[#665187]/20",
    soft: "bg-[#f0ebf8]",
  },
  slate: {
    dot: "bg-[#53625e]",
    chip: "border-[#d7dfdb] bg-[#eaf0ed] text-[#53625e]",
    line: "border-[#53625e]/20",
    soft: "bg-[#eaf0ed]",
  },
};
