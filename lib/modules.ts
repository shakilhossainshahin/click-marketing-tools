// One registry drives every portal module: list, search, add, edit, delete, inline status changes.
// Pure data, so both server pages and the client table can import it.

export type L = [string, string]; // [bn, en]
export type FieldType = "text" | "tel" | "email" | "number" | "money" | "date" | "datetime" | "textarea" | "select" | "ref" | "file";
export type Field = {
  key: string; label: L; type: FieldType; required?: boolean;
  options?: { value: string; label: L }[];           // select
  ref?: { table: string; label: string; filter?: Record<string, unknown> }; // ref -> other table
  list?: boolean;          // show as a column
  inline?: boolean;        // editable straight from the list (select only)
  form?: boolean;          // show in the add/edit form (default true)
  wide?: boolean;
};
export type ModuleDef = {
  key: string; table: string; title: L; subtitle: L; icon: string;
  select: string; order: string; fields: Field[]; primary: string; secondary?: string[];
  readOnly?: boolean; noDelete?: boolean; actions?: ("convert_lead" | "open_file")[]; empty: L;
};

const o = (v: string, bn: string, en: string) => ({ value: v, label: [bn, en] as L });
export const STAGES = [o("enquiry", "জিজ্ঞাসা", "Enquiry"), o("documents", "ডকুমেন্ট", "Documents"), o("medical", "মেডিকেল", "Medical"), o("submitted", "জমা", "Submitted"),
  o("visa", "ভিসা", "Visa"), o("ticket", "টিকেট", "Ticket"), o("departed", "ফ্লাইট", "Departed"), o("completed", "সম্পন্ন", "Completed"), o("cancelled", "বাতিল", "Cancelled")];
const SERVICE = [o("work", "ওয়ার্ক", "Work"), o("student", "স্টুডেন্ট", "Student"), o("visit", "ভিজিট", "Visit"), o("residence", "রেসিডেন্স", "Residence"), o("ticketing", "টিকেটিং", "Ticketing"), o("other", "অন্যান্য", "Other")];
const LEAD_STATUS = [o("new", "নতুন", "New"), o("contacted", "যোগাযোগ হয়েছে", "Contacted"), o("qualified", "যোগ্য", "Qualified"), o("converted", "ক্লায়েন্ট হয়েছে", "Converted"), o("lost", "হারানো", "Lost")];
const METHOD = [o("cash", "ক্যাশ", "Cash"), o("bkash", "বিকাশ", "bKash"), o("nagad", "নগদ", "Nagad"), o("rocket", "রকেট", "Rocket"), o("bank", "ব্যাংক", "Bank"), o("card", "কার্ড", "Card"), o("other", "অন্যান্য", "Other")];
const DOC_TYPE = [o("passport", "পাসপোর্ট", "Passport"), o("photo", "ছবি", "Photo"), o("nid", "এনআইডি", "NID"), o("medical", "মেডিকেল", "Medical"), o("police_clearance", "পুলিশ ক্লিয়ারেন্স", "Police clearance"),
  o("offer_letter", "অফার লেটার", "Offer letter"), o("visa_copy", "ভিসা কপি", "Visa copy"), o("ticket", "টিকেট", "Ticket"), o("other", "অন্যান্য", "Other")];
const DOC_STATUS = [o("requested", "চাওয়া হয়েছে", "Requested"), o("uploaded", "আপলোড হয়েছে", "Uploaded"), o("verified", "যাচাইকৃত", "Verified"), o("rejected", "বাতিল", "Rejected")];
const PRIORITY = [o("low", "কম", "Low"), o("normal", "সাধারণ", "Normal"), o("high", "জরুরি", "High"), o("urgent", "অতি জরুরি", "Urgent")];
const TASK = [o("todo", "করতে হবে", "To do"), o("doing", "চলছে", "Doing"), o("done", "শেষ", "Done")];
const BOOKING = [o("hold", "হোল্ড", "Hold"), o("issued", "ইস্যু", "Issued"), o("cancelled", "বাতিল", "Cancelled"), o("refunded", "রিফান্ড", "Refunded")];
const COMM_TYPE = [o("percent", "শতাংশ (%)", "Percent (%)"), o("fixed", "নির্দিষ্ট টাকা", "Fixed amount")];
const COMM_STATUS = [o("pending", "বাকি", "Pending"), o("approved", "অনুমোদিত", "Approved"), o("paid", "পরিশোধিত", "Paid"), o("cancelled", "বাতিল", "Cancelled")];

const CLIENT_REF = { table: "clients", label: "full_name" };
const FILE_REF = { table: "applications", label: "file_no" };
const AGENT_REF = { table: "sub_agents", label: "name" };

export const MODULES: Record<string, ModuleDef> = {
  leads: { key: "leads", table: "crm_leads", title: ["লিড", "Leads"], subtitle: ["সম্ভাব্য ক্লায়েন্ট, এক জায়গায়", "Every enquiry in one place"], icon: "inbox",
    select: "*, sub_agents(name)", order: "created_at", primary: "full_name", secondary: ["phone", "interested_country"], actions: ["convert_lead"],
    empty: ["এখনো কোনো লিড নেই", "No leads yet"],
    fields: [
      { key: "full_name", label: ["নাম", "Name"], type: "text", required: true, list: true },
      { key: "phone", label: ["ফোন", "Phone"], type: "tel", list: true },
      { key: "email", label: ["ইমেইল", "Email"], type: "email" },
      { key: "interested_country", label: ["আগ্রহী দেশ", "Country"], type: "text", list: true },
      { key: "service_line", label: ["সার্ভিস", "Service"], type: "select", options: SERVICE, list: true },
      { key: "status", label: ["অবস্থা", "Status"], type: "select", options: LEAD_STATUS, list: true, inline: true },
      { key: "source", label: ["সোর্স", "Source"], type: "text" },
      { key: "sub_agent_id", label: ["সাব-এজেন্ট", "Sub-agent"], type: "ref", ref: AGENT_REF },
      { key: "next_follow_up_at", label: ["পরের ফলো-আপ", "Next follow-up"], type: "date", list: true },
      { key: "notes", label: ["নোট", "Notes"], type: "textarea", wide: true },
    ] },
  clients: { key: "clients", table: "clients", title: ["ক্লায়েন্ট", "Clients"], subtitle: ["সব ক্লায়েন্টের প্রোফাইল ও পাসপোর্ট", "Client profiles and passports"], icon: "users",
    select: "*, sub_agents(name)", order: "created_at", primary: "full_name", secondary: ["phone", "passport_no"], empty: ["এখনো কোনো ক্লায়েন্ট নেই", "No clients yet"],
    fields: [
      { key: "full_name", label: ["নাম", "Name"], type: "text", required: true, list: true },
      { key: "phone", label: ["ফোন", "Phone"], type: "tel", list: true },
      { key: "email", label: ["ইমেইল", "Email"], type: "email" },
      { key: "passport_no", label: ["পাসপোর্ট নং", "Passport no."], type: "text", list: true },
      { key: "passport_expiry", label: ["পাসপোর্টের মেয়াদ", "Passport expiry"], type: "date", list: true },
      { key: "date_of_birth", label: ["জন্ম তারিখ", "Date of birth"], type: "date" },
      { key: "nationality", label: ["জাতীয়তা", "Nationality"], type: "text" },
      { key: "sub_agent_id", label: ["সাব-এজেন্ট", "Sub-agent"], type: "ref", ref: AGENT_REF, list: true },
      { key: "address", label: ["ঠিকানা", "Address"], type: "textarea", wide: true },
    ] },
  files: { key: "files", table: "applications", title: ["ভিসা ফাইল", "Visa files"], subtitle: ["প্রতিটি ফাইলের ধাপ, ফি ও অগ্রগতি", "Every file's stage, fees and progress"], icon: "file-text",
    select: "*, clients(full_name), sub_agents(name)", order: "updated_at", primary: "file_no", secondary: ["destination_country", "visa_type"], empty: ["এখনো কোনো ফাইল নেই", "No files yet"],
    fields: [
      { key: "file_no", label: ["ফাইল নং", "File no."], type: "text", form: false, list: true },
      { key: "client_id", label: ["ক্লায়েন্ট", "Client"], type: "ref", ref: CLIENT_REF, required: true, list: true },
      { key: "destination_country", label: ["দেশ", "Country"], type: "text", required: true, list: true },
      { key: "visa_type", label: ["ভিসার ধরন", "Visa type"], type: "text" },
      { key: "service_line", label: ["সার্ভিস", "Service"], type: "select", options: SERVICE },
      { key: "stage", label: ["ধাপ", "Stage"], type: "select", options: STAGES, list: true, inline: true },
      { key: "employer", label: ["নিয়োগকর্তা", "Employer"], type: "text" },
      { key: "total_fee", label: ["মোট ফি", "Total fee"], type: "money", list: true },
      { key: "sub_agent_id", label: ["সাব-এজেন্ট", "Sub-agent"], type: "ref", ref: AGENT_REF },
      { key: "expected_departure", label: ["সম্ভাব্য ফ্লাইট", "Expected departure"], type: "date" },
      { key: "notes", label: ["নোট", "Notes"], type: "textarea", wide: true },
    ] },
  documents: { key: "documents", table: "client_documents", title: ["ডকুমেন্ট", "Documents"], subtitle: ["চাওয়া, আপলোড ও যাচাই", "Request, upload and verify"], icon: "folder",
    select: "*, clients(full_name), applications(file_no)", order: "created_at", primary: "doc_type", secondary: [], empty: ["কোনো ডকুমেন্ট নেই", "No documents yet"],
    fields: [
      { key: "client_id", label: ["ক্লায়েন্ট", "Client"], type: "ref", ref: CLIENT_REF, required: true, list: true },
      { key: "application_id", label: ["ফাইল", "File"], type: "ref", ref: FILE_REF },
      { key: "doc_type", label: ["ধরন", "Type"], type: "select", options: DOC_TYPE, required: true, list: true },
      { key: "status", label: ["অবস্থা", "Status"], type: "select", options: DOC_STATUS, list: true, inline: true },
      { key: "file_path", label: ["ফাইল", "File"], type: "file", list: true },
      { key: "expires_at", label: ["মেয়াদ", "Expires"], type: "date" },
      { key: "note", label: ["নোট", "Note"], type: "textarea", wide: true },
    ] },
  payments: { key: "payments", table: "client_payments", title: ["পেমেন্ট", "Payments"], subtitle: ["আদায় — হিসাবে স্বয়ংক্রিয়ভাবে যোগ হয়", "Collections — posted to accounts automatically"], icon: "wallet",
    select: "*, clients(full_name), applications(file_no)", order: "paid_at", primary: "amount", noDelete: false, empty: ["এখনো কোনো পেমেন্ট নেই", "No payments yet"],
    fields: [
      { key: "client_id", label: ["ক্লায়েন্ট", "Client"], type: "ref", ref: CLIENT_REF, required: true, list: true },
      { key: "application_id", label: ["ফাইল", "File"], type: "ref", ref: FILE_REF, list: true },
      { key: "amount", label: ["টাকা", "Amount"], type: "money", required: true, list: true },
      { key: "method", label: ["মাধ্যম", "Method"], type: "select", options: METHOD, list: true },
      { key: "reference", label: ["রেফারেন্স / TrxID", "Reference / TrxID"], type: "text", list: true },
      { key: "paid_at", label: ["তারিখ", "Date"], type: "date", list: true },
      { key: "note", label: ["নোট", "Note"], type: "textarea", wide: true },
    ] },
  tickets: { key: "tickets", table: "flight_bookings", title: ["টিকেট", "Tickets"], subtitle: ["ফ্লাইট বুকিং ও পিএনআর", "Flight bookings and PNRs"], icon: "plane",
    select: "*, clients(full_name)", order: "created_at", primary: "pnr", empty: ["কোনো বুকিং নেই", "No bookings yet"],
    fields: [
      { key: "client_id", label: ["ক্লায়েন্ট", "Client"], type: "ref", ref: CLIENT_REF, list: true },
      { key: "pnr", label: ["পিএনআর", "PNR"], type: "text", list: true },
      { key: "airline", label: ["এয়ারলাইন", "Airline"], type: "text", list: true },
      { key: "from_airport", label: ["থেকে", "From"], type: "text", list: true },
      { key: "to_airport", label: ["গন্তব্য", "To"], type: "text", list: true },
      { key: "depart_at", label: ["ফ্লাইটের তারিখ", "Departure"], type: "date", list: true },
      { key: "fare", label: ["ভাড়া", "Fare"], type: "money", list: true },
      { key: "status", label: ["অবস্থা", "Status"], type: "select", options: BOOKING, list: true, inline: true },
    ] },
  "sub-agents": { key: "sub-agents", table: "sub_agents", title: ["সাব-এজেন্ট", "Sub-agents"], subtitle: ["বি২বি পার্টনার ও কমিশন রেট", "B2B partners and commission rates"], icon: "network",
    select: "*", order: "created_at", primary: "name", secondary: ["company", "phone"], empty: ["কোনো সাব-এজেন্ট নেই", "No sub-agents yet"],
    fields: [
      { key: "name", label: ["নাম", "Name"], type: "text", required: true, list: true },
      { key: "company", label: ["প্রতিষ্ঠান", "Company"], type: "text", list: true },
      { key: "phone", label: ["ফোন", "Phone"], type: "tel", list: true },
      { key: "email", label: ["ইমেইল", "Email"], type: "email" },
      { key: "commission_type", label: ["কমিশনের ধরন", "Commission type"], type: "select", options: COMM_TYPE, list: true },
      { key: "commission_value", label: ["কমিশন (% বা টাকা)", "Commission (% or amount)"], type: "number", list: true },
      { key: "address", label: ["ঠিকানা", "Address"], type: "textarea", wide: true },
    ] },
  commissions: { key: "commissions", table: "commissions", title: ["কমিশন", "Commissions"], subtitle: ["ফাইল শেষ হলে স্বয়ংক্রিয়ভাবে তৈরি হয়", "Created automatically when a file completes"], icon: "percent",
    select: "*, sub_agents(name), applications(file_no)", order: "created_at", primary: "amount", empty: ["এখনো কোনো কমিশন নেই", "No commissions yet"],
    fields: [
      { key: "sub_agent_id", label: ["সাব-এজেন্ট", "Sub-agent"], type: "ref", ref: AGENT_REF, required: true, list: true },
      { key: "application_id", label: ["ফাইল", "File"], type: "ref", ref: FILE_REF, list: true },
      { key: "amount", label: ["টাকা", "Amount"], type: "money", list: true },
      { key: "status", label: ["অবস্থা", "Status"], type: "select", options: COMM_STATUS, list: true, inline: true },
    ] },
  tasks: { key: "tasks", table: "tasks", title: ["টাস্ক", "Tasks"], subtitle: ["টিমের কাজ ও ডেডলাইন", "Team to-dos and deadlines"], icon: "check-square",
    select: "*", order: "created_at", primary: "title", empty: ["কোনো টাস্ক নেই", "No tasks yet"],
    fields: [
      { key: "title", label: ["কাজ", "Task"], type: "text", required: true, list: true, wide: true },
      { key: "due_at", label: ["ডেডলাইন", "Due"], type: "date", list: true },
      { key: "priority", label: ["গুরুত্ব", "Priority"], type: "select", options: PRIORITY, list: true },
      { key: "status", label: ["অবস্থা", "Status"], type: "select", options: TASK, list: true, inline: true },
      { key: "description", label: ["বিস্তারিত", "Details"], type: "textarea", wide: true },
    ] },
  expenses: { key: "expenses", table: "expenses", title: ["খরচ", "Expenses"], subtitle: ["অফিস খরচ — হিসাবে স্বয়ংক্রিয়ভাবে যোগ হয়", "Office costs — posted to accounts automatically"], icon: "receipt",
    select: "*", order: "paid_at", primary: "category", empty: ["কোনো খরচ নেই", "No expenses yet"],
    fields: [
      { key: "category", label: ["খাত", "Category"], type: "text", required: true, list: true },
      { key: "amount", label: ["টাকা", "Amount"], type: "money", required: true, list: true },
      { key: "paid_at", label: ["তারিখ", "Date"], type: "date", list: true },
      { key: "note", label: ["নোট", "Note"], type: "textarea", wide: true, list: true },
    ] },
  accounts: { key: "accounts", table: "ledger_entries", title: ["হিসাব", "Accounts"], subtitle: ["পেমেন্ট ও খরচ থেকে স্বয়ংক্রিয় জাবেদা", "Journal posted automatically from payments and expenses"], icon: "calculator",
    select: "*, ledger_accounts(code,name)", order: "created_at", primary: "description", readOnly: true, empty: ["এখনো কোনো এন্ট্রি নেই", "No entries yet"],
    fields: [
      { key: "entry_date", label: ["তারিখ", "Date"], type: "date", list: true },
      { key: "account_id", label: ["অ্যাকাউন্ট", "Account"], type: "ref", ref: { table: "ledger_accounts", label: "name" }, list: true },
      { key: "description", label: ["বিবরণ", "Description"], type: "text", list: true },
      { key: "debit", label: ["ডেবিট", "Debit"], type: "money", list: true },
      { key: "credit", label: ["ক্রেডিট", "Credit"], type: "money", list: true },
    ] },
};

export type NavKey = keyof typeof MODULES | "dashboard" | "staff" | "settings" | "more" | "billing" | "marketplace" | "notifications" | "profile";
export const STAFF_NAV: { key: NavKey; label: L; icon: string }[] = [
  { key: "dashboard", label: ["ড্যাশবোর্ড", "Dashboard"], icon: "layout" },
  ...Object.values(MODULES).map((m) => ({ key: m.key as NavKey, label: m.title, icon: m.icon })),
  { key: "staff", label: ["স্টাফ", "Staff"], icon: "briefcase" },
  { key: "marketplace", label: ["মার্কেটপ্লেস", "Marketplace"], icon: "store" },
  { key: "billing", label: ["প্ল্যান ও বিলিং", "Plan & billing"], icon: "credit-card" },
  { key: "settings", label: ["সেটিংস", "Settings"], icon: "settings" },
];
export const CLIENT_NAV: { key: NavKey; label: L; icon: string }[] = [
  { key: "dashboard", label: ["হোম", "Home"], icon: "layout" },
  { key: "files", label: ["আমার ফাইল", "My files"], icon: "file-text" },
  { key: "documents", label: ["ডকুমেন্ট", "Documents"], icon: "folder" },
  { key: "payments", label: ["পেমেন্ট", "Payments"], icon: "wallet" },
  { key: "notifications", label: ["নোটিফিকেশন", "Alerts"], icon: "bell" },
  { key: "profile", label: ["প্রোফাইল", "Profile"], icon: "user" },
];
// fallback when platform_settings.module_services is missing
export const MODULE_SERVICE: Record<string, string> = { leads: "crm", clients: "crm", files: "crm", documents: "documents", payments: "erp", expenses: "erp", accounts: "erp",
  "sub-agents": "b2b", commissions: "b2b", tasks: "staff_office", staff: "staff_office", tickets: "air_ticketing" };
