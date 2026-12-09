"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { MessageSquare, Sparkles, Zap, Heart, Moon, Sun } from "lucide-react";
import "./vpet.css";

type PetMood = "idle" | "happy" | "thinking" | "sleepy" | "excited" | "concerned" | "celebrating";

interface PetState {
  mood: PetMood;
  energy: number; // 0-100
  happiness: number; // 0-100
  lastInteraction: number;
  notifications: PetNotification[];
}

interface PetNotification {
  id: string;
  type: "insight" | "warning" | "celebration" | "reminder";
  message: string;
  timestamp: number;
  read: boolean;
}

const MOOD_EMOJIS: Record<PetMood, string> = {
  idle: "😊",
  happy: "😄",
  thinking: "🤔",
  sleepy: "😴",
  excited: "🤩",
  concerned: "😟",
  celebrating: "🎉",
};

const MOOD_MESSAGES: Record<PetMood, string[]> = {
  idle: [
    "Таны санхүүгийн эрүүл мэндийг хамаарч байна...",
    "Орлого-зарлагыг нь уншиж байна...",
    "Төсөвлөлтийг шалгаж байна...",
  ],
  happy: [
    "Энэ сарын хөрөнгө нэмэгдлээ! 🎉",
    "Зарлагаа сайн удирдаж байна!",
    "Цалингийн хуваарилалт зөв байна!",
  ],
  thinking: [
    "Арилжааны эрсдэл тооцж байна...",
    "Төсөвлөлтийн заавар бэлтгэж байна...",
    "Мөнгөн урсгалыг шинжлэх ухаантай тайлбарлаж байна...",
  ],
  sleepy: [
    "Хонохон боллоо, таны бүртгэл нь амарна...",
    "Маргааш шинэ өдөр эхэлнэ!",
    "Таны хөрөнгө чинь амарч байна...",
  ],
  excited: [
    "Шинэ арилжаа үүсгэж байна! 🚀",
    "Целийн хүү хүртлээ! 🎯",
    "Хүрэлцээний үр дүн гарлаа!",
  ],
  concerned: [
    "Зарлага хязгаарлалтыг хэтэрлээ ⚠️",
    "Төлбөр төлөх хугацаа ойролцлоо!",
    "Арилжааны портфолио алдаатай байж магадгүй",
  ],
  celebrating: [
    "Сарын зорилго хүртлээ! 🏆",
    "Хуримтлалын мөч хүртлээ! 💰",
    "Арилжааны ирээдүй харагдаж эхэллээ!",
  ],
};

export function VPet({
  financeContext,
  onOpenChat,
  onClose,
}: {
  financeContext: unknown;
  onOpenChat: () => void;
  onClose: () => void;
}) {
  const [state, setState] = useState<PetState>({
    mood: "idle",
    energy: 80,
    happiness: 70,
    lastInteraction: Date.now(),
    notifications: [],
  });
  const [isExpanded, setIsExpanded] = useState(false);
  const [showMessage, setShowMessage] = useState<string>("");
  const messageTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const animationRef = useRef<number>();
  const petRef = useRef<HTMLDivElement>(null);

  // Проактив мэдэгдэл гаргах
  useEffect(() => {
    if (!financeContext) return;

    const ctx = financeContext as Record<string, unknown>;
    const records = (ctx.financeRecords as unknown[]) || [];
    const salary = ctx.salary as { monthly?: number; remaining?: number } | null;
    const trading = ctx.trading as { trades?: unknown[]; goals?: unknown[] } | null;
    const planner = ctx.planner as { tasks?: unknown[]; goals?: unknown[] } | null;

    const notifications: PetNotification[] = [];

    // Зарлага хязгаарлалтыг шалгах
    const thisMonthExpenses = records
      .filter((r: unknown) => {
        const rec = r as Record<string, unknown>;
        return rec.type === "expense" && typeof rec.date === "string" && rec.date.startsWith(new Date().toISOString().slice(0, 7));
      })
      .reduce((sum: number, r: unknown) => sum + ((r as Record<string, unknown>).amount as number), 0);

    if (salary?.monthly && thisMonthExpenses > salary.monthly * 0.9) {
      notifications.push({
        id: crypto.randomUUID(),
        type: "warning",
        message: `Энэ сарын зарлага (${thisMonthExpenses.toLocaleString()}₮) цалингийн 90%-аас дээшээ!`,
        timestamp: Date.now(),
        read: false,
      });
    }

    // Арилжааны үр дүн
    if (trading?.trades?.length) {
      const recentTrades = (trading.trades as Array<{ pnlUsd?: number; status?: string }>).slice(-10);
      const totalPnl = recentTrades.reduce((sum: number, t) => sum + (t.pnlUsd || 0), 0);
      if (totalPnl > 0) {
        notifications.push({
          id: crypto.randomUUID(),
          type: "celebration",
          message: `Сүүлийн 10 сделкаас ${totalPnl.toFixed(2)}$ ашгийн үр дүн! 📈`,
          timestamp: Date.now(),
          read: false,
        });
      } else if (totalPnl < -50) {
        notifications.push({
          id: crypto.randomUUID(),
          type: "warning",
          message: `Сүүлийн сделкуудаас ${Math.abs(totalPnl).toFixed(2)}$ алдагдал. Эрсдэл удирдаж байна уу?`,
          timestamp: Date.now(),
          read: false,
        });
      }
    }

    // Хуримтлалын мөч
    if (salary?.remaining && salary.remaining > salary.monthly * 3) {
      notifications.push({
        id: crypto.randomUUID(),
        type: "insight",
        message: `Үлдэгдэл ${salary.remaining.toLocaleString()}₮ — арилжаагаа нэмэгдүүлэхэд тохиромжтой байна! 💡`,
        timestamp: Date.now(),
        read: false,
      });
    }

    // Төлбөрийн сануулга
    if (planner?.tasks?.length) {
      const upcomingBills = (planner.tasks as Array<{ title?: string; date?: string; done?: boolean }>)
        .filter((t) => !t.done && t.title?.includes("төлбөр") && t.date)
        .slice(0, 3);
      if (upcomingBills.length) {
        notifications.push({
          id: crypto.randomUUID(),
          type: "reminder",
          message: `${upcomingBills.length} төлбөрт өдөр ойролцлоо. Маргааш төлөө! 📅`,
          timestamp: Date.now(),
          read: false,
        });
      }
    }

    if (notifications.length) {
      setState((prev) => ({
        ...prev,
        notifications: [...prev.notifications, ...notifications].slice(-10),
        mood: notifications.some((n) => n.type === "warning") ? "concerned" : "excited",
      }));
    }
  }, [financeContext]);

  // Анимацийн давталт
  useEffect(() => {
    let frame = 0;
    const animate = () => {
      frame++;
      if (petRef.current) {
        // Суугч анимаци: нүд баримжаа, загварууд
        petRef.current.style.setProperty("--breathe", Math.sin(frame * 0.05).toFixed(3));
        petRef.current.style.setProperty("--float", Math.sin(frame * 0.03).toFixed(3));
      }
      animationRef.current = requestAnimationFrame(animate);
    };
    animationRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationRef.current!);
  }, []);

  // Наад нарийвчлал, bayasгалан буурах
  useEffect(() => {
    const interval = setInterval(() => {
      setState((prev) => ({
        ...prev,
        energy: Math.max(0, prev.energy - 0.5),
        happiness: Math.max(0, prev.happiness - 0.3),
        mood: prev.energy < 20 ? "sleepy" : prev.happiness < 30 ? "concerned" : "idle",
      }));
    }, 60000); // минутын дараа
    return () => clearInterval(interval);
  }, []);

  const showTempMessage = useCallback((text: string, duration = 4000) => {
    setShowMessage(text);
    clearTimeout(messageTimeoutRef.current);
    messageTimeoutRef.current = setTimeout(() => setShowMessage(""), duration);
  }, []);

  const handlePetClick = useCallback(() => {
    setState((prev) => {
      const moods: PetMood[] = ["happy", "excited", "thinking"];
      const newMood = moods[Math.floor(Math.random() * moods.length)];
      const messages = MOOD_MESSAGES[newMood];
      showTempMessage(messages[Math.floor(Math.random() * messages.length)]);
      return { ...prev, mood: newMood, happiness: Math.min(100, prev.happiness + 10), lastInteraction: Date.now() };
    });
  }, [showTempMessage]);

  const handleFeed = useCallback(() => {
    setState((prev) => ({ ...prev, energy: Math.min(100, prev.energy + 15), happiness: Math.min(100, prev.happiness + 10), mood: "happy" }));
    showTempMessage("Баярлалаа! Үржмэн таних мэдээлэл нэмэгдлээ! 🍎", 3000);
  }, [showTempMessage]);

  const handlePlay = useCallback(() => {
    setState((prev) => ({ ...prev, energy: Math.max(0, prev.energy - 10), happiness: Math.min(100, prev.happiness + 15), mood: "excited" }));
    showTempMessage("Яах яах! Санхүүгийн тоглоом эхэллээ! 🎮", 3000);
  }, [showTempMessage]);

  const handleSleep = useCallback(() => {
    setState((prev) => ({ ...prev, energy: 100, mood: "sleepy" }));
    showTempMessage("Сайн амраарай... Маргааш шинэ эхлэл! 🌙", 3000);
  }, [showTempMessage]);

  const handleQuickChat = useCallback((topic: string) => {
    showTempMessage(`"${topic}" — чат руу ороорой! 💬`, 3000);
    setTimeout(() => onOpenChat(), 500);
  }, [onOpenChat, showTempMessage]);

  const dismissNotification = useCallback((id: string) => {
    setState((prev) => ({ ...prev, notifications: prev.notifications.filter((n) => n.id !== id) }));
  }, []);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  if (!isExpanded && !unreadCount) {
    // Мини загвар: зөвхөн дүр ба мэдэгдлийн тоо
    return (
      <div className="vpet-mini" onClick={() => setIsExpanded(true)} onMouseEnter={() => setIsExpanded(true)}>
        <div className="vpet-avatar" ref={petRef}>
          <span className="vpet-emoji">{MOOD_EMOJIS[state.mood]}</span>
          {unreadCount > 0 && <span className="vpet-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>}
        </div>
        <div className="vpet-mini-tooltip">Таны санхүүгийн хамтрагч — товшиж үлэлгээрэй</div>
      </div>
    );
  }

  return (
    <div className={cn("vpet-panel", isExpanded && "expanded")} onMouseLeave={() => setIsExpanded(false)}>
      <div className="vpet-header">
        <div className="vpet-avatar large" ref={petRef}>
          <span className="vpet-emoji">{MOOD_EMOJIS[state.mood]}</span>
        </div>
        <div className="vpet-info">
          <div className="vpet-name">Мөнгөн хамтрагч</div>
          <div className="vpet-status">
            <span className={cn("vpet-mood-indicator", state.mood)} />
            <span>{state.mood === "sleepy" ? "Амарна" : state.mood === "concerned" ? "Нарагдаж байна" : "Бэлэн"}</span>
          </div>
        </div>
        <button className="vpet-close" onClick={onClose} aria-label="Хаах">✕</button>
      </div>

      {showMessage && (
        <div className="vpet-speech-bubble" role="status" aria-live="polite">
          {showMessage}
        </div>
      )}

      <div className="vpet-stats">
        <div className="vpet-stat">
          <label>Үржмэн</label>
          <div className="vpet-bar"><div className="vpet-bar-fill" style={{ width: `${state.energy}%` }} /></div>
          <span>{Math.round(state.energy)}%</span>
        </div>
        <div className="vpet-stat">
          <label>Баяр</label>
          <div className="vpet-bar"><div className="vpet-bar-fill happiness" style={{ width: `${state.happiness}%` }} /></div>
          <span>{Math.round(state.happiness)}%</span>
        </div>
      </div>

      {state.notifications.length > 0 && (
        <div className="vpet-notifications">
          <h4>📬 Мэдэгдэл ({unreadCount} уншигдуулаагүй)</h4>
          {state.notifications.slice(-5).reverse().map((n) => (
            <div key={n.id} className={cn("vpet-notification", n.type, !n.read && "unread")}>
              <span className="vpet-notification-icon">
                {n.type === "warning" && "⚠️"}
                {n.type === "celebration" && "🎉"}
                {n.type === "insight" && "💡"}
                {n.type === "reminder" && "📅"}
              </span>
              <span className="vpet-notification-text">{n.message}</span>
              <button className="vpet-dismiss" onClick={() => dismissNotification(n.id)} aria-label="Хаах">✕</button>
            </div>
          ))}
        </div>
      )}

      <div className="vpet-actions">
        <button className="vpet-action-btn" onClick={handleFeed} title="Мэдээлэл нэмэх (ихлэх)">
          <Heart className="vpet-action-icon" /> Идэх
        </button>
        <button className="vpet-action-btn" onClick={handlePlay} title="Тоглох (ярхах)">
          <Sparkles className="vpet-action-icon" /> Тоглох
        </button>
        <button className="vpet-action-btn" onClick={handleSleep} title="Амрах (энерги сэргэх)">
          <Moon className="vpet-action-icon" /> Амрах
        </button>
        <button className="vpet-action-btn primary" onClick={() => handleQuickChat("Энэ сарын зарлагаа дүн шинжилгээ хий")} title="Хурдан чат">
          <MessageSquare className="vpet-action-icon" /> Чат
        </button>
      </div>

      <div className="vpet-quick-prompts">
        <button onClick={() => handleQuickChat("Цалингийн үлдэгдлээ тайлбарла")}>💰 Цалингийн үлдэгдэл</button>
        <button onClick={() => handleQuickChat("Арилжааны үр дүнгээ тоймла")}>📈 Арилжааны үр дүн</button>
        <button onClick={() => handleQuickChat("Сарын төсөвлөлтийг зохион байгуул")}>📊 Төсөвлөлт</button>
      </div>
    </div>
  );
}