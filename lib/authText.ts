// Copy for sign-in / sign-up / portal screens (bn default, en).
const bn = {
  registerTitle: "আপনার এজেন্সি রেজিস্টার করুন", registerSub: "এক মিনিটে নিজের ব্র্যান্ডের পোর্টাল। ১৪ দিন ফ্রি, কার্ড লাগবে না।",
  loginTitle: "আবার স্বাগতম", loginSub: "আপনার ওয়ার্কস্পেসে লগইন করুন।",
  agencyName: "এজেন্সির নাম", portalAddress: "পোর্টালের ঠিকানা", fullName: "আপনার নাম", phone: "মোবাইল নম্বর",
  email: "ইমেইল", password: "পাসওয়ার্ড", passwordHint: "কমপক্ষে ৮ অক্ষর", agree: "আমি শর্তাবলি, গোপনীয়তা ও ব্যবহার নীতিতে সম্মত",
  create: "পোর্টাল তৈরি করুন", creating: "তৈরি হচ্ছে…", signin: "লগইন", signingIn: "লগইন হচ্ছে…",
  haveAccount: "আগে থেকেই অ্যাকাউন্ট আছে?", noAccount: "অ্যাকাউন্ট নেই?", registerLink: "ফ্রি রেজিস্টার করুন", loginLink: "লগইন করুন",
  available: "পাওয়া যাচ্ছে", checking: "দেখা হচ্ছে…", taken: "এই ঠিকানা নেওয়া হয়েছে", reserved: "এই ঠিকানা সংরক্ষিত", format: "শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন", length: "৩–৩০ অক্ষর", tryThese: "এগুলো চেষ্টা করুন:",
  weak: "দুর্বল", ok: "চলবে", strong: "শক্তিশালী",
  pickWorkspace: "ওয়ার্কস্পেস বেছে নিন", noWorkspace: "এই অ্যাকাউন্টে কোনো এজেন্সি নেই।",
  errors: { invalid: "ইমেইল বা পাসওয়ার্ড ঠিক নেই।", exists: "এই ইমেইলে আগেই অ্যাকাউন্ট আছে — লগইন করুন।", confirm: "ইমেইলে পাঠানো লিংকে ক্লিক করে অ্যাকাউন্ট নিশ্চিত করুন, তারপর লগইন করুন।", slug: "পোর্টালের ঠিকানা ঠিক করুন।", agree: "শর্তাবলিতে সম্মতি দিন।", generic: "কিছু একটা ভুল হয়েছে, আবার চেষ্টা করুন।", short: "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।" },
  perks: ["নিজের লোগো ও রঙে পোর্টাল", "সিআরএম, ভিসা ফাইল, পেমেন্ট — এক জায়গায়", "বাংলা ও ইংরেজি, মোবাইলে অ্যাপের মতো"],
  // portal
  portalLogin: "লগইন করুন", portalSignup: "অ্যাকাউন্ট খুলুন", portalSignupSub: "আপনার আবেদন ট্র্যাক করতে অ্যাকাউন্ট খুলুন।", newHere: "নতুন?", forgot: "পাসওয়ার্ড ভুলে গেছেন?",
  resetSent: "পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে।", noAccess: "এই পোর্টালে আপনার অ্যাক্সেস নেই", noAccessSub: "অন্য অ্যাকাউন্টে লগইন করুন, অথবা এই এজেন্সির ক্লায়েন্ট হিসেবে যোগ দিন।", joinAsClient: "ক্লায়েন্ট হিসেবে যোগ দিন", signOut: "লগআউট",
};
const en: typeof bn = {
  registerTitle: "Register your agency", registerSub: "Your own branded portal in a minute. 14 days free, no card needed.",
  loginTitle: "Welcome back", loginSub: "Sign in to your workspace.",
  agencyName: "Agency name", portalAddress: "Portal address", fullName: "Your name", phone: "Mobile number",
  email: "Email", password: "Password", passwordHint: "At least 8 characters", agree: "I agree to the Terms, Privacy Policy and Acceptable Use Policy",
  create: "Create my portal", creating: "Creating…", signin: "Sign in", signingIn: "Signing in…",
  haveAccount: "Already have an account?", noAccount: "No account yet?", registerLink: "Register free", loginLink: "Sign in",
  available: "Available", checking: "Checking…", taken: "That address is taken", reserved: "That address is reserved", format: "Use lowercase letters, numbers and hyphens", length: "3–30 characters", tryThese: "Try one of these:",
  weak: "Weak", ok: "Okay", strong: "Strong",
  pickWorkspace: "Choose a workspace", noWorkspace: "This account doesn't belong to an agency yet.",
  errors: { invalid: "Wrong email or password.", exists: "An account with this email already exists — sign in instead.", confirm: "Confirm your account from the link we emailed you, then sign in.", slug: "Fix the portal address first.", agree: "Please accept the terms.", generic: "Something went wrong. Please try again.", short: "Password must be at least 8 characters." },
  perks: ["A portal in your own logo and colours", "CRM, visa files and payments in one place", "Bangla & English, works like an app on phones"],
  portalLogin: "Sign in", portalSignup: "Create account", portalSignupSub: "Create an account to track your application.", newHere: "New here?", forgot: "Forgot password?",
  resetSent: "We emailed you a password reset link.", noAccess: "You don't have access to this portal", noAccessSub: "Sign in with another account, or join this agency as a client.", joinAsClient: "Join as a client", signOut: "Sign out",
};
export const authText = { bn, en };
export type AuthText = typeof bn;
export const getAuthText = (l: string) => (l === "en" ? en : bn);
