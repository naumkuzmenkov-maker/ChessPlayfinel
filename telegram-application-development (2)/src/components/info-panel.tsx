const economy = [
  { label: "Победа в рейтинге", value: "+ELO, +60 🪙" },
  { label: "Ничья в рейтинге", value: "±ELO, +15 🪙" },
  { label: "Поражение в рейтинге", value: "−ELO, налог 30 🪙" },
  { label: "Победа с другом", value: "+15 🪙, без рейтинга" },
];

const checks = [
  "Ходы считает chess.js на сервере — клиент не может схитрить",
  "Дружеская партия по ссылке /play/КОД или по коду из 6 знаков",
  "Рейтинг: подбор по ELO, окно ±100 растёт каждые 10 секунд",
  "24 уровня ранга: белый → салатовый → оранжевый → красный → неон → золото",
  "Повышение ранга показывается анимацией с бейджем и конфетти",
  "Монеты: награда за победу, налог за поражение, магазин скинов",
];

const rankTiers = [
  { range: "1–4", label: "Белая лига", color: "#ffffff" },
  { range: "5–9", label: "Светло-зелёная", color: "#8ce79b" },
  { range: "10–14", label: "Зелёная → оранжевая", color: "#ffb055" },
  { range: "15–19", label: "Красная", color: "#ff5a5a" },
  { range: "20–23", label: "Неоновая тёмно-зелёная", color: "#3dffb0" },
  { range: "24", label: "Золотая", color: "#ffd24a" },
];

export default function InfoPanel() {
  return (
    <aside className="hidden w-full max-w-md flex-col lg:flex">
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-sky-300">
        Шахматы · онлайн
      </span>

      <h1 className="mt-4 text-3xl font-semibold leading-tight text-white sm:text-[34px]">
        Шахматы с рейтингом, друзьями и монетами
      </h1>

      <p className="mt-3 text-[15px] leading-relaxed text-slate-300">
        Слева — рабочее приложение: партии идут через сервер, поэтому друг может играть с другого
        устройства. Достаточно открыть ту же страницу в другом браузере или в режиме инкогнито — вы
        получите второго гостя, пригласите его по ссылке и сыграете партию.
      </p>

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Ранги: 24 уровня по ELO
        </p>
        <ul className="mt-3 space-y-1.5">
          {rankTiers.map((tier) => (
            <li key={tier.range} className="flex items-center gap-2.5 text-[13px]">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full"
                style={{ background: tier.color, boxShadow: `0 0 10px ${tier.color}` }}
                aria-hidden="true"
              />
              <span className="w-[42px] shrink-0 font-semibold text-white">{tier.range}</span>
              <span className="text-slate-300">{tier.label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] leading-relaxed text-slate-400">
          Старт — уровень 1 и минимальный ELO (0): ниже первого ранга рейтинг не опускается даже
          при серии поражений. 24-й уровень начинается с ELO 2130. После партии, где рейтинг
          перешагнул порог, показывается анимация повышения.
        </p>
      </div>

      <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Экономика партии
        </p>
        <ul className="mt-3 space-y-2">
          {economy.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3 text-[13px]">
              <span className="text-slate-300">{row.label}</span>
              <span className="shrink-0 font-semibold text-amber-300">{row.value}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] leading-relaxed text-slate-400">
          Налог списывается только при поражении в рейтинговой партии и не уводит баланс ниже нуля.
          Стартовый капитал — 300 монет.
        </p>
      </div>

      <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Что уже работает
        </p>
        <ul className="mt-3 space-y-2">
          {checks.map((item) => (
            <li key={item} className="flex gap-2 text-[13px] leading-relaxed text-slate-300">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-2 text-[12px] text-slate-400">
        <code className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
          POST /api/matchmaking · подбор по ELO
        </code>
        <code className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
          POST /api/games/join · вход по коду
        </code>
        <code className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
          POST /api/games/[id]/move · ходы и расчёт
        </code>
      </div>

      <p className="mt-5 text-[12px] leading-relaxed text-slate-500">
        Чтобы открыть игру внутри Telegram: @BotFather → /newbot, затем Menu Button с URL приложения и
        TELEGRAM_BOT_TOKEN в переменных окружения. Подробности — в README.
      </p>
    </aside>
  );
}
