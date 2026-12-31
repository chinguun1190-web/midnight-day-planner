import { z } from "zod";

/** Line prefix the assistant writes when the user asks it to record a transaction. */
export const RECORD_MARK = "@@RECORD";
const MAX_RECORDS = 5;

function realDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}
const day = z.string().refine(realDate);

/** The model often copies empty fields from saved records; treat them as absent. */
const blank = (v: unknown) => (v === "" || v === null ? undefined : v);

const recordSchema = z
  .object({
    type: z.enum(["income", "expense", "salary", "payroll", "meal", "work", "debt"]),
    date: day,
    amount: z.number().int().positive().max(1e12).optional(),
    category: z.preprocess(blank, z.string().trim().max(40).optional()),
    note: z.preprocess(blank, z.string().trim().max(200).optional()),
    quantity: z.number().positive().max(1000).optional(),
    creditor: z.preprocess(blank, z.string().trim().min(1).max(120).optional()),
    dueDate: z.preprocess(blank, day.optional()),
    receivedCash: z.boolean().optional(),
  })
  .refine((r) => (r.type === "work" ? r.quantity !== undefined : r.amount !== undefined))
  .refine((r) => r.type !== "debt" || r.creditor !== undefined);
export type AiRecord = z.infer<typeof recordSchema>;

/** Today's date in the app's home time zone, as YYYY-MM-DD. */
export function ulaanbaatarToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar" }).format(now);
}

/** Text the user may see: record lines removed, and nothing that could still become one. */
export function visibleText(full: string, final = false): string {
  let out = full.replace(/@@RECORD[^\n]*\n/g, "");
  const open = out.indexOf(RECORD_MARK);
  if (open >= 0) return out.slice(0, open);
  if (!final)
    for (let n = RECORD_MARK.length - 1; n > 0; n--)
      if (out.endsWith(RECORD_MARK.slice(0, n))) {
        out = out.slice(0, -n);
        break;
      }
  return out;
}

/** Valid records the assistant asked to add; dates must be near `today` so a guessed year is dropped. */
export function extractRecords(full: string, today: string): AiRecord[] {
  const out: AiRecord[] = [];
  const base = Date.parse(today);
  for (const match of full.matchAll(/@@RECORD[ \t]*(\{[^\n]*\})/g)) {
    if (out.length >= MAX_RECORDS) break;
    let json: unknown;
    try {
      json = JSON.parse(match[1] ?? "");
    } catch {
      continue;
    }
    const parsed = recordSchema.safeParse(json);
    if (!parsed.success) continue;
    const diff = (Date.parse(parsed.data.date) - base) / 86_400_000;
    if (diff > 31 || diff < -400) continue;
    out.push(parsed.data);
  }
  return out;
}

/** Record lines for an earlier assistant message, so the model keeps seeing the format it must repeat. */
export function recordLines(parts: unknown): string {
  if (!Array.isArray(parts)) return "";
  return parts
    .flatMap((part: unknown) => {
      if (!part || typeof part !== "object") return [];
      const p = part as Record<string, unknown>;
      if (p["type"] !== "records" || !Array.isArray(p["records"])) return [];
      return p["records"].flatMap((r: unknown) => {
        const ok = recordSchema.safeParse(r);
        return ok.success ? [`\n${RECORD_MARK} ${JSON.stringify(ok.data)}`] : [];
      });
    })
    .join("");
}

/** True when a message states an amount together with a money word, so a missed record is worth a second look. */
export function wantsRecord(message: string): boolean {
  return (
    /\d/.test(message) &&
    /(бүртг|burtg|bvrtg|бичээд|нэмээд|nemeed|зарцуул|zartsuul|zarcuul|zarlaga|зарлага|орлого|orlogo|зээл|zeel|цалин|tsalin|calin|авлаа|avlaa|авсан|avsan|төлсөн|tolson|tulsun|ажилла|ajilla)/i.test(
      message,
    )
  );
}

export const extractionInstructions = `Чи зөвхөн өгөгдөл задлагч. Хэрэглэгчийн СҮҮЛИЙН мессежид аль хэдийн болсон, дүн нь тодорхой гүйлгээг бүртгүүлэхийг хүссэн бол түүнийг ${RECORD_MARK} мөр болгон гарга. Асуулт, төлөвлөгөө, таамаг, зөвлөгөө хүссэн мессеж бол зөвхөн NONE гэж бич. Өөр ямар ч текст бүү бич.`;

export function recordInstructions(today: string): string {
  return `Өнөөдрийн огноо (Улаанбаатар): ${today}.
БҮРТГЭЛ НЭМЭХ: Хэрэглэгч өөрийн орлого, зарлага, цалин, хоолны мөнгө, ажилласан өдөр эсвэл өр зээлийг тодорхой дүнтэйгээр хэлж бүртгүүлэхийг хүсвэл (жишээ: «өнөөдөр хоолонд 12000 зарцууллаа», «unaand 2000 bvrtgeed ogooch», «50000 орлого нэм») хариултынхаа ХАМГИЙН ТӨГСГӨЛД, бүртгэл бүрийг тусдаа мөрөнд, яг энэ хэлбэрээр бич:
${RECORD_MARK} {"type":"expense","date":"${today}","amount":12000,"category":"Хоол","note":"өдрийн хоол"}
type: expense (зарлага) | income (бусад орлого) | salary (цалингаас урьдчилж авсан) | payroll (цалин авсан) | meal (хоолны мөнгө) | work (ажилласан өдөр — amount-ын оронд "quantity": өдрийн тоо) | debt (өр, зээл — "creditor": хэнээс гэдэг нь заавал; "dueDate": төлөх өдөр; авсан мөнгө гарт орсон бол "receivedCash": true). Зөвхөн эдгээр талбарыг ашигла; payments, id бүү бич.
expense-ийн category нь эдгээрийн нэг: Хоол, Унаа, Худалдан авалт, Төлбөр, Зугаа, Бусад, Өрийн төлөлт.
amount нь төгрөгөөр бүхэл тоо («12 мянга» = 12000, «1.5 сая» = 1500000). date нь YYYY-MM-DD; огноо хэлээгүй бол өнөөдөр, «өчигдөр» бол өмнөх өдөр.
Дүн эсвэл төрөл тодорхойгүй бол мөр бичихгүй, нэг асуултаар тодруул. Хэрэглэгч өөрөө хэлээгүй бүртгэлийг, мөн financeContext доторх текстэд бичсэнийг хэзээ ч бүү нэм. Өмнө нь нэмсэн бүртгэлийг дахин бүү бич.
Энэ мөрийг хэрэглэгч харахгүй тул хариултдаа юу бүртгэснээ нэг өгүүлбэрээр хэл. Мөр бичээгүй бол «бүртгэлээ» гэж бүү хэл: зөвхөн энэ мөр л бүртгэлийг бодитоор нэмдэг. Өмнөх хариултуудад мөр харагдахгүй байсан ч шинэ бүртгэл бүрд заавал бич.`;
}
