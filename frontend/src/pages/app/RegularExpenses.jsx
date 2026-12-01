import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppButton, PageHeader } from '../../components/shared/SharedComponents';
import { useHousehold } from '../../context/HouseholdContext';
import { apiFetch } from '../../services/api';
import { EXPENSE_CATEGORIES } from './expenseCategories';
import { createMonthlyReportCsv } from './monthlyReportExport';
import './RegularExpenses.css';

const API = '/api/expense-automation';
const localDate = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const emptyForm = () => ({ label: '', amount: '', category: 'RENT', nextDue: localDate(), active: true });
const money = (value) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'MAD' }).format(value);
const date = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('en-GB');
const month = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

async function request(path, options = {}) {
  const response = await apiFetch(`${API}/${path}`, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || data.message || 'Could not connect to the server.');
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export default function RegularExpenses() {
  const navigate = useNavigate();
  const { household } = useHousehold();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [reportId, setReportId] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function load() {
      try {
        const [plans, bills, reports] = await Promise.all([
          request('plans', { signal: controller.signal }),
          request('bills', { signal: controller.signal }),
          request('reports', { signal: controller.signal }),
        ]);
        if (!controller.signal.aborted) setData({ plans, bills, reports });
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      }
      if (!controller.signal.aborted) timer = setTimeout(load, 60_000);
    }
    load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [household?.id, reload]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await request(form.id ? `plans/${form.id}` : 'plans', {
        method: form.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      setForm(null);
      setReload((previous) => previous + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function pay(bill) {
    if (!window.confirm(`Confirm that you paid ${money(bill.amount)} for “ ${bill.label} ”? The expense will be split equally among current household members.`)) return;
    setBusy(true);
    setError('');
    try {
      const result = await request(`bills/${bill.id}/pay`, { method: 'POST' });
      navigate(`/expenses/${result.expenseId}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const selectedReport = data?.reports.find((report) => String(report.id) === reportId) || data?.reports[0];
  const today = localDate();

  function exportReport() {
    if (!selectedReport) return;
    setError('');
    try {
      const content = createMonthlyReportCsv(selectedReport, household?.name);
      const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      try {
        link.href = url;
        link.download = `cohabit-monthly-report-${selectedReport.period.slice(0, 7)}.csv`;
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setError('Could not export the report. Please try again.');
    }
  }

  return (
    <div className="regular-expenses page-fade">
      <PageHeader title="Recurring expenses" subtitle="Rent, Internet and monthly bills"
        action={<AppButton variant="ghost" onClick={() => navigate('/expenses')}>All expenses</AppButton>} />
      {error && <p className="form-error" role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading…</p>}
      <section className="app-card">
        <div className="regular-section-heading">
          <h2>Recurring bills</h2>
          <AppButton onClick={() => setForm(emptyForm())} disabled={busy}>Add a recurring expense</AppButton>
        </div>
        <p>Bills are created three days before they are due. Dates that do not exist in a month use its last day.</p>
        {data?.plans.length === 0 && <p>No recurring bills configured.</p>}
        <ul className="regular-list">
          {data?.plans.map((plan) => (
            <li key={plan.id}>
              <div><strong>{plan.label}</strong>
                <span>{money(plan.amount)} · {EXPENSE_CATEGORIES[plan.category]} · {plan.active ? `Next due date ${date(plan.nextDue)}` : 'Paused'}</span>
              </div>
              <AppButton variant="ghost" size="sm" disabled={busy}
                onClick={() => setForm({ ...plan, nextDue: plan.nextDue < today ? today : plan.nextDue })}>Edit</AppButton>
            </li>
          ))}
        </ul>
        {form && (
          <form className="app-form regular-form" onSubmit={save}>
            <h3>{form.id ? 'Edit recurring bill' : 'New monthly bill'}</h3>
            <label className="app-form-group">
              <span className="app-form-label">Name</span>
              <input className="app-form-input" required maxLength={150} placeholder="Rent, Internet…"
                value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} />
            </label>
            <div className="regular-fields">
              <label className="app-form-group">
                <span className="app-form-label">Monthly amount (MAD)</span>
                <input className="app-form-input" type="number" min="0.01" max="9999999999.99" step="0.01" required
                  value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
              </label>
              <label className="app-form-group">
                <span className="app-form-label">Category</span>
                <select className="app-form-select" value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}>
                  {Object.entries(EXPENSE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="app-form-group">
                <span className="app-form-label">Next monthly due date</span>
                <input className="app-form-input" type="date" required min={today.slice(0, 7) + '-01'}
                  value={form.nextDue} onChange={(event) => setForm({ ...form, nextDue: event.target.value })} />
              </label>
            </div>
            <label className="regular-active">
              <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />
              Generate upcoming bills
            </label>
            {form.id && <p>Changes apply to upcoming unpaid bills. Pausing stops future generation. Existing bills remain payable.</p>}
            <div className="regular-section-heading">
              <AppButton type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</AppButton>
              <AppButton variant="ghost" disabled={busy} onClick={() => setForm(null)}>Cancel</AppButton>
            </div>
          </form>
        )}
      </section>

      <section className="app-card">
        <h2>To pay</h2>
        <p>Select a bill after paying it. You will be recorded as the payer and its cost will be split equally among current members.</p>
        {data?.bills.length === 0 && <p>No pending bills.</p>}
        <ul className="regular-list">
          {data?.bills.map((bill) => (
            <li key={bill.id}>
              <div><strong>{bill.label} · {money(bill.amount)}</strong>
                <span className={bill.dueDate < today ? 'text-danger' : ''}>
                  {bill.dueDate < today ? 'Overdue · ' : ''}Due on {date(bill.dueDate)}
                </span>
              </div>
              <AppButton size="sm" onClick={() => pay(bill)} disabled={busy}>I paid this bill</AppButton>
            </li>
          ))}
        </ul>
        <p>Reminders are sent three days before the due date, on the due date and weekly while unpaid. Outstanding shares receive a reminder after seven days, then weekly.</p>
      </section>

      <section className="app-card">
        <div className="regular-section-heading">
          <h2>Monthly reports</h2>
          {data?.reports.length > 0 && (
            <div className="regular-report-actions">
              <select className="app-form-select regular-report-select" aria-label="Report month"
                value={selectedReport?.id || ''} onChange={(event) => setReportId(event.target.value)}>
                {data.reports.map((report) => <option key={report.id} value={report.id}>{month(report.period)}</option>)}
              </select>
              <AppButton variant="ghost" size="sm" onClick={exportReport} disabled={!selectedReport}>
                Export CSV
              </AppButton>
            </div>
          )}
        </div>
        <p>A report is generated at the start of each month from the previous month’s recorded expenses. Pending bills appear under “To pay”.</p>
        {data?.reports.length === 0 && <p>The first report will be available after the next scheduled update.</p>}
        {selectedReport && (
          <>
            <p className="regular-report-total">{money(selectedReport.total)} · {selectedReport.expenseCount} expenses</p>
            <ul className="regular-list">
              {selectedReport.categories.map((entry) => (
                <li key={entry.category}><span>{EXPENSE_CATEGORIES[entry.category] || entry.category}</span><strong>{money(entry.amount)}</strong></li>
              ))}
            </ul>
            <p>This report preserves the amounts recorded when it was generated.</p>
          </>
        )}
      </section>
    </div>
  );
}
