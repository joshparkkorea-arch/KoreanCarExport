import React, {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Check,
  CheckCircle2,
  Globe2,
  MapPin,
  Heart,
  Search,
  ShieldCheck,
  FileText,
  Ship,
  Camera,
  Phone,
  UserRound,
  X,
  Plus,
  Minus,
  SlidersHorizontal,
  Gauge,
  Fuel,
  Settings2,
  Menu,
  KeyRound,
  Mail,
  Printer,
  Bookmark,
  MoveRight,
  Box,
  CheckCheck,
  AlertCircle,
  ClipboardCheck,
  LogOut,
} from "lucide-react";
import { api } from "./api";
import { languages, translate, money, type Locale } from "./i18n";
import {
  VehicleGallery,
  ProvenanceModel,
  ExteriorPhotoViewer,
  recordPart,
} from "./VehicleMedia";
import type { publicVehicle } from "../server/domain";
type Car = ReturnType<typeof publicVehicle>;
type Data = Record<string, any>;
const formData = (event: FormEvent<HTMLFormElement>) =>
  Object.fromEntries(new FormData(event.currentTarget).entries());
function useRoute() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const f = () => setPath(location.pathname);
    window.addEventListener("popstate", f);
    return () => window.removeEventListener("popstate", f);
  }, []);
  const go = (p: string) => {
    history.pushState({}, "", p);
    setPath(p);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  return { path, go };
}
function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.showModal();
    return () => {
      document.body.style.overflow = old;
      ref.current?.close();
    };
  }, []);
  return (
    <dialog
      className={`modal ${wide ? "wide" : ""}`}
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-inner">
        <div className="modal-heading">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function CarImage({ car, large = false }: { car: Car; large?: boolean }) {
  if (car.photos?.length)
    return (
      <img
        className={`car-photo actual-photo ${large ? "large" : ""}`}
        src={car.photos[0].url}
        alt={`${car.make} ${car.model}`}
        loading={large ? "eager" : "lazy"}
      />
    );
  return (
    <div
      role="img"
      aria-label={`${car.make} ${car.model} — illustrative example`}
      className={`car-photo ${large ? "large" : ""}`}
      style={{
        backgroundPosition: `${(car.photo % 3) * 50}% ${12.5 + Math.floor(car.photo / 3) * 75}%`,
      }}
    />
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <Bookmark size={32} />
      <p>{text}</p>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState<Locale>(() => {
    const v = localStorage.getItem("kce-language");
    return v && v in languages ? (v as Locale) : "en";
  });
  const t = (key: string) => translate(lang, key);
  const usd = (v: number) => money(v, lang);
  const { path, go } = useRoute();
  const [config, setConfig] = useState<Data | null>(null);
  const [cars, setCars] = useState<Car[]>([]);
  const [loadError, setLoadError] = useState("");
  const [port, setPort] = useState(localStorage.getItem("kce-port") || "");
  const [toast, setToast] = useState("");
  const [menu, setMenu] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register" | null>(null);
  const [quoteCar, setQuoteCar] = useState<Car | null>(null);
  const [quote, setQuote] = useState<Data | null>(null);
  const [service, setService] = useState<{
    car: Car;
    kind: "inspection" | "phone";
  } | null>(null);
  const [inquiry, setInquiry] = useState<{
    car: Car;
    kind: string;
    quoteId?: string;
  } | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [filters, setFilters] = useState({
    make: "",
    body: "",
    budget: "",
    search: "",
  });
  const [tab, setTab] = useState("all");
  const [sort, setSort] = useState("featured");
  const [onlySaved, setOnlySaved] = useState(false);
  const [account, setAccount] = useState<Data | null>(null);
  const [adminData, setAdminData] = useState<Data | null>(null);
  const [adminTab, setAdminTab] = useState("overview");
  const quoteRequest = useRef(0);
  const [model, setModel] = useState<Car | null>(null);
  const [exterior, setExterior] = useState<Car | null>(null);
  const [busy, setBusy] = useState(false);
  const notify = (m: string) => setToast(m);
  const user = config?.user;
  const fail = (e: unknown) =>
    notify(e instanceof Error ? e.message : t("error"));
  async function loadAccount() {
    try {
      const a = await api("/account");
      setAccount(a);
      setFavorites(a.favorites);
    } catch (e) {
      fail(e);
    }
  }
  async function loadAdmin() {
    try {
      setAdminData(await api("/admin"));
    } catch (e) {
      fail(e);
    }
  }
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const c = await api("/config");
        if (!active) return;
        setConfig(c);
        if (c.user?.port && !port) setPort(c.user.port);
        const list = await api<Car[]>("/vehicles");
        if (active) setCars(list);
        if (c.user && active) {
          const a = await api("/account");
          setAccount(a);
          setFavorites(a.favorites);
        }
      } catch (e) {
        if (active)
          setLoadError(e instanceof Error ? e.message : "Unable to load");
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    localStorage.setItem("kce-language", lang);
  }, [lang]);
  useEffect(() => {
    localStorage.setItem("kce-port", port);
  }, [port]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 5500);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  useEffect(() => {
    if (path === "/account" && user) loadAccount();
    if (path === "/admin" && user?.role === "admin") loadAdmin();
    if (path.startsWith("/quotes/"))
      api("/quotes/" + path.split("/")[2])
        .then(setQuote)
        .catch(fail);
  }, [path, user?.id]);
  useEffect(() => {
    if (!quoteCar || !quote?.id) return;
    const timer = setInterval(() => {
      api("/quotes/" + quote.id)
        .then(setQuote)
        .catch(() => {});
    }, 12000);
    return () => clearInterval(timer);
  }, [quoteCar?.id, quote?.id]);
  const scrollTo = (id: string) => {
    if (path !== "/") {
      go("/");
      setTimeout(
        () =>
          document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }),
        100,
      );
    } else document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMenu(false);
  };
  function portSelect(value: string, onChange: (v: string) => void) {
    return (
      <select
        aria-label={t("port")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{t("choosePort")}</option>
        {config?.ports.map((p: Data) => (
          <option key={p.id} value={p.id}>
            {p.name}, {p.country}
          </option>
        ))}
      </select>
    );
  }
  async function favorite(car: Car) {
    if (!user) {
      setAuthMode("login");
      return;
    }
    try {
      const saved = !favorites.includes(car.id);
      await api("/favorites", "POST", { vehicleId: car.id, saved });
      setFavorites((old) =>
        saved ? [...old, car.id] : old.filter((x) => x !== car.id),
      );
    } catch (e) {
      fail(e);
    }
  }
  async function newQuote(car: Car, options: string[] = [], chosenPort = port) {
    const request = ++quoteRequest.current;
    setBusy(true);
    if (quoteCar)
      setQuote((q) =>
        q
          ? {
              ...q,
              port: chosenPort,
              freight: null,
              total: null,
              status: "recalculating",
            }
          : q,
      );
    try {
      const q = await api("/quotes", "POST", {
        vehicleId: car.id,
        port: chosenPort,
        options,
        locale: lang,
      });
      if (request !== quoteRequest.current) return;
      setQuote(q);
      setQuoteCar(car);
    } catch (e) {
      if (request === quoteRequest.current) fail(e);
    } finally {
      if (request === quoteRequest.current) setBusy(false);
    }
  }
  async function logout() {
    await api("/auth/logout", "POST");
    setConfig((c) => (c ? { ...c, user: null } : c));
    setAccount(null);
    setAdminData(null);
    setFavorites([]);
    go("/");
  }
  const matching = cars
    .filter(
      (c) =>
        (!filters.make || c.make === filters.make) &&
        (!filters.body || c.body === filters.body) &&
        (!filters.budget || c.price <= Number(filters.budget)) &&
        `${c.make} ${c.model} ${c.trim}`
          .toLowerCase()
          .includes(filters.search.toLowerCase()) &&
        (tab === "all" ||
          (tab === "hybrid" ? c.fuel === "hybrid" : c.body === tab)) &&
        (!onlySaved || favorites.includes(c.id)),
    )
    .sort((a, b) =>
      sort === "low" ? a.price - b.price : sort === "new" ? b.year - a.year : 0,
    );
  const activeCar = path.startsWith("/cars/")
    ? cars.find((c) => c.id === path.split("/")[2])
    : undefined;
  function card(car: Car) {
    return (
      <article className="car-card" key={car.id}>
        <div className="card-image">
          <button
            className="image-link"
            onClick={() => go("/cars/" + car.id)}
            aria-label={`${t("details")} ${car.make} ${car.model}`}
          >
            <CarImage car={car} />
          </button>
          <span className="sample-tag">
            {t(car.demo ? "sample" : "actualListing")}
            {car.photoCount ? ` · ${car.photoCount}` : ""}
          </span>
          <button
            className={`heart icon-btn ${favorites.includes(car.id) ? "active" : ""}`}
            aria-label={t("saved")}
            onClick={() => favorite(car)}
          >
            <Heart
              size={18}
              fill={favorites.includes(car.id) ? "currentColor" : "none"}
            />
          </button>
        </div>
        <div className="card-info">
          <div className="car-title">
            <h3>
              <button onClick={() => go("/cars/" + car.id)}>
                {car.make} {car.model}
              </button>
            </h3>
            <span>{car.year}</span>
          </div>
          <p className="trim">{car.trim}</p>
          <div className="car-meta">
            <span>
              <Gauge size={14} />
              {car.km.toLocaleString(lang)} km
            </span>
            <span>
              <Fuel size={14} />
              {t(car.fuel)}
            </span>
            <span>
              <Settings2 size={14} />
              {t("automatic")}
            </span>
          </div>
          <div className="card-bottom">
            <div>
              <small>{t("priceLabel")}</small>
              <strong>{usd(car.price)}</strong>
            </div>
            <button
              className="round-arrow"
              aria-label={`${t("quote")} ${car.make} ${car.model}`}
              onClick={() => newQuote(car)}
            >
              <ArrowUpRight size={22} />
            </button>
          </div>
          <div className="card-report">
            <span>
              <FileText size={13} />
              {t("report")}
            </span>
            <label>
              <input
                type="checkbox"
                checked={compareIds.includes(car.id)}
                onChange={(e) =>
                  setCompareIds((ids) =>
                    e.target.checked
                      ? [...ids, car.id].slice(-3)
                      : ids.filter((x) => x !== car.id),
                  )
                }
              />
              {t("compare")}
            </label>
          </div>
        </div>
      </article>
    );
  }
  function searchBox() {
    return (
      <form
        className="search-panel"
        onSubmit={(e) => {
          e.preventDefault();
          scrollTo("inventory");
        }}
      >
        <Field label={t("make")}>
          <select
            value={filters.make}
            onChange={(e) => setFilters({ ...filters, make: e.target.value })}
          >
            <option value="">{t("allMakes")}</option>
            {["Hyundai", "Kia", "Genesis", "BMW"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label={t("body")}>
          <select
            value={filters.body}
            onChange={(e) => setFilters({ ...filters, body: e.target.value })}
          >
            <option value="">{t("allBodies")}</option>
            {["suv", "sedan", "van"].map((x) => (
              <option value={x} key={x}>
                {t(x)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("budget")}>
          <select
            value={filters.budget}
            onChange={(e) => setFilters({ ...filters, budget: e.target.value })}
          >
            <option value="">{t("anyBudget")}</option>
            {[15000, 20000, 25000, 30000].map((n) => (
              <option key={n} value={n}>
                ≤ {usd(n)}
              </option>
            ))}
          </select>
        </Field>
        <button className="btn primary" type="submit">
          <Search size={18} />
          {t("search")}
        </button>
      </form>
    );
  }
  function serviceCards(car?: Car) {
    return (
      <div className="services-grid">
        {(["inspection", "phone"] as const).map((kind) => (
          <article key={kind} className="service-card">
            <div className="service-icon">
              {kind === "inspection" ? (
                <Camera size={27} />
              ) : (
                <Phone size={27} />
              )}
            </div>
            <div>
              <h3>{t(kind)}</h3>
              <p>{t(kind + "Body")}</p>
              <div className="service-foot">
                <strong>
                  {usd(kind === "inspection" ? 250 : 30)}{" "}
                  <small>/ {t("request")}</small>
                </strong>
                <button
                  className="text-button"
                  onClick={() => {
                    if (!car) {
                      scrollTo("inventory");
                      notify(t("inventory"));
                    } else if (!user) setAuthMode("login");
                    else setService({ car, kind });
                  }}
                >
                  {t("request")}
                  <ArrowUpRight size={17} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    );
  }
  function QuoteBody({
    q,
    car,
    full = false,
  }: {
    q: Data;
    car?: Car;
    full?: boolean;
  }) {
    return (
      <div className="quote-body">
        <div className="quote-vehicle">
          {car && <CarImage car={car} />}
          <div>
            <small>
              {t("indicative")} · {t("version")} {q.version}
            </small>
            <h3>
              {q.year} {q.vehicleName}
            </h3>
            <span className="muted">
              {q.location} → {q.portName || t("choosePort")}
            </span>
          </div>
        </div>
        {car && !full && (
          <Field label={t("port")}>
            {portSelect(q.port, (value) => {
              setPort(value);
              newQuote(
                car,
                q.options.map((x: Data) => x.id),
                value,
              );
            })}
          </Field>
        )}
        <div className="quote-lines">
          <div>
            <span>{t("priceLabel")}</span>
            <b>{usd(q.vehicle)}</b>
          </div>
          <div>
            <span>
              {t("delivery")}
              <small>{q.location} → Busan</small>
            </span>
            <b>{usd(q.delivery)}</b>
          </div>
          <div>
            <span>{t("brokerage")}</span>
            <b>
              <s>{usd(q.comparisonFee)}</s> <em>{usd(q.brokerage)}</em>
            </b>
          </div>
          {q.options.map((x: Data) => (
            <div key={x.id}>
              <span>{t(x.id)}</span>
              <b>{usd(x.price)}</b>
            </div>
          ))}
          <div>
            <span>
              {t("freight")}
              <small>{q.portName || t("choosePort")}</small>
            </span>
            <b>{q.freight === null ? t("pending") : usd(q.freight)}</b>
          </div>
        </div>
        <div className="quote-total">
          <span>{t(q.total === null ? "subtotal" : "total")}</span>
          <strong>{usd(q.total ?? q.subtotal)}</strong>
        </div>
        <p className="fineprint">{t("exclusions")}</p>
        <p className="fineprint">
          {t("valid")}: {new Date(q.expiresAt).toLocaleString(lang)}
        </p>
        {q.demo && <div className="notice">{t("demo")}</div>}
        {!full && car && (
          <fieldset
            className="stack-actions"
            disabled={q.status === "recalculating"}
          >
            {q.freight === null && (
              <button
                disabled={!q.port}
                className="btn outline"
                onClick={() =>
                  setInquiry({ car, kind: "freight", quoteId: q.id })
                }
              >
                <Ship size={17} />
                {t("requestFreight")}
              </button>
            )}
            <button
              className="btn primary"
              onClick={() =>
                setInquiry({ car, kind: "purchase", quoteId: q.id })
              }
            >
              {t("proceed")}
              <ArrowUpRight size={17} />
            </button>
            <div className="two-actions">
              <button
                className="btn subtle"
                onClick={async () => {
                  if (!user) {
                    setAuthMode("login");
                    return;
                  }
                  try {
                    const result = await api(
                      "/quotes/" + q.id + "/email",
                      "POST",
                    );
                    notify(
                      t(
                        result.delivery === "sent"
                          ? "emailSent"
                          : "emailPending",
                      ),
                    );
                  } catch (e) {
                    fail(e);
                  }
                }}
              >
                <Mail size={16} />
                {t("emailQuote")}
              </button>
              <button
                className="btn subtle"
                onClick={() => {
                  setQuoteCar(null);
                  go("/quotes/" + q.id);
                }}
              >
                <Printer size={16} />
                {t("print")}
              </button>
            </div>
          </fieldset>
        )}
      </div>
    );
  }

  if (loadError)
    return (
      <main className="load-screen">
        <AlertCircle />
        <h1>Korean Car Export</h1>
        <p>{loadError}</p>
        <button className="btn primary" onClick={() => location.reload()}>
          Retry
        </button>
      </main>
    );
  if (!config)
    return (
      <main className="load-screen">
        <div className="brand-mark">K</div>
        <h1>Korean Car Export</h1>
        <p>{t("loading")}</p>
      </main>
    );
  return (
    <>
      {config.demo && (
        <div className="demo-banner">
          <span className="status-dot" />
          {t("demo")}
        </div>
      )}
      {config.inventoryPreview && (
        <div className="demo-banner">
          <span className="status-dot" />
          {t("realPreview")}
        </div>
      )}
      <div className="utility">
        <div className="container">
          <span>{t("eyebrow")}</span>
          <div>
            <MapPin size={13} />
            {portSelect(port, setPort)}
            <span className="utility-separator" />
            <Globe2 size={13} />
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as Locale)}
            >
              {Object.entries(languages).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <button
            className="brand"
            onClick={() => go("/")}
            aria-label="Korean Car Export home"
          >
            <span className="brand-mark">
              K<span />
            </span>
            <span>
              KOREAN<span>CAR EXPORT</span>
            </span>
          </button>
          <nav className={menu ? "open" : ""}>
            <button
              className={path === "/" ? "selected" : ""}
              onClick={() => scrollTo("inventory")}
            >
              {t("inventory")}
            </button>
            <button onClick={() => scrollTo("how")}>{t("how")}</button>
            <button onClick={() => scrollTo("services")}>
              {t("services")}
            </button>
          </nav>
          <div className="header-actions">
            <button
              className="saved-button"
              aria-label={t("saved")}
              onClick={() => {
                if (!user) {
                  setAuthMode("login");
                  return;
                }
                setOnlySaved(!onlySaved);
                scrollTo("inventory");
              }}
            >
              <Heart size={20} />
              {favorites.length > 0 && <sup>{favorites.length}</sup>}
            </button>
            <button
              className="account-btn"
              onClick={() =>
                user
                  ? go(user.role === "admin" ? "/admin" : "/account")
                  : setAuthMode("login")
              }
            >
              <UserRound size={17} />
              <span>
                {user?.role === "admin" ? t("operator") : t("account")}
              </span>
            </button>
            <button
              className="mobile-menu icon-btn"
              aria-label="Menu"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {path === "/" && (
        <main>
          <section className="hero">
            <div className="hero-image" />
            <div className="container hero-content">
              <span className="eyebrow">
                <span />
                {t("eyebrow")}
              </span>
              <h1>
                {t("hero1")}
                <br />
                <em>{t("hero2")}</em>
              </h1>
              <p>{t("heroBody")}</p>
              <div className="hero-actions">
                <button
                  className="btn primary"
                  onClick={() => scrollTo("inventory")}
                >
                  {t("explore")}
                  <ArrowUpRight size={18} />
                </button>
                <button className="text-button" onClick={() => scrollTo("how")}>
                  {t("learn")}
                  <ArrowRight size={16} />
                </button>
              </div>
              <div className="hero-caption">
                <span>BUSAN, SOUTH KOREA</span>
                <span>{t("sample")}</span>
              </div>
            </div>
          </section>
          <div className="container search-wrapper">{searchBox()}</div>
          <section className="container trust-strip">
            {[ShieldCheck, FileText, Ship].map((Icon, i) => (
              <div key={i}>
                <Icon size={25} strokeWidth={1.5} />
                <div>
                  <h3>{t("trust" + (i + 1))}</h3>
                  <p>{t("trust" + (i + 1) + "Body")}</p>
                </div>
              </div>
            ))}
          </section>
          <section className="container inventory-section" id="inventory">
            <div className="section-heading">
              <div>
                <span className="eyebrow">{t("collection")}</span>
                <h2>{onlySaved ? t("saved") : t("inventoryTitle")}</h2>
                <p>{t("inventoryBody")}</p>
              </div>
              <button
                className="text-button"
                onClick={() => {
                  setFilters({ make: "", body: "", budget: "", search: "" });
                  setTab("all");
                  setOnlySaved(false);
                }}
              >
                {t("viewAll")}
                <ArrowUpRight size={17} />
              </button>
            </div>
            <div className="inventory-tools">
              <div className="tabs">
                {["all", "suv", "sedan", "hybrid", "van"].map((x) => (
                  <button
                    className={tab === x ? "active" : ""}
                    onClick={() => setTab(x)}
                    key={x}
                  >
                    {t(x)}
                  </button>
                ))}
              </div>
              <div className="filter-extras">
                <label className="search-small">
                  <Search size={15} />
                  <input
                    aria-label={t("keywords")}
                    placeholder={t("keywords")}
                    value={filters.search}
                    onChange={(e) =>
                      setFilters({ ...filters, search: e.target.value })
                    }
                  />
                </label>
                <select
                  aria-label="Sort vehicles"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="featured">{t("featured")}</option>
                  <option value="low">{t("priceLabel")} ↑</option>
                  <option value="new">{t("year")} ↓</option>
                </select>
              </div>
            </div>
            <div className="results-count">
              {matching.length} {t("all").toLowerCase()}
              {onlySaved && (
                <button
                  className="text-button"
                  onClick={() => setOnlySaved(false)}
                >
                  {t("clear")}
                </button>
              )}
            </div>
            <div className="car-grid">{matching.map(card)}</div>
            {matching.length === 0 && <Empty text={t("noResults")} />}
          </section>
          <section className="container destination">
            <div className="destination-art">
              <Globe2 size={200} strokeWidth={0.5} />
              <span className="map-dot one" />
              <span className="map-dot two" />
              <span className="map-dot three" />
              <div className="route-label">
                <span className="status-dot" /> BUSAN <MoveRight size={15} />{" "}
                YOUR PORT
              </div>
            </div>
            <div>
              <span className="eyebrow">KOREA → YOUR WORLD</span>
              <h2>{t("destinationTitle")}</h2>
              <p>{t("destinationBody")}</p>
              <button
                className="btn cream"
                onClick={() => {
                  scrollTo("inventory");
                }}
              >
                {t("chooseDestination")}
                <ArrowUpRight size={18} />
              </button>
            </div>
          </section>
          <section className="container journey-section" id="how">
            <div className="center-heading">
              <span className="eyebrow">{t("journey")}</span>
              <h2>{t("journeyTitle")}</h2>
            </div>
            <div className="journey-grid">
              {[Search, FileText, ClipboardCheck, Ship].map((Icon, i) => (
                <article key={i}>
                  <div className="step-circle">
                    <Icon size={24} strokeWidth={1.5} />
                    <span>0{i + 1}</span>
                  </div>
                  <h3>{t("step" + (i + 1))}</h3>
                  <p>{t("step" + (i + 1) + "Body")}</p>
                </article>
              ))}
            </div>
          </section>
          <section className="services-section" id="services">
            <div className="container">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">{t("services")}</span>
                  <h2>{t("serviceTitle")}</h2>
                  <p>{t("serviceBody")}</p>
                </div>
              </div>
              {serviceCards()}
            </div>
          </section>
          <section className="container faq-section">
            <h2>{t("faq")}</h2>
            <div>
              {[1, 2, 3].map((i) => (
                <details key={i}>
                  <summary>
                    {t("faq" + i)}
                    <Plus size={18} />
                  </summary>
                  <p>{t("faq" + i + "a")}</p>
                </details>
              ))}
            </div>
          </section>
        </main>
      )}
      {activeCar && (
        <main className="container detail-page">
          <button className="text-button back" onClick={() => go("/")}>
            <ArrowLeft size={16} />
            {t("back")}
          </button>
          <div className="detail-heading">
            <div>
              <span className="eyebrow">
                {t(activeCar.demo ? "sample" : "actualListing")} ·{" "}
                {activeCar.year}
              </span>
              <h1>
                {activeCar.make} {activeCar.model}
              </h1>
              <p>
                {activeCar.trim} <span>·</span>{" "}
                {activeCar.km.toLocaleString(lang)} km <span>·</span>{" "}
                {t(activeCar.fuel)}
              </p>
            </div>
            <button className="btn outline" onClick={() => favorite(activeCar)}>
              <Heart size={16} />
              {t("saved")}
            </button>
          </div>
          <div className="detail-layout">
            <div className="detail-main">
              {activeCar.photos.length ? (
                <VehicleGallery
                  key={activeCar.id}
                  car={activeCar}
                  t={t}
                  onModel={() => setModel(activeCar)}
                  onExterior={() => setExterior(activeCar)}
                />
              ) : (
                <div className="detail-photo">
                  <CarImage car={activeCar} large />
                  {activeCar.canView3D && (
                    <button
                      className="btn primary model-button"
                      onClick={() => setModel(activeCar)}
                    >
                      <Box size={17} />
                      {t("view3d")}
                    </button>
                  )}
                </div>
              )}
              <p className="image-caption">
                {t(activeCar.demo ? "illustrative" : "realPhotos")}
              </p>
              <section className="detail-section">
                <h2>{t("specs")}</h2>
                <div className="spec-grid">
                  {[
                    ["year", activeCar.year],
                    ["mileage", activeCar.km.toLocaleString(lang) + " km"],
                    ["fuel", t(activeCar.fuel)],
                    ["transmission", t("automatic")],
                    ["engine", activeCar.engine],
                    ["seats", activeCar.seats ?? t("unknown")],
                    ["location", activeCar.location],
                    ["color", t(activeCar.color)],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <small>{t(String(k))}</small>
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
              </section>
              <section className="detail-section">
                <h2>{t("features")}</h2>
                <div className="features-list">
                  {activeCar.features.map((f) => (
                    <span key={f}>
                      <Check size={16} />
                      {t(f)}
                    </span>
                  ))}
                </div>
              </section>
              <section className="detail-section condition-section">
                <span className="eyebrow">
                  <FileText size={15} />
                  {t("condition")}
                </span>
                <h2>{t("report")}</h2>
                <div className="notice">
                  {t(activeCar.demo ? "sampleReport" : "sourceRecord")}
                </div>
                {activeCar.report && !activeCar.report.translationComplete && (
                  <p className="notice report-pending">
                    {t("pendingTranslation")}
                  </p>
                )}
                <div className="report-table">
                  {[
                    ["recordDate", activeCar.inspectionDate],
                    [
                      "engineOil",
                      t(
                        activeCar.oil === "none"
                          ? "none"
                          : activeCar.oil === "minor"
                            ? "minor"
                            : "unknown",
                      ),
                    ],
                    ["gearboxOil", t(activeCar.gearboxOil)],
                    [
                      "repairHistory",
                      t(
                        activeCar.demo
                          ? activeCar.repaired
                            ? "repaired"
                            : "noRepair"
                          : "repairsEvidence",
                      ),
                    ],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <span>{t(k)}</span>
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
                {activeCar.report && (
                  <div className="report-table">
                    {activeCar.report.repairs.map((r, i) => (
                      <div key={i}>
                        <span>{recordPart(r.part, t)}</span>
                        <strong>
                          {t(
                            r.repair === "weld"
                              ? "repairWeld"
                              : r.repair === "exchange" ||
                                  r.repair === "replace"
                                ? "repairReplace"
                                : "unknown",
                          )}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
                <p className="fineprint">{t("translationNote")}</p>
              </section>
              <section className="detail-section">
                <h2>{t("serviceTitle")}</h2>
                <p className="muted">{t("serviceBody")}</p>
                {serviceCards(activeCar)}
              </section>
            </div>
            <aside className="price-panel">
              <span className="eyebrow">{t("priceLabel")}</span>
              <div className="detail-price">{usd(activeCar.price)}</div>
              <div className="price-note">
                <FileText size={15} />
                {t("report")}
              </div>
              <hr />
              <h3>{t("options")}</h3>
              <Options
                car={activeCar}
                t={t}
                usd={usd}
                onQuote={(options) => newQuote(activeCar, options)}
                busy={busy}
              />
              <p className="fineprint">{t("exclusions")}</p>
              <button
                className="text-button"
                onClick={() => setInquiry({ car: activeCar, kind: "general" })}
              >
                {t("contact")}
                <ArrowUpRight size={16} />
              </button>
            </aside>
          </div>
        </main>
      )}
      {path === "/account" && (
        <main className="container account-page">
          <div className="page-heading">
            <span className="eyebrow">{t("account")}</span>
            <h1>{user ? user.name : t("signIn")}</h1>
            {user && (
              <button className="btn outline" onClick={logout}>
                <LogOut size={16} />
                {t("signOut")}
              </button>
            )}
          </div>
          {!user ? (
            <button
              className="btn primary"
              onClick={() => setAuthMode("login")}
            >
              {t("signIn")}
            </button>
          ) : (
            account && (
              <>
                <div className="account-grid">
                  <section className="panel">
                    <h2>{t("profile")}</h2>
                    <form
                      className="form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const d = formData(e);
                        try {
                          await api("/profile", "PATCH", {
                            ...d,
                            locale: lang,
                          });
                          setConfig((c) =>
                            c ? { ...c, user: { ...c.user, ...d } } : c,
                          );
                          setPort(String(d.port));
                          notify(t("save"));
                        } catch (e) {
                          fail(e);
                        }
                      }}
                    >
                      <Field label={t("name")}>
                        <input name="name" defaultValue={user.name} required />
                      </Field>
                      <Field label={t("email")}>
                        <input value={user.email} disabled />
                      </Field>
                      <Field label={t("phoneNumber")}>
                        <input
                          name="phone"
                          defaultValue={user.phone}
                          required
                          pattern="\+[1-9][0-9]{7,14}"
                        />
                      </Field>
                      <Field label={t("address")}>
                        <textarea name="address" defaultValue={user.address} />
                      </Field>
                      <Field label={t("port")}>
                        <select name="port" defaultValue={user.port} required>
                          {config.ports.map((p: Data) => (
                            <option key={p.id} value={p.id}>
                              {p.name}, {p.country}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <button className="btn primary">{t("save")}</button>
                    </form>
                  </section>
                  <section className="panel">
                    <h2>{t("myQuotes")}</h2>
                    {account.quotes.length === 0 ? (
                      <Empty text={t("empty")} />
                    ) : (
                      account.quotes.map((q: Data) => (
                        <button
                          className="account-row"
                          key={q.id}
                          onClick={() => go("/quotes/" + q.id)}
                        >
                          <div>
                            <strong>{q.vehicleName}</strong>
                            <small>
                              {q.portName || t("pending")} · {t("version")}{" "}
                              {q.version}
                            </small>
                          </div>
                          <b>{usd(q.total ?? q.subtotal)}</b>
                          <ArrowUpRight size={16} />
                        </button>
                      ))
                    )}
                    <h2 className="subheading">{t("myRequests")}</h2>
                    {[...account.services, ...account.inquiries].length ===
                    0 ? (
                      <Empty text={t("empty")} />
                    ) : (
                      <div>
                        {[...account.services, ...account.inquiries].map(
                          (r: Data) => (
                            <div className="account-row" key={r.id}>
                              <div>
                                <strong>{t(r.kind)}</strong>
                                <small>
                                  {new Date(r.created).toLocaleDateString(lang)}
                                </small>
                                {r.result && <p>{r.result}</p>}
                              </div>
                              <span className="pill">{t(r.status)}</span>
                            </div>
                          ),
                        )}
                      </div>
                    )}
                  </section>
                </div>
                <section className="panel">
                  <h2>{t("shipments")}</h2>
                  {account.shipments.length === 0 ? (
                    <Empty text={t("empty")} />
                  ) : (
                    account.shipments.map((s: Data) => (
                      <div className="account-row" key={s.id}>
                        <Ship />
                        <strong>{s.vessel}</strong>
                        <span>
                          {s.etd} → {s.eta}
                        </span>
                        <span className="pill">{t(s.status)}</span>
                      </div>
                    ))
                  )}
                </section>
              </>
            )
          )}
        </main>
      )}
      {path === "/admin" && (
        <main className="container admin-page">
          <div className="page-heading">
            <div>
              <span className="eyebrow">KOREAN CAR EXPORT</span>
              <h1>Operations overview</h1>
              <p>Connected requests, customers and shipments.</p>
            </div>
            {user && (
              <button className="btn outline" onClick={logout}>
                {t("signOut")}
              </button>
            )}
          </div>
          {user?.role !== "admin" ? (
            <div className="panel">
              <h2>Operator access</h2>
              <p>Sign in with your private operator account.</p>
              <button
                className="btn primary"
                onClick={() => setAuthMode("login")}
              >
                {t("signIn")}
              </button>
            </div>
          ) : adminData ? (
            <Admin
              data={adminData}
              tab={adminTab}
              setTab={setAdminTab}
              config={config}
              refresh={loadAdmin}
              notify={notify}
              fail={fail}
            />
          ) : (
            <p>{t("loading")}</p>
          )}
        </main>
      )}
      {path.startsWith("/quotes/") && quote && (
        <main className="container print-page">
          <div className="print-actions">
            <button className="text-button" onClick={() => go("/account")}>
              <ArrowLeft />
              {t("account")}
            </button>
            <button className="btn primary" onClick={() => window.print()}>
              <Printer size={17} />
              {t("print")}
            </button>
          </div>
          <div className="panel">
            <div className="eyebrow">KOREAN CAR EXPORT</div>
            <h1>{t("quote")}</h1>
            <p className="muted">#{quote.id.slice(0, 8).toUpperCase()}</p>
            <QuoteBody q={quote} full />
            <p className="fineprint">{t("noPayment")}</p>
          </div>
        </main>
      )}
      <footer>
        <div className="container footer-top">
          <div>
            <button className="brand" onClick={() => go("/")}>
              <span className="brand-mark">
                K<span />
              </span>
              <span>
                KOREAN<span>CAR EXPORT</span>
              </span>
            </button>
            <p>{t("footer")}</p>
          </div>
          <div className="footer-nav">
            <button onClick={() => scrollTo("inventory")}>
              {t("inventory")}
            </button>
            <button onClick={() => scrollTo("how")}>{t("how")}</button>
            <button onClick={() => scrollTo("services")}>
              {t("services")}
            </button>
            <button onClick={() => go("/account")}>{t("account")}</button>
          </div>
          <div className="footer-note">
            <Globe2 size={20} />
            <span>{t("footer")}</span>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} Korean Car Export</span>
          <div>
            <button onClick={() => setInfo("terms")}>{t("terms")}</button>
            <button onClick={() => setInfo("privacy")}>{t("privacy")}</button>
            <button onClick={() => go("/admin")}>Operations</button>
          </div>
        </div>
      </footer>
      {compareIds.length > 0 && (
        <div className="compare-bar">
          <span>{compareIds.length} / 3</span>
          <button onClick={() => setCompareOpen(true)}>
            {t("compare")}
            <ArrowRight size={16} />
          </button>
          <button aria-label={t("clear")} onClick={() => setCompareIds([])}>
            <X size={17} />
          </button>
        </div>
      )}
      {authMode && (
        <Modal
          title={t(authMode === "login" ? "signIn" : "register")}
          onClose={() => setAuthMode(null)}
        >
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const d = formData(e);
                const result = await api(
                  "/auth/" + (authMode === "login" ? "login" : "register"),
                  "POST",
                  { ...d, locale: lang },
                );
                setConfig((c) => (c ? { ...c, user: result.user } : c));
                if (result.user.port) setPort(result.user.port);
                setAuthMode(null);
                notify(t("continue"));
              } catch (e) {
                fail(e);
              } finally {
                setBusy(false);
              }
            }}
          >
            {authMode === "register" && (
              <Field label={t("name")}>
                <input name="name" autoComplete="name" required minLength={2} />
              </Field>
            )}
            <Field label={t("email")}>
              <input name="email" type="email" autoComplete="email" required />
            </Field>
            <Field label={t("password")}>
              <input
                name="password"
                type="password"
                autoComplete={
                  authMode === "login" ? "current-password" : "new-password"
                }
                required
                minLength={authMode === "register" ? 12 : 1}
                maxLength={128}
              />
            </Field>
            {authMode === "register" && (
              <>
                <Field label={t("phoneNumber")}>
                  <input
                    name="phone"
                    placeholder="+233…"
                    type="tel"
                    required
                    pattern="\+[1-9][0-9]{7,14}"
                  />
                </Field>
                <Field label={t("port")}>
                  <select name="port" defaultValue={port} required>
                    <option value="">{t("choosePort")}</option>
                    {config.ports.map((p: Data) => (
                      <option key={p.id} value={p.id}>
                        {p.name}, {p.country}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <button className="btn primary" disabled={busy}>
              {busy
                ? t("loading")
                : t(authMode === "login" ? "signIn" : "register")}
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="text-button centered"
              onClick={() =>
                setAuthMode(authMode === "login" ? "register" : "login")
              }
            >
              {t(authMode === "login" ? "register" : "signIn")}
            </button>
          </form>
        </Modal>
      )}
      {quoteCar && quote && (
        <Modal title={t("quote")} onClose={() => setQuoteCar(null)}>
          <p className="modal-subtitle">{t("quoteSubtitle")}</p>
          <QuoteBody q={quote} car={quoteCar} />
        </Modal>
      )}
      {inquiry && (
        <Modal
          title={t(inquiry.kind === "freight" ? "requestFreight" : "contact")}
          onClose={() => setInquiry(null)}
        >
          <p className="modal-subtitle">
            {inquiry.car.make} {inquiry.car.model}
          </p>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await api("/inquiries", "POST", {
                  ...formData(e),
                  vehicleId: inquiry.car.id,
                  quoteId: inquiry.quoteId,
                  kind: inquiry.kind,
                  locale: lang,
                });
                notify(t("requestSaved"));
                setInquiry(null);
              } catch (e) {
                fail(e);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field label={t("name")}>
              <input
                name="name"
                defaultValue={user?.name}
                required
                minLength={2}
                maxLength={100}
              />
            </Field>
            <Field label={t("email")}>
              <input
                name="email"
                type="email"
                defaultValue={user?.email}
                required
              />
            </Field>
            <Field label={t("phoneNumber")}>
              <input
                name="phone"
                type="tel"
                defaultValue={user?.phone}
                placeholder="+233…"
                required
                pattern="\+[1-9][0-9]{7,14}"
              />
            </Field>
            <Field label={t("message")}>
              <textarea
                name="message"
                required
                minLength={3}
                maxLength={2000}
                defaultValue={
                  inquiry.kind === "freight"
                    ? `${t("requestFreight")}: ${config.ports.find((p: Data) => p.id === port)?.name || ""}`
                    : ""
                }
              />
            </Field>
            <button className="btn primary" disabled={busy}>
              {t("send")}
              <ArrowUpRight size={17} />
            </button>
          </form>
        </Modal>
      )}
      {service && (
        <Modal title={t(service.kind)} onClose={() => setService(null)}>
          <ServiceForm
            service={service}
            t={t}
            usd={usd}
            onClose={() => setService(null)}
            notify={notify}
            fail={fail}
          />
        </Modal>
      )}
      {compareOpen && (
        <Modal wide title={t("compare")} onClose={() => setCompareOpen(false)}>
          <div className="compare-grid">
            {cars
              .filter((c) => compareIds.includes(c.id))
              .map((c) => (
                <div key={c.id}>
                  <CarImage car={c} />
                  <h3>
                    {c.make} {c.model}
                  </h3>
                  <strong>{usd(c.price)}</strong>
                  {[
                    ["year", c.year],
                    ["mileage", c.km.toLocaleString(lang) + " km"],
                    ["fuel", t(c.fuel)],
                    ["engine", c.engine],
                    ["seats", c.seats],
                  ].map(([k, v]) => (
                    <div className="comparison-row" key={k}>
                      <small>{t(String(k))}</small>
                      <span>{v}</span>
                    </div>
                  ))}
                  <button
                    className="btn primary"
                    onClick={() => {
                      setCompareOpen(false);
                      go("/cars/" + c.id);
                    }}
                  >
                    {t("details")}
                  </button>
                </div>
              ))}
          </div>
        </Modal>
      )}
      {exterior && (
        <Modal
          wide
          title={t("exteriorTitle")}
          onClose={() => setExterior(null)}
        >
          <ExteriorPhotoViewer key={exterior.id} car={exterior} t={t} />
        </Modal>
      )}
      {model && (
        <Modal wide title={t("view3d")} onClose={() => setModel(null)}>
          <ProvenanceModel
            car={model}
            t={t}
            onError={() => {
              setModel(null);
              notify(t("error"));
            }}
          />
          {model.modelKind !== "estimated" && (
            <p className="fineprint">{t("modelNote")}</p>
          )}
        </Modal>
      )}
      {info && (
        <Modal title={t(info)} onClose={() => setInfo(null)}>
          <div className="legal">
            <p>{t(config.demo ? "demo" : "realPreview")}</p>
            {info === "terms" ? (
              <>
                <p>{t("faq1a")}</p>
                <p>{t("faq2a")}</p>
                <p>{t("translationNote")}</p>
                <p>{t("exclusions")}</p>
              </>
            ) : (
              <>
                <p>{t("privacyDetail")}</p>
              </>
            )}
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          <span>{toast}</span>
          <button aria-label={t("close")} onClick={() => setToast("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}

function Options({
  car,
  t,
  usd,
  onQuote,
  busy,
}: {
  car: Car;
  t: (s: string) => string;
  usd: (n: number) => string;
  onQuote: (o: string[]) => void;
  busy: boolean;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => setSelected([]), [car.id]);
  return (
    <>
      <div className="option-list">
        {car.options.map((o) => (
          <label key={o.id}>
            <input
              type="checkbox"
              checked={selected.includes(o.id)}
              onChange={(e) =>
                setSelected((s) =>
                  e.target.checked ? [...s, o.id] : s.filter((x) => x !== o.id),
                )
              }
            />
            <span>{t(o.id)}</span>
            <b>+{usd(o.price)}</b>
          </label>
        ))}
      </div>
      <button
        className="btn primary full"
        disabled={busy}
        onClick={() => onQuote(selected)}
      >
        {busy ? t("loading") : t("quote")}
        <ArrowUpRight size={18} />
      </button>
    </>
  );
}
function ServiceForm({
  service,
  t,
  usd,
  onClose,
  notify,
  fail,
}: {
  service: { car: Car; kind: string };
  t: (s: string) => string;
  usd: (n: number) => string;
  onClose: () => void;
  notify: (s: string) => void;
  fail: (e: unknown) => void;
}) {
  const [questions, setQuestions] = useState([""]);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api("/services", "POST", {
            vehicleId: service.car.id,
            kind: service.kind,
            questions: service.kind === "phone" ? questions : [],
          });
          notify(t("requestSaved"));
          onClose();
        } catch (e) {
          fail(e);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="service-order-heading">
        <strong>
          {service.car.make} {service.car.model}
        </strong>
        <b>{usd(service.kind === "inspection" ? 250 : 30)}</b>
      </div>
      <p>{t(service.kind + "Body")}</p>
      <div className="notice">{t("noPayment")}</div>
      {service.kind === "phone" && (
        <>
          <label>
            {t("questions")} ({questions.length}/10)
          </label>
          {questions.map((q, i) => (
            <div className="question-row" key={i}>
              <span>{i + 1}.</span>
              <textarea
                aria-label={`${t("questions")} ${i + 1}`}
                required
                maxLength={400}
                value={q}
                onChange={(e) =>
                  setQuestions((old) =>
                    old.map((v, n) => (n === i ? e.target.value : v)),
                  )
                }
              />
              {questions.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    setQuestions((old) => old.filter((_, n) => n !== i))
                  }
                >
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
          <button
            className="btn outline"
            type="button"
            disabled={questions.length >= 10}
            onClick={() => setQuestions((q) => [...q, ""])}
          >
            <Plus size={16} />
            {t("addQuestion")}
          </button>
        </>
      )}
      <button className="btn primary" disabled={busy}>
        {t("request")}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}

function Admin({
  data,
  tab,
  setTab,
  config,
  refresh,
  notify,
  fail,
}: {
  data: Data;
  tab: string;
  setTab: (s: string) => void;
  config: Data;
  refresh: () => void;
  notify: (s: string) => void;
  fail: (e: unknown) => void;
}) {
  const [serviceEdit, setServiceEdit] = useState<Data | null>(null);
  const mutation = async (path: string, method: string, body: unknown) => {
    try {
      const result = await api(path, method, body);
      notify(
        result.updated !== undefined
          ? `Saved. ${result.updated} quotations updated.`
          : "Saved.",
      );
      refresh();
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };
  const tabs = [
    "overview",
    "vehicles",
    "customers",
    "inquiries",
    "quotations",
    "services",
    "freight",
    "shipments",
    "notifications",
  ];
  return (
    <>
      <div className="admin-tabs">
        {tabs.map((x) => (
          <button
            key={x}
            className={tab === x ? "active" : ""}
            onClick={() => setTab(x)}
          >
            {x[0].toUpperCase() + x.slice(1)}
          </button>
        ))}
      </div>
      {tab === "overview" && (
        <>
          <div className="stat-grid">
            {[
              ["Customers", data.customers.length],
              [
                "Open inquiries",
                data.inquiries.filter((r: Data) => r.status !== "resolved")
                  .length,
              ],
              ["Quotations", data.quotes.length],
              ["Service requests", data.services.length],
            ].map(([name, n]) => (
              <div className="panel" key={name}>
                <span>{name}</span>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          <div className="panel">
            <h2>Connection status</h2>
            <p>
              Public catalogue preview: original photos are cached on our
              server. Full inventory and precise photo reconstruction are not
              connected.
            </p>
            <button
              className="btn outline"
              onClick={() => mutation("/admin/catalog/refresh", "POST", {})}
            >
              Refresh catalogue and original photos
            </button>
            <div className="connection-grid">
              {[
                ["Inventory feed", data.feedReady],
                ["Email delivery", data.emailReady],
                ["Payment gateway", data.paymentsReady],
              ].map(([name, ready]) => (
                <div key={String(name)}>
                  <span className={`connection-dot ${ready ? "ready" : ""}`} />
                  <b>{name}</b>
                  <span>{ready ? "Connected" : "Not connected"}</span>
                </div>
              ))}
            </div>
            <p className="fineprint">
              Demonstration inventory and freight rates are labeled. Live
              trading remains disabled until provider permissions, payment
              processing, business information and operating policies are
              configured.
            </p>
          </div>
          <div className="panel">
            <h2>Recent activity</h2>
            {data.audit.length ? (
              data.audit.slice(0, 10).map((r: Data) => (
                <div className="account-row" key={r.id}>
                  <strong>{r.action.replaceAll("_", " ")}</strong>
                  <small>{r.created}</small>
                </div>
              ))
            ) : (
              <Empty text="No operator actions yet." />
            )}
          </div>
        </>
      )}
      {tab === "vehicles" && (
        <div className="panel">
          <h2>Vehicle catalog</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Report</th>
                  <th>3D review</th>
                  <th>Source (private)</th>
                  <th>Visible</th>
                </tr>
              </thead>
              <tbody>
                {data.vehicles.map((v: Data) => (
                  <tr key={v.id}>
                    <td>
                      <b>
                        {v.make} {v.model}
                      </b>
                      <small>{v.id}</small>
                    </td>
                    <td>
                      {v.demo
                        ? "Sample report"
                        : v.inspectionVerified
                          ? "Verified"
                          : "Needs review"}
                    </td>
                    <td>{v.asset3d?.status || "Not eligible"}</td>
                    <td>
                      {v.sourceUrl ? (
                        <a href={v.sourceUrl} target="_blank" rel="noreferrer">
                          Original listing
                        </a>
                      ) : (
                        "Not applicable (demo)"
                      )}
                    </td>
                    <td>
                      <input
                        aria-label={`Visible ${v.model}`}
                        type="checkbox"
                        checked={v.available}
                        onChange={(e) =>
                          mutation("/admin/vehicles/" + v.id, "PATCH", {
                            available: e.target.checked,
                          })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {tab === "customers" && (
        <div className="panel">
          <h2>Customer directory</h2>
          <Table
            rows={data.customers}
            columns={[
              "name",
              "email",
              "phone",
              "address",
              "port",
              "locale",
              "created",
            ]}
          />
        </div>
      )}
      {tab === "inquiries" && (
        <div className="panel">
          <h2>Inquiry inbox</h2>
          {data.inquiries.length ? (
            data.inquiries.map((r: Data) => (
              <div className="admin-request" key={r.id}>
                <div>
                  <span className="pill">{r.kind}</span>
                  <h3>{r.name}</h3>
                  <p>
                    {r.email} · {r.phone}
                  </p>
                  <p>{r.message}</p>
                  <small>
                    {r.vehicle_id} · {r.locale} · {r.created}
                  </small>
                  {data.vehicles.find((v: Data) => v.id === r.vehicle_id)
                    ?.sourceUrl && (
                    <p>
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={
                          data.vehicles.find((v: Data) => v.id === r.vehicle_id)
                            .sourceUrl
                        }
                      >
                        Original listing (operator only)
                      </a>
                    </p>
                  )}
                </div>
                <select
                  aria-label="Inquiry status"
                  value={r.status}
                  onChange={(e) =>
                    mutation("/admin/inquiries/" + r.id, "PATCH", {
                      status: e.target.value,
                    })
                  }
                >
                  {["new", "in_progress", "resolved"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
            ))
          ) : (
            <Empty text="Your customer inquiries will appear here." />
          )}
        </div>
      )}
      {tab === "quotations" && (
        <div className="panel">
          <h2>Quotation register</h2>
          <Table
            rows={data.quotes}
            columns={[
              "id",
              "vehicleName",
              "portName",
              "subtotal",
              "freight",
              "total",
              "version",
              "status",
              "created",
            ]}
          />
        </div>
      )}
      {tab === "services" && (
        <div className="panel">
          <h2>Inspection & phone requests</h2>
          {data.services.length ? (
            data.services.map((r: Data) => (
              <div className="admin-request" key={r.id}>
                <div>
                  <span className="pill">{r.status}</span>
                  <h3>
                    {r.kind} · ${r.amount}
                  </h3>
                  <p>{r.vehicle_id}</p>
                  <ol>
                    {JSON.parse(r.questions).map((q: string, i: number) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ol>
                  <p>{r.result}</p>
                  <small>Payment not collected</small>
                </div>
                <button
                  className="btn outline"
                  onClick={() => setServiceEdit(r)}
                >
                  Update request
                </button>
              </div>
            ))
          ) : (
            <Empty text="No service requests yet." />
          )}
        </div>
      )}
      {tab === "freight" && (
        <div className="account-grid">
          <section className="panel">
            <h2>Update a freight rate</h2>
            <p className="fineprint">
              Matching open quotations receive a new version. Existing versions
              remain stored.
            </p>
            <form
              className="form"
              onSubmit={async (e) => {
                e.preventDefault();
                const d = formData(e);
                await mutation("/admin/freight", "POST", {
                  ...d,
                  amount: Number(d.amount),
                  expires: new Date(
                    String(d.expires) + "T23:59:59Z",
                  ).toISOString(),
                });
              }}
            >
              <Field label="Destination port">
                <select name="port" required>
                  {config.ports.map((p: Data) => (
                    <option value={p.id} key={p.id}>
                      {p.name}, {p.country}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Vehicle category">
                <select name="body">
                  {["sedan", "suv", "van"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Freight USD">
                <input
                  name="amount"
                  type="number"
                  required
                  min={1}
                  max={50000}
                />
              </Field>
              <Field label="Valid through">
                <input
                  name="expires"
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                />
              </Field>
              <button className="btn primary">Save & update quotations</button>
            </form>
          </section>
          <section className="panel">
            <h2>Busan · RoRo rates</h2>
            <Table
              rows={data.freight}
              columns={["port", "body", "amount", "expires"]}
            />
          </section>
        </div>
      )}
      {tab === "shipments" && (
        <div className="account-grid">
          <section className="panel">
            <h2>Create a demonstration shipment</h2>
            <p className="fineprint">
              Preview workflow only. A real shipment requires a confirmed paid
              vehicle order.
            </p>
            <form
              className="form"
              onSubmit={async (e) => {
                e.preventDefault();
                await mutation("/admin/shipments", "POST", formData(e));
              }}
            >
              <Field label="Customer quotation ID">
                <input name="quoteId" required />
              </Field>
              <Field label="Vessel">
                <input name="vessel" required />
              </Field>
              <Field label="Estimated departure">
                <input name="etd" type="date" required />
              </Field>
              <Field label="Estimated arrival">
                <input name="eta" type="date" required />
              </Field>
              <button className="btn primary">Create shipment</button>
            </form>
          </section>
          <section className="panel">
            <h2>Shipment schedule</h2>
            <Table
              rows={data.shipments}
              columns={["vessel", "quote_id", "etd", "eta", "status"]}
            />
          </section>
        </div>
      )}
      {tab === "notifications" && (
        <div className="panel">
          <h2>Delivery log</h2>
          <p className="fineprint">
            Pending configuration means the message is stored but has not been
            sent.
          </p>
          <Table
            rows={data.notifications}
            columns={["audience", "recipient", "subject", "status", "created"]}
          />
        </div>
      )}
      {serviceEdit && (
        <Modal
          title="Update service request"
          onClose={() => setServiceEdit(null)}
        >
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await mutation(
                  "/admin/services/" + serviceEdit.id,
                  "PATCH",
                  formData(e),
                )
              )
                setServiceEdit(null);
            }}
          >
            <Field label="Status">
              <select name="status" defaultValue={serviceEdit.status}>
                {["requested", "reviewing", "cancelled"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Customer-visible response">
              <textarea
                name="result"
                maxLength={5000}
                defaultValue={serviceEdit.result}
              />
            </Field>
            <button className="btn primary">Save response</button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Table({ rows, columns }: { rows: Data[]; columns: string[] }) {
  return rows.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c.replaceAll("_", " ")}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || i}>
              {columns.map((c) => (
                <td key={c}>
                  {r[c] === null ? "Pending" : String(r[c] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty text="No records yet." />
  );
}
