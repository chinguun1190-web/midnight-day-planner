# Roadmap

- [x] Double-click any finance calendar day to open a dated entry; add separate “Цалин авсан” records that reduce salary due and increase cash

- [x] Test NVIDIA Nemotron connection using the approved official Ultra 550B A55B ID after the short alias returned 404
- [x] Integrate verified NVIDIA model into the existing assistant with authenticated proxy, multilingual replies, and per-user limits; preserve existing features and history

- [x] Remove the CSV download button and its leftover empty row
- [x] Remove the top breadcrumb/frame and dashboard edit button; move the month selector beside the profile icon
- [x] Polish MPFinance v3 across every page: strict black/white/gray palette, compact spacing, smoother interactions
- [x] Free / Pro membership and administrator user management (no payments)
- [x] Assign administrator access to the owner's confirmed registered email

- [x] Customizable dashboard ("Ерөнхий самбар"): user picks widgets from every menu, places, resizes, saves
- [x] Rename "Ерөнхий тойм" → "Ерөнхий самбар"
- [ ] Full UI in Mongolian, Korean, Japanese, English, Russian with a language switcher
- [x] Remove top bar ("Миний орон зай / ..."), keep only the profile icon
- [x] Required sign-up/sign-in (email + Google), 30-day free trial shown at sign-up, stronger password protection
- [ ] Facebook/Instagram login — not supported by Lovable Cloud
- [x] Left-menu "Тохиргоо": dashboard layout, theme, text size, other settings
- [x] Refined MPFinance logo (monochrome) installed in the sidebar tile + favicon
- [x] AI finance assistant with the uploaded character, user-scoped finance context, streaming answers, dedicated thread URLs and database-persisted conversations
- [x] MT5 automatic-sync engine, duplicate-safe journal merge and in-app MetaApi setup guide
- [ ] Verify live MT5 synchronization — blocked until the user creates a MetaApi account and links an MT5 account

- [x] Replace profile demo email/password actions with real Cloud Auth; wrong-current-password and recovery-dialog checks passed
- [ ] Verify successful password save and email delivery — Cloud Auth password updates return 500 with an internal panic; real mailbox delivery remains unchecked

- [x] Connect Хосууд to real account-owned partner invitations and shared data, replacing demo linking — two-user browser check passed

- [x] Clean up phone navigation, dashboard cards, forms and settings without changing saved data

- [x] Email the project owner for new email/Google registrations; exclude passwords and duplicate alerts — live test sent event confirmed
- [x] Repair phone menu labels, narrow cards, page spacing and dialogs; verify light/dark and desktop

- [x] Sonako нэг цонх: найман хувцас, бодит яриа, аккаунтын төлөв; жижиг дэлгэц дээр шалгах
- [x] Sonako хоол/хувцас нээх дүрэм — 0/5/10/20% босго, хэрэглэгч өөрчилж болно

- [x] Sonako цайвар дүртэй загварын чатны ягаан өнгийг хассан зураг үзүүлэх
- [x] Баталсан цагаан/саарал Sonako загварыг оруулах, компьютер ба утсан дээр шалгах

- [x] Hide the published Lovable badge and refine phone date controls, totals, tables and bottom spacing; verified 320/360/390px phones and desktop

- [x] Give Sonako a character portrait in the sidebar and a compact portrait chat launcher; verified phone and desktop opening/closing

- [x] Sonako topic chat list between wardrobe and settings, new chat and resume, account persistence; verified reload, mobile and cross-device selection
- [x] Food by elapsed feeding time (100% to 50% in 24h); mood by conversation days (65% + 5% per day, last 7 days); unit and browser checks passed
- [x] Sonako saved-conversation delete buttons, permanent-delete confirmation and owner-only removal; verified phone, desktop, cancel and reload

- [x] «Хадгаламж» цэс: нэртэй, зорилготой хадгаламж; мөнгө хийхэд Мөнгөний үлдэгдлээс хасагдаж, буцааж авах/устгахад эргэн нэмэгдэнэ — компьютер, утсан дээр шалгасан
- [x] Sonako launcher moved to the bottom-left so it no longer covers the "Системээс гарах" button; Pro days badge removed — verified 1403x849 desktop
- [x] Соноко товчийг чөлөөтэй зөөх, байрлалыг хадгалах
- [x] Самбарын график, хуанлийг багасгаж, «Авлага», «Хадгаламж», Sonako AI виджетүүдийг тохиргоотой хамт самбарт нэмэх — компьютер, утсан дээр шалгасан

- [ ] AI: төлөвлөгөө/зорилго/тэмдэглэл, хадгаламж, авлага, цалин, арилжаа, хосуудын бүртгэл нэмэх/хасах, аюулгүй баталгаажуулалт
- [ ] Улаанбаатарын цаг, огноог нэгтгэх; үйлдлүүдийн тест ба браузерийн шалгалт
