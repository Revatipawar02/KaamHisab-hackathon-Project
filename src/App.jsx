import { useEffect, useMemo, useRef, useState } from "react";
import {
  Mic, MicOff, Volume2, Wallet, TrendingUp, Clock3, Plus,
  History, Languages, CheckCircle2, CircleAlert, Trash2,
  BriefcaseBusiness, IndianRupee, Sparkles, X, Pencil, Headphones
} from "lucide-react";

const STORAGE_KEY = "kaamhisab_records_v1";
const LANGUAGES = [
  { value: "mr-IN", label: "मराठी" },
  { value: "hi-IN", label: "हिन्दी" },
  { value: "en-IN", label: "English" }
];

const starterExamples = [
  "आज रमेशच्या घरी तीन तास प्लंबिंगचं काम केलं. आठशे रुपये ठरले, तीनशे रुपये मिळाले.",
  "आज शर्मा जी के घर पेंटिंग का काम किया। 1500 रुपये तय हुए, 500 रुपये मिले।",
  "I repaired a fan for Amit today. Total payment 700 rupees, received 200."
];

function loadRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function amountFromWords(text) {
  const normalized = text.toLowerCase();
  const wordAmounts = [
    [/आठ\s*सौ|आठशे|आठशे रुपये|eight hundred/g, 800],
    [/तीन\s*सौ|तीनशे|three hundred/g, 300],
    [/पाँच\s*सौ|पांच\s*सौ|पाचशे|five hundred/g, 500],
    [/एक\s*हजार|हज़ार|हजार|one thousand/g, 1000],
    [/सात\s*सौ|सातशे|seven hundred/g, 700],
    [/पंद्रह\s*सौ|पंधराशे|fifteen hundred/g, 1500],
    [/दो\s*सौ|दोनशे|two hundred/g, 200],
    [/चार\s*सौ|चारशे|four hundred/g, 400],
    [/नौ\s*सौ|नऊशे|nine hundred/g, 900]
  ];
  const found = [];
  for (const [pattern, value] of wordAmounts) {
    if (pattern.test(normalized)) found.push(value);
  }
  const numeric = [...normalized.matchAll(/(?:₹\s*)?(\d{2,6})(?:\s* रुपये|\s* rupees|\s* rs)?/gi)]
    .map((match) => Number(match[1]));
  return [...numeric, ...found];
}

function parseWorkEntry(transcript) {
  const text = transcript.trim();
  const amounts = amountFromWords(text);
  const total = amounts[0] || 0;
  const received = amounts[1] || 0;
  const hoursMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:तास|घंटे|घंटा|hours?|hrs?)/i);
  const wordHours = /तीन\s*तास|तीन\s*घंटे|three hours/i.test(text) ? 3 : 0;

  let customer = "";
  const customerPatterns = [
    /([अ-हऀ-ॿA-Za-z]+)\s*(?:च्या घरी|के घर|के यहाँ|की दुकान|च्या दुकानात)/i,
    /(?:for|at)\s+([A-Za-z][A-Za-z ]{1,24}?)(?:\s+(?:today|yesterday|for|at)|[,.]|$)/i
  ];
  for (const pattern of customerPatterns) {
    const match = text.match(pattern);
    if (match?.[1]) { customer = match[1].trim(); break; }
  }
  if (!customer) {
    const nameMatch = text.match(/(?:रमेश|अमित|शर्मा जी|राहुल|सुरेश)/i);
    if (nameMatch) customer = nameMatch[0];
  }

  const workKeywords = [
    ["plumbing", /plumb|प्लंब|नळ|नल/i],
    ["Painting", /paint|पेंट|रंगकाम/i],
    ["Electrical repair", /electric|fan|wire|इलेक्ट्र|पंखा|वायर/i],
    ["Cleaning", /clean|सफाई|स्वच्छता/i],
    ["Other work", /काम|work|repair|दुरुस्त/i]
  ];
  const work = workKeywords.find(([, pattern]) => pattern.test(text))?.[0] || "General work";

  return {
    customer,
    work,
    hours: hoursMatch ? Number(hoursMatch[1]) : wordHours,
    total: String(total || ""),
    received: String(received || ""),
    transcript: text
  };
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

function speak(text, lang) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang || "hi-IN";
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function App() {
  const [records, setRecords] = useState(loadRecords);
  const [language, setLanguage] = useState("mr-IN");
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState({
    customer: "", work: "", hours: "", total: "", received: ""
  });
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }, [records]);

  useEffect(() => () => {
    recognitionRef.current?.stop?.();
    window.speechSynthesis?.cancel?.();
  }, []);

  const totals = useMemo(() => records.reduce((sum, record) => ({
    agreed: sum.agreed + Number(record.total || 0),
    received: sum.received + Number(record.received || 0),
    pending: sum.pending + Math.max(0, Number(record.total || 0) - Number(record.received || 0))
  }), { agreed: 0, received: 0, pending: 0 }), [records]);

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function useTranscript(text) {
    setTranscript(text);
    const parsed = parseWorkEntry(text);
    setDraft({
      customer: parsed.customer,
      work: parsed.work,
      hours: parsed.hours ? String(parsed.hours) : "",
      total: parsed.total,
      received: parsed.received
    });
    setNotice("We understood your voice note. Please check the details before saving.");
  }

  function startListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setNotice("Speech recognition is not available in this browser. Type your work details below instead.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    let finalText = "";
    recognition.onstart = () => {
      setListening(true);
      setNotice("Listening… Speak naturally after the beep.");
    };
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const phrase = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += phrase;
        else interim += phrase;
      }
      setTranscript(finalText || interim);
      if (finalText) useTranscript(finalText);
    };
    recognition.onerror = (event) => {
      setNotice(`Microphone message: ${event.error}. You can type the details instead.`);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setNotice("Could not start the microphone. Please try again or type your details.");
    }
  }

  function saveRecord(event) {
    event.preventDefault();
    const total = Number(draft.total);
    const received = Number(draft.received);
    if (!draft.customer.trim() || !draft.work.trim() || !total || total < 0 ||
        draft.received === "" || received < 0 || received > total) {
      setNotice("Please add a customer, work description and valid payment amounts. Received cannot exceed total.");
      return;
    }
    const record = {
      id: editingId || makeId(),
      customer: draft.customer.trim(),
      work: draft.work.trim(),
      hours: Number(draft.hours) || 0,
      total,
      received,
      transcript,
      date: editingId ? records.find((item) => item.id === editingId)?.date || new Date().toISOString() : new Date().toISOString()
    };
    setRecords((current) => editingId
      ? current.map((item) => item.id === editingId ? record : item)
      : [record, ...current]);
    setDraft({ customer: "", work: "", hours: "", total: "", received: "" });
    setTranscript("");
    setEditingId(null);
    setNotice(editingId ? "Your work record has been updated." : "Work record saved successfully.");
  }

  function editRecord(record) {
    setEditingId(record.id);
    setDraft({
      customer: record.customer, work: record.work, hours: String(record.hours || ""),
      total: String(record.total), received: String(record.received)
    });
    setTranscript(record.transcript || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteRecord(id) {
    setRecords((current) => current.filter((item) => item.id !== id));
    setNotice("Record deleted.");
  }

  function askPending() {
    const response = `तुमचे एकूण ${totals.pending} रुपये बाकी आहेत.`;
    speak(response, language);
    setNotice(response);
  }

  const selectedLanguage = LANGUAGES.find((item) => item.value === language)?.label;

  return (
    <div className="min-h-screen">
      <header className="border-b border-teal-900/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-teal-700 text-white shadow-sm"><Wallet size={23} /></div>
            <div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900">Kaam<span className="text-teal-700">Hisab</span></div>
              <div className="text-xs text-slate-500">Your work. Your earnings. Just speak.</div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <Languages size={16} className="text-teal-700" />
            <select aria-label="Choose voice language" value={language} onChange={(e) => setLanguage(e.target.value)} className="max-w-28 bg-transparent text-sm font-semibold outline-none">
              {LANGUAGES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        <section className="mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 p-6 text-white shadow-lg sm:p-8">
          <div className="relative z-10 grid gap-6 md:grid-cols-[1.3fr_0.7fr] md:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-50"><Sparkles size={14} /> SIMPLE VOICE-BASED WORK DIARY</div>
              <h1 className="max-w-xl text-3xl font-black leading-tight sm:text-4xl">कामाची नोंद करा. पैसे लक्षात ठेवा.</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-teal-50 sm:text-base">Speak in Marathi, Hindi or English. Keep track of your jobs, payments and pending money without writing everything down.</p>
              <button onClick={() => document.getElementById("voice-entry")?.scrollIntoView({ behavior: "smooth" })} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-teal-800 shadow-sm transition hover:bg-teal-50">
                <Mic size={17} /> Add work by voice
              </button>
            </div>
            <div className="hidden justify-center md:flex">
              <div className="grid h-44 w-44 place-items-center rounded-full border border-white/25 bg-white/10">
                <div className="grid h-32 w-32 place-items-center rounded-full bg-white text-teal-700 shadow-xl"><Mic size={52} /></div>
              </div>
            </div>
          </div>
        </section>

        <section className="mb-7 grid gap-3 sm:grid-cols-3">
          <StatCard title="Total work value" value={formatMoney(totals.agreed)} icon={<BriefcaseBusiness size={19} />} tint="teal" />
          <StatCard title="Money received" value={formatMoney(totals.received)} icon={<TrendingUp size={19} />} tint="blue" />
          <StatCard title="Still pending" value={formatMoney(totals.pending)} icon={<Clock3 size={19} />} tint="amber" />
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <section id="voice-entry" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-teal-700">Step 1 · Speak</div>
                <h2 className="mt-1 text-xl font-extrabold text-slate-900">{editingId ? "Edit work record" : "Add today's work"}</h2>
                <p className="mt-1 text-sm text-slate-500">Choose a language and tell us what work you did.</p>
              </div>
              {editingId && <button onClick={() => { setEditingId(null); setDraft({ customer: "", work: "", hours: "", total: "", received: "" }); setTranscript(""); }} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18}/></button>}
            </div>

            <div className="rounded-2xl bg-teal-50 p-4 text-center">
              <div className="mb-3 text-sm font-semibold text-teal-900">Speak in {selectedLanguage}</div>
              <button onClick={startListening} className={`mx-auto grid h-20 w-20 place-items-center rounded-full text-white shadow-lg transition active:scale-95 ${listening ? "animate-pulse bg-rose-500" : "bg-teal-700 hover:bg-teal-800"}`} aria-label={listening ? "Stop recording" : "Start voice recording"}>
                {listening ? <MicOff size={31} /> : <Mic size={31} />}
              </button>
              <div className="mt-3 text-sm font-bold text-teal-900">{listening ? "Listening… tap to stop" : "Tap to speak"}</div>
              <p className="mt-1 text-xs text-teal-700">Allow microphone access when your browser asks.</p>
            </div>

            <div className="mt-4">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">What we heard / typed</label>
              <textarea value={transcript} onChange={(e) => { setTranscript(e.target.value); const parsed = parseWorkEntry(e.target.value); setDraft({ customer: parsed.customer, work: parsed.work, hours: parsed.hours ? String(parsed.hours) : "", total: parsed.total, received: parsed.received }); }} rows={3} placeholder="Your spoken words will appear here. You can also type…" className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100" />
              <div className="mt-2 flex flex-wrap gap-2">
                {starterExamples.map((example, index) => <button key={index} onClick={() => useTranscript(example)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800">Try example {index + 1}</button>)}
              </div>
            </div>

            <form onSubmit={saveRecord} className="mt-5 border-t border-slate-100 pt-5">
              <div className="mb-4">
                <div className="text-xs font-bold uppercase tracking-widest text-teal-700">Step 2 · Check details</div>
                <p className="mt-1 text-sm text-slate-500">Review the details before saving. You can correct anything.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Customer name" value={draft.customer} onChange={(v) => updateDraft("customer", v)} placeholder="e.g. Ramesh" />
                <Field label="Work done" value={draft.work} onChange={(v) => updateDraft("work", v)} placeholder="e.g. Plumbing" />
                <Field label="Hours (optional)" value={draft.hours} onChange={(v) => updateDraft("hours", v)} placeholder="e.g. 3" type="number" />
                <Field label="Total agreed (₹)" value={draft.total} onChange={(v) => updateDraft("total", v)} placeholder="e.g. 800" type="number" />
                <Field label="Amount received (₹)" value={draft.received} onChange={(v) => updateDraft("received", v)} placeholder="e.g. 300" type="number" />
                <div className="flex items-end">
                  <div className="w-full rounded-xl bg-amber-50 px-4 py-3">
                    <div className="text-xs font-semibold text-amber-800">Pending amount</div>
                    <div className="mt-1 text-xl font-extrabold text-amber-900">{formatMoney(Math.max(0, Number(draft.total || 0) - Number(draft.received || 0)))}</div>
                  </div>
                </div>
              </div>
              <button type="submit" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800">
                <CheckCircle2 size={18} /> {editingId ? "Update work record" : "Save work record"}
              </button>
            </form>
            {notice && <div role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm text-teal-900"><CircleAlert size={17} className="mt-0.5 shrink-0" />{notice}</div>}
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-teal-700">Step 3 · Track</div>
                <h2 className="mt-1 text-xl font-extrabold text-slate-900">Recent work</h2>
                <p className="mt-1 text-sm text-slate-500">Your saved work and payment history.</p>
              </div>
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600"><History size={20}/></div>
            </div>
            <button onClick={askPending} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-bold text-teal-800 transition hover:bg-teal-100">
              <Volume2 size={17}/> Ask: How much money is pending?
            </button>
            <div className="mt-5 space-y-3">
              {records.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400"><History size={23}/></div>
                  <div className="mt-3 font-bold text-slate-700">No work added yet</div>
                  <p className="mt-1 text-sm text-slate-500">Your saved work entries will appear here.</p>
                </div>
              ) : records.map((record) => {
                const pending = Math.max(0, Number(record.total) - Number(record.received));
                return (
                  <article key={record.id} className="rounded-2xl border border-slate-200 p-4 transition hover:border-teal-200">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">{record.customer}</div>
                        <div className="mt-0.5 text-sm text-slate-500">{record.work}{record.hours ? ` · ${record.hours} hours` : ""}</div>
                        <div className="mt-1 text-xs text-slate-400">{new Date(record.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button onClick={() => editRecord(record)} aria-label="Edit record" className="rounded-lg p-2 text-slate-400 hover:bg-teal-50 hover:text-teal-700"><Pencil size={16}/></button>
                        <button onClick={() => deleteRecord(record.id)} aria-label="Delete record" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={16}/></button>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
                      <MiniAmount label="Total" value={record.total}/>
                      <MiniAmount label="Received" value={record.received}/>
                      <MiniAmount label="Pending" value={pending} highlight/>
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="mt-5 text-center text-xs leading-5 text-slate-400">Your records are saved in this browser on this device. Clearing browser data may remove them.</p>
          </section>
        </div>

        <footer className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-200 py-5 text-xs text-slate-400 sm:flex-row">
          <span>© 2026 KaamHisab · A voice-first work diary prototype</span>
          <span className="inline-flex items-center gap-1"><Headphones size={13}/> Built for multilingual access in India</span>
        </footer>
      </main>
    </div>
  );
}

function StatCard({ title, value, icon, tint }) {
  const tones = {
    teal: "bg-teal-50 text-teal-700",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700"
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500">{title}</span>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${tones[tint]}`}>{icon}</span>
      </div>
      <div className="mt-3 text-2xl font-black tracking-tight text-slate-900">{value}</div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-slate-600">{label}</span>
      <input type={type} min={type === "number" ? "0" : undefined} step={type === "number" ? "any" : undefined} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none transition placeholder:text-slate-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-100"/>
    </label>
  );
}

function MiniAmount({ label, value, highlight = false }) {
  return (
    <div>
      <div className="text-[11px] font-medium text-slate-400">{label}</div>
      <div className={`mt-1 text-sm font-extrabold ${highlight ? "text-amber-700" : "text-slate-800"}`}>{formatMoney(value)}</div>
    </div>
  );
}
