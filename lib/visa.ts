// Shared visa-check types and labels (plain module: safe to import from server and client components).
export type VisaDoc = { key: string; bn: string; en: string; weight?: number; types?: string[] };
export type VisaConfig = { countries: string[]; types: Record<string, VisaDoc[]>; extras?: Record<string, VisaDoc[]> };
export type Verdict = "strong" | "possible" | "needs_work";

export const VERDICT: Record<Verdict, { color: string; bn: string; en: string; tip: [string, string] }> = {
  strong: { color: "#10b981", bn: "ফাইল শক্তিশালী", en: "Strong file",
    tip: ["আপনার প্রোফাইল ভালো অবস্থায় আছে। বাকি ডকুমেন্ট জমা দিলেই প্রসেস শুরু করা যাবে।", "Your profile looks good. Submit the remaining documents and the process can start."] },
  possible: { color: "#f59e0b", bn: "সম্ভাবনা আছে", en: "Good chance",
    tip: ["কিছু ডকুমেন্ট ও তথ্য বাকি। এগুলো ঠিক করলে আপনার ফাইল শক্তিশালী হবে।", "A few documents and details are missing. Fix these and your file becomes strong."] },
  needs_work: { color: "#f43f5e", bn: "আরও প্রস্তুতি দরকার", en: "Needs more preparation",
    tip: ["এখনই আবেদন করলে ঝুঁকি বেশি। নিচের ডকুমেন্টগুলো প্রস্তুত করুন, আমাদের কাউন্সেলর সাহায্য করবে।", "Applying now is risky. Prepare the documents below — our counsellor will help."] },
};
export const VISA_TYPES: [string, string, string][] = [["work", "ওয়ার্ক ভিসা", "Work visa"], ["student", "স্টুডেন্ট ভিসা", "Student visa"], ["visit", "ভিজিট / ট্যুরিস্ট", "Visit / tourist"]];
