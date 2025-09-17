
'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, CheckCircle2, ChevronRight, ClipboardList, Download, FileText, ListChecks, PlayCircle, Save, Share2, Sparkles, Undo2, Upload, Users, XCircle, Map, Wand2, GraduationCap, BookOpen, Info } from 'lucide-react';

type Citizenship = 'US Citizen' | 'Permanent Resident' | 'International' | 'DACA' | 'Other';

type Prospect = {
  id: string;
  createdAt: number;
  name: string;
  email?: string;
  phone?: string;
  notes?: string;
  age?: number;
  hsGradYear?: number;
  gpa?: number;
  citizenship?: Citizenship;
  state?: string;
  hoursPerWeek?: number;
  interests?: string[];
  priorCredits?: boolean;
  intendsFAFSA?: boolean;
  needsVisa?: boolean;
  startTerm?: 'Fall' | 'Spring' | 'Summer' | 'Rolling';
};

type RuleResult = { id: string; label: string; passed: boolean; details?: string; severity: 'required' | 'recommended' };

const RULES = {
  minAge: 16,
  maxAge: 26,
  minGPA: 2.5,
  allowIntl: true,
  minHoursPerWeek: 10,
  needsFAFSA: true,
  deadlines: { applicationDays: 14, fafsaDays: 30, onboardingDays: 45 },
  checks: { age: true, gpa: true, workHours: true, residency: true },
} as const;

const uid = () => Math.random().toString(36).slice(2, 9);
const fmtDate = (d: Date) => d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const addDays = (base: Date, days: number) => { const d = new Date(base); d.setDate(d.getDate() + days); return d; };
const download = (filename: string, text: string) => {
  const element = document.createElement('a');
  element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(text));
  element.setAttribute('download', filename);
  element.style.display = 'none';
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
};

function evaluateEligibility(p: Prospect): RuleResult[] {
  const results: RuleResult[] = [];
  if (RULES.checks.age) {
    const ok = p.age !== undefined && p.age >= RULES.minAge && p.age <= RULES.maxAge;
    results.push({ id: 'age', label: `Age ${RULES.minAge}-${RULES.maxAge}`, passed: !!ok, details: p.age ? `${p.age} yrs` : 'Unknown', severity: 'required' });
  }
  if (RULES.checks.gpa) {
    const ok = p.gpa !== undefined && p.gpa >= RULES.minGPA;
    results.push({ id: 'gpa', label: `GPA ≥ ${RULES.minGPA}`, passed: !!ok, details: p.gpa !== undefined ? `${p.gpa.toFixed(2)}` : 'Unknown', severity: 'required' });
  }
  if (RULES.checks.workHours) {
    const ok = p.hoursPerWeek !== undefined && p.hoursPerWeek >= RULES.minHoursPerWeek;
    results.push({ id: 'hours', label: `Availability ≥ ${RULES.minHoursPerWeek} hrs/week`, passed: !!ok, details: p.hoursPerWeek !== undefined ? `${p.hoursPerWeek} hrs/wk` : 'Unknown', severity: 'recommended' });
  }
  if (RULES.checks.residency) {
    let ok = true;
    let details = p.citizenship ?? 'Unknown';
    if (!RULES.allowIntl) ok = p.citizenship === 'US Citizen' || p.citizenship === 'Permanent Resident';
    results.push({ id: 'residency', label: RULES.allowIntl ? 'Residency (Intl allowed)' : 'Residency (US/PR)', passed: !!ok, details, severity: RULES.allowIntl ? 'recommended' : 'required' });
  }
  if (p.citizenship === 'US Citizen' || p.citizenship === 'Permanent Resident') {
    results.push({ id: 'fafsa', label: 'FAFSA intent', passed: !!p.intendsFAFSA, details: p.intendsFAFSA ? 'Yes' : 'No/Unknown', severity: 'recommended' });
  }
  return results;
}

function overallStatus(results: RuleResult[]): { status: 'Eligible' | 'Conditional' | 'Ineligible'; score: number } {
  const required = results.filter(r => r.severity === 'required');
  const requiredPass = required.filter(r => r.passed).length;
  const recommended = results.filter(r => r.severity === 'recommended');
  const recPass = recommended.filter(r => r.passed).length;
  const status = requiredPass === required.length ? (recPass === recommended.length ? 'Eligible' : 'Conditional') : 'Ineligible';
  const score = Math.round(((requiredPass + 0.5 * recPass) / (required.length + 0.5 * Math.max(1, recommended.length))) * 100);
  return { status, score };
}

function buildJourney(p: Prospect, evals: RuleResult[]) {
  const today = new Date();
  const phases = [
    { id: 'discover', title: 'Discover & Align', icon: () => <Sparkles className="w-4 h-4" />, items: [
      'Program overview & value alignment',
      p.interests?.length ? `Focus areas: ${p.interests.join(', ')}` : 'Identify interests & goals',
      'Capture initial notes',
    ], due: addDays(today, 3) },
    { id: 'apply', title: 'Apply', icon: () => <ClipboardList className="w-4 h-4" />, items: [
      'Complete application',
      p.gpa !== undefined ? `Upload transcript (GPA ${p.gpa?.toFixed(2)})` : 'Upload transcript',
      p.citizenship ? `Residency: ${p.citizenship}` : 'Confirm residency status',
    ], due: addDays(today, RULES.deadlines.applicationDays) },
    { id: 'funding', title: 'Funding & Eligibility Preservation', icon: () => <ListChecks className="w-4 h-4" />, items: [
      (p.citizenship === 'US Citizen' || p.citizenship === 'Permanent Resident') && RULES.needsFAFSA ? (p.intendsFAFSA ? 'FAFSA planned' : 'Discuss FAFSA & aid options') : 'Scholarships/Alt. funding consult',
      RULES.checks.gpa ? `Maintain GPA ≥ ${RULES.minGPA}` : 'Maintain academic standing',
      p.hoursPerWeek !== undefined ? `Commit ${p.hoursPerWeek}+ hrs/wk` : `Plan ≥ ${RULES.minHoursPerWeek} hrs/wk commitment`,
    ], due: addDays(today, RULES.deadlines.fafsaDays) },
    { id: 'enroll', title: 'Enrollment', icon: () => <Users className="w-4 h-4" />, items: [
      'Offer review & acceptance',
      p.startTerm ? `Enroll for ${p.startTerm} term` : 'Select start term',
      p.priorCredits ? 'Credit transfer evaluation' : '(Optional) Add credit eval if applicable',
    ], due: addDays(today, RULES.deadlines.onboardingDays) },
    { id: 'onboard', title: 'Onboarding & Success Plan', icon: () => <GraduationCap className="w-4 h-4" />, items: [
      'Orientation & kickoff',
      'Assign mentor & success milestones',
      'Set first 30/60/90 day goals',
    ], due: addDays(today, RULES.deadlines.onboardingDays + 7) },
  ];
  const blockers = evals.filter(e => e.severity === 'required' && !e.passed).map(e => `${e.label} (${e.details ?? ''})`);
  const cautions = evals.filter(e => e.severity === 'recommended' && !e.passed).map(e => `${e.label}`);
  return { phases, blockers, cautions };
}

function runTests() {
  const mk = (over: Partial<Prospect>): Prospect => ({ id: 't'+uid(), createdAt: Date.now(), name: 'Test', ...over });
  const cases: Array<{ name: string; input: Prospect; expect: 'Eligible' | 'Conditional' | 'Ineligible' }> = [
    { name: 'Eligible when all required + recommended pass', input: mk({ age: 18, gpa: 3.1, hoursPerWeek: 12, citizenship: 'US Citizen', intendsFAFSA: true }), expect: 'Eligible' },
    { name: 'Conditional when required pass but some recommended fail', input: mk({ age: 18, gpa: 3.1, hoursPerWeek: 5, citizenship: 'US Citizen', intendsFAFSA: false }), expect: 'Conditional' },
    { name: 'Ineligible when a required check fails (GPA)', input: mk({ age: 18, gpa: 2.2, hoursPerWeek: 12, citizenship: 'US Citizen', intendsFAFSA: true }), expect: 'Ineligible' },
    { name: 'Ineligible when a required check fails (Age)', input: mk({ age: 15, gpa: 3.5, hoursPerWeek: 20, citizenship: 'US Citizen', intendsFAFSA: true }), expect: 'Ineligible' },
  ];
  const results = cases.map(c => { const evals = evaluateEligibility(c.input); const { status } = overallStatus(evals); return { name: c.name, got: status, expect: c.expect, pass: status === c.expect }; });
  return results;
}

export default function Page() {
  const [prospect, setProspect] = useState<Prospect>(() => ({ id: uid(), createdAt: Date.now(), name: '' }));
  const [presenter, setPresenter] = useState(false);
  const [importText, setImportText] = useState('');
  const evals = useMemo(() => evaluateEligibility(prospect), [prospect]);
  const { status, score } = useMemo(() => overallStatus(evals), [evals]);
  const journey = useMemo(() => buildJourney(prospect, evals), [prospect, evals]);
  const progressPct = useMemo(() => {
    const keys: (keyof Prospect)[] = ['name','email','phone','age','hsGradYear','gpa','citizenship','state','hoursPerWeek','startTerm'];
    const filled = keys.filter(k => prospect[k] !== undefined && prospect[k] !== '' && prospect[k] !== null).length;
    return Math.round((filled / keys.length) * 100);
  }, [prospect]);
  const setField = <K extends keyof Prospect>(key: K, value: Prospect[K]) => setProspect(prev => ({ ...prev, [key]: value }));
  useEffect(() => { const saved = localStorage.getItem('pcda_prospect_draft'); if (saved) try { setProspect(JSON.parse(saved)); } catch {} }, []);
  useEffect(() => { localStorage.setItem('pcda_prospect_draft', JSON.stringify(prospect)); }, [prospect]);
  const testResults = useMemo(() => runTests(), []);

  return (
    <div className="container-narrow py-6 md:py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="PCDA" className="rounded-2xl w-10 h-10 object-cover" />
          <div>
            <div className="text-xl font-semibold flex items-center gap-2">PCDA Journey <span className="badge badge-secondary">Interactive</span></div>
            <div className="text-sm text-gray-500">Capture answers → map a personalized path → preserve eligibility</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setPresenter(true)} className="btn btn-primary"><PlayCircle className="w-4 h-4" />Presenter Mode</button>
          <button onClick={() => window.print()} className="btn"><FileText className="w-4 h-4" />Print PDF</button>
          <button onClick={() => download((prospect.name || 'prospect').toLowerCase().replace(/\s+/g,'-')+'-pcda.json', JSON.stringify(prospect, null, 2))} className="btn"><Download className="w-4 h-4" />Export JSON</button>
          <details className="relative">
            <summary className="btn cursor-pointer list-none"><Upload className="w-4 h-4" />Import</summary>
            <div className="absolute right-0 mt-2 w-[420px] p-3 card">
              <textarea className="w-full h-40 border border-gray-300 rounded-lg p-2 text-sm" value={importText} onChange={e=>setImportText(e.target.value)} placeholder='{"name":"Taylor","age":18,"gpa":3.1,...}' />
              <div className="mt-2 flex justify-end">
                <button className="btn btn-primary" onClick={() => { try { const obj = JSON.parse(importText); if (!obj || typeof obj !== 'object') throw new Error('Invalid JSON'); setProspect({ ...obj, id: obj.id || uid() }); setImportText(''); } catch(e:any){ alert('Could not import: '+e.message); } }}>Load</button>
              </div>
            </div>
          </details>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left: Questionnaire */}
        <div className="card self-start">
          <div className="card-h">
            <div className="text-lg font-semibold flex items-center gap-2"><ClipboardList className="w-5 h-5" />Prospect Questionnaire</div>
            <div className="text-sm text-gray-500">Ask these live; fill as you go. Auto-saves.</div>
          </div>
          <div className="card-b space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input className="w-full border rounded-lg px-3 py-2" value={prospect.name} onChange={e=>setField('name', e.target.value)} placeholder="Prospect full name" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium mb-1">Email</label><input type="email" className="w-full border rounded-lg px-3 py-2" value={prospect.email||''} onChange={e=>setField('email', e.target.value)} placeholder="name@example.com" /></div>
              <div><label className="block text-sm font-medium mb-1">Phone</label><input className="w-full border rounded-lg px-3 py-2" value={prospect.phone||''} onChange={e=>setField('phone', e.target.value)} placeholder="(555) 555-5555" /></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div><label className="block text-sm font-medium mb-1">Age</label><input type="number" className="w-full border rounded-lg px-3 py-2" value={prospect.age ?? ''} onChange={e=>setField('age', Number(e.target.value))} placeholder="18" /></div>
              <div><label className="block text-sm font-medium mb-1">HS Grad Year</label><input type="number" className="w-full border rounded-lg px-3 py-2" value={prospect.hsGradYear ?? ''} onChange={e=>setField('hsGradYear', Number(e.target.value))} placeholder="2026" /></div>
              <div><label className="block text-sm font-medium mb-1">GPA</label><input type="number" step="0.01" className="w-full border rounded-lg px-3 py-2" value={prospect.gpa ?? ''} onChange={e=>setField('gpa', Number(e.target.value))} placeholder="3.2" /></div>
              <div><label className="block text-sm font-medium mb-1">Availability (hrs/wk)</label><input type="number" className="w-full border rounded-lg px-3 py-2" value={prospect.hoursPerWeek ?? ''} onChange={e=>setField('hoursPerWeek', Number(e.target.value))} placeholder="12" /></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Residency</label>
                <select className="w-full border rounded-lg px-3 py-2" value={prospect.citizenship || ''} onChange={e=>setField('citizenship', e.target.value as Citizenship)}>
                  <option value="" disabled>Select residency</option>
                  <option>US Citizen</option><option>Permanent Resident</option><option>DACA</option><option>International</option><option>Other</option>
                </select>
              </div>
              <div><label className="block text-sm font-medium mb-1">State</label><input className="w-full border rounded-lg px-3 py-2" value={prospect.state||''} onChange={e=>setField('state', e.target.value)} placeholder="e.g., TX" /></div>
              <div>
                <label className="block text-sm font-medium mb-1">Start Term</label>
                <select className="w-full border rounded-lg px-3 py-2" value={prospect.startTerm||''} onChange={e=>setField('startTerm', e.target.value as any)}>
                  <option value="" disabled>Choose term</option>
                  <option>Fall</option><option>Spring</option><option>Summer</option><option>Rolling</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex items-center justify-between border rounded-lg p-3">
                <span><div className="text-sm font-medium">Intends to file FAFSA</div><div className="text-xs text-gray-500">Recommended for US/PR</div></span>
                <input type="checkbox" checked={!!prospect.intendsFAFSA} onChange={e=>setField('intendsFAFSA', e.target.checked)} />
              </label>
              <label className="flex items-center justify-between border rounded-lg p-3">
                <span><div className="text-sm font-medium">Has prior college credits</div><div className="text-xs text-gray-500">Optional transfer eval</div></span>
                <input type="checkbox" checked={!!prospect.priorCredits} onChange={e=>setField('priorCredits', e.target.checked)} />
              </label>
              <label className="flex items-center justify-between border rounded-lg p-3">
                <span><div className="text-sm font-medium">Needs visa support</div><div className="text-xs text-gray-500">For international only</div></span>
                <input type="checkbox" checked={!!prospect.needsVisa} onChange={e=>setField('needsVisa', e.target.checked)} />
              </label>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Interest Areas (comma-separated)</label>
              <input className="w-full border rounded-lg px-3 py-2" value={(prospect.interests||[]).join(', ')} onChange={e=>setField('interests', e.target.value.split(',').map(s=>s.trim()).filter(Boolean))} placeholder="e.g., Business, CS, Healthcare" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Notes</label>
              <textarea className="w-full border rounded-lg px-3 py-2 h-24" value={prospect.notes||''} onChange={e=>setField('notes', e.target.value)} placeholder="Anything that will help tailor the journey" />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <div className="flex-1">
                <div className="text-xs text-gray-500 mb-1">Completion</div>
                <div className="progress"><span style={{ width: progressPct + '%' }} /></div>
              </div>
              <span className="badge badge-secondary">{progressPct}%</span>
            </div>
          </div>
        </div>

        {/* Right: Live Journey & Eligibility */}
        <div className="space-y-6">
          <div className="card">
            <div className="card-h">
              <div className="text-lg font-semibold flex items-center gap-2"><ListChecks className="w-5 h-5" />Eligibility Status</div>
              <div className="text-sm text-gray-500">Real-time pass/fail and recommendations.</div>
            </div>
            <div className="card-b space-y-3">
              <div className="flex items-center gap-3">
                <span className={'badge ' + (status==='Eligible'?'badge-default':status==='Conditional'?'badge-secondary':'badge-danger')}>{status}</span>
                <div className="w-56"><div className="progress"><span style={{ width: score + '%' }} /></div></div>
                <span className="text-sm text-gray-500">Fit score {score}%</span>
              </div>
              <div className="space-y-2">
                {evals.map((e) => (
                  <div key={e.id} className={"flex items-center justify-between text-sm border rounded-lg px-3 py-2 " + (e.passed ? "border-green-200" : e.severity==='required' ? "border-red-200" : "border-amber-200")}>
                    <div className="flex items-center gap-2">
                      {e.passed ? <CheckCircle2 className="w-4 h-4"/> : <XCircle className="w-4 h-4"/>}
                      <span>{e.label}</span>
                      <span className="badge badge-secondary ml-1">{e.severity}</span>
                    </div>
                    <div className="text-gray-500">{e.details}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <div className="text-lg font-semibold flex items-center gap-2"><Map className="w-5 h-5" />Journey Map</div>
              <div className="text-sm text-gray-500">Phases, tasks, and due dates tailored to this prospect.</div>
            </div>
            <div className="card-b">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {journey.phases.map((ph) => (
                  <div key={ph.id} className="card border-dashed">
                    <div className="card-h flex flex-row items-center justify-between">
                      <div className="text-base font-semibold flex items-center gap-2">{<ph.icon />}{ph.title}</div>
                      <span className="badge badge-secondary flex items-center"><Calendar className="w-3 h-3 mr-1" />Due {fmtDate(ph.due)}</span>
                    </div>
                    <div className="card-b">
                      <ul className="list-disc ml-5 text-sm tight">
                        {ph.items.map((it: any, idx: number) => <li key={idx}>{it}</li>)}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid md:grid-cols-2 gap-4">
                <div className="card">
                  <div className="card-h"><div className="text-sm font-semibold flex items-center gap-2"><Wand2 className="w-4 h-4" />Focus Next</div></div>
                  <div className="card-b text-sm">
                    {journey.blockers.length === 0 && journey.cautions.length === 0 ? (
                      <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />No blockers detected — proceed to Apply.</div>
                    ) : (
                      <ul className="list-disc ml-5 space-y-1">
                        {journey.blockers.map((b: string, i: number) => <li key={"b"+i} className="text-red-600">Blocker: {b}</li>)}
                        {journey.cautions.map((c: string, i: number) => <li key={"c"+i}>Improve: {c}</li>)}
                      </ul>
                    )}
                  </div>
                </div>
                <div className="card">
                  <div className="card-h"><div className="text-sm font-semibold flex items-center gap-2"><Share2 className="w-4 h-4" />Share</div></div>
                  <div className="card-b text-sm space-y-2">
                    <div>Use <span className="font-medium">Print PDF</span> (header) to generate a leave-behind. Export JSON to resume later.</div>
                    <div className="text-gray-500">Tip: include parent/guardian on PDF if prospect is a minor.</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Test Suite results */}
          <div className="card">
            <div className="card-h">
              <div className="text-lg font-semibold flex items-center gap-2"><ListChecks className="w-5 h-5" />Test Suite</div>
              <div className="text-sm text-gray-500">Validates eligibility/status logic with multiple scenarios.</div>
            </div>
            <div className="card-b">
              <ul className="text-sm space-y-2">
                {testResults.map((r, i) => (
                  <li key={i} className={"flex items-center justify-between border rounded-lg px-3 py-2 " + (r.pass ? "border-green-200" : "border-red-200")}>
                    <span className="flex-1">{r.name}</span>
                    <span className="mx-2 text-gray-500">got: {r.got}</span>
                    <span className="mx-2">expected: {r.expect}</span>
                    {r.pass ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Presenter Overlay */}
      <AnimatePresence>
        {presenter && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 bg-white z-50 p-6 md:p-12 overflow-auto">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <Map className="w-6 h-6" />
                <div>
                  <div className="font-semibold">PCDA Presentation</div>
                  <div className="text-xs text-gray-500">Use ←/→ to navigate, Esc to exit</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button className="btn" onClick={() => window.print()}><FileText className="w-4 h-4" />Print PDF</button>
                <button className="btn btn-primary" onClick={() => setPresenter(false)}><Undo2 className="w-4 h-4" />Exit</button>
              </div>
            </div>

            <Slides prospect={prospect} evals={evals} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Slides({ prospect, evals }: { prospect: Prospect; evals: RuleResult[] }) {
  const { status, score } = overallStatus(evals);
  const blocks = [
    { title: `PCDA Pathway for ${prospect.name || 'Prospect'}`, subtitle: 'Personalized journey & eligibility plan', content: (
      <div className="space-y-4">
        <div className="text-lg">We tailored this path based on your goals, timeline, and requirements.</div>
        <div className="flex items-center gap-3">
          <span className={'badge ' + (status==='Eligible'?'badge-default':status==='Conditional'?'badge-secondary':'badge-danger')}>{status}</span>
          <div className="w-52"><div className="progress"><span style={{ width: score + '%' }} /></div></div>
          <span className="text-sm text-gray-500">Fit score: {score}%</span>
        </div>
      </div>
    )},
  ];
  return (
    <div className="mx-auto w-full max-w-5xl">
      {blocks.map((b,i)=>(
        <div key={i} className="card mb-6">
          <div className="card-h"><div className="text-2xl font-semibold flex items-center gap-2"><BookOpen className="w-6 h-6"/>{b.title}</div><div className="text-gray-500">{b.subtitle}</div></div>
          <div className="card-b">{b.content}</div>
        </div>
      ))}
    </div>
  );
}
