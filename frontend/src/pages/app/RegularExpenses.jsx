import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppButton, PageHeader } from '../../components/shared/SharedComponents';
import { useHousehold } from '../../context/HouseholdContext';
import { apiFetch } from '../../services/api';
import { EXPENSE_CATEGORIES } from './expenseCategories';
import './RegularExpenses.css';

const API = '/api/expense-automation';
const localDate = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const emptyForm = () => ({ label: '', amount: '', category: 'RENT', nextDue: localDate(), active: true });
const money = (value) => new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' }).format(value);
const date = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('fr-MA');
const month = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('fr-MA', { month: 'long', year: 'numeric' });

async function request(path, options = {}) {
  const response = await apiFetch(`${API}/${path}`, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || data.message || 'Impossible de joindre le serveur.');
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
    if (!window.confirm(`Confirmer que vous avez payé ${money(bill.amount)} pour « ${bill.label} » ? La dépense sera répartie à parts égales entre les membres actuels du foyer.`)) return;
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

  return (
    <div className="regular-expenses page-fade">
      <PageHeader title="Dépenses régulières" subtitle="Loyer, Internet et charges mensuelles"
        action={<AppButton variant="ghost" onClick={() => navigate('/expenses')}>Toutes les dépenses</AppButton>} />
      {error && <p className="form-error" role="alert">{error}</p>}
      {!data && !error && <p role="status">Chargement…</p>}
      <section className="app-card">
        <div className="regular-section-heading">
          <h2>Charges régulières</h2>
          <AppButton onClick={() => setForm(emptyForm())} disabled={busy}>Ajouter une dépense régulière</AppButton>
        </div>
        <p>Les échéances sont créées trois jours avant leur date limite. Les jours absents d’un mois sont ramenés au dernier jour du mois.</p>
        {data?.plans.length === 0 && <p>Aucune charge régulière configurée.</p>}
        <ul className="regular-list">
          {data?.plans.map((plan) => (
            <li key={plan.id}>
              <div><strong>{plan.label}</strong>
                <span>{money(plan.amount)} · {EXPENSE_CATEGORIES[plan.category]} · {plan.active ? `Prochaine échéance le ${date(plan.nextDue)}` : 'En pause'}</span>
              </div>
              <AppButton variant="ghost" size="sm" disabled={busy}
                onClick={() => setForm({ ...plan, nextDue: plan.nextDue < today ? today : plan.nextDue })}>Modifier</AppButton>
            </li>
          ))}
        </ul>
        {form && (
          <form className="app-form regular-form" onSubmit={save}>
            <h3>{form.id ? 'Modifier la charge' : 'Nouvelle charge mensuelle'}</h3>
            <label className="app-form-group">
              <span className="app-form-label">Nom</span>
              <input className="app-form-input" required maxLength={150} placeholder="Loyer, Internet…"
                value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} />
            </label>
            <div className="regular-fields">
              <label className="app-form-group">
                <span className="app-form-label">Montant mensuel (MAD)</span>
                <input className="app-form-input" type="number" min="0.01" max="9999999999.99" step="0.01" required
                  value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
              </label>
              <label className="app-form-group">
                <span className="app-form-label">Catégorie</span>
                <select className="app-form-select" value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}>
                  {Object.entries(EXPENSE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="app-form-group">
                <span className="app-form-label">Prochaine échéance mensuelle</span>
                <input className="app-form-input" type="date" required min={today.slice(0, 7) + '-01'}
                  value={form.nextDue} onChange={(event) => setForm({ ...form, nextDue: event.target.value })} />
              </label>
            </div>
            <label className="regular-active">
              <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />
              Générer les prochaines échéances
            </label>
            {form.id && <p>Les nouvelles conditions s’appliquent aux échéances à venir non payées. La pause arrête les prochaines générations. Les échéances déjà créées restent à payer.</p>}
            <div className="regular-section-heading">
              <AppButton type="submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</AppButton>
              <AppButton variant="ghost" disabled={busy} onClick={() => setForm(null)}>Annuler</AppButton>
            </div>
          </form>
        )}
      </section>

      <section className="app-card">
        <h2>À payer</h2>
        <p>Sélectionnez une échéance après l’avoir payée. Vous serez enregistré comme payeur et le montant sera réparti à parts égales entre les membres actuels.</p>
        {data?.bills.length === 0 && <p>Aucune échéance en attente.</p>}
        <ul className="regular-list">
          {data?.bills.map((bill) => (
            <li key={bill.id}>
              <div><strong>{bill.label} · {money(bill.amount)}</strong>
                <span className={bill.dueDate < today ? 'text-danger' : ''}>
                  {bill.dueDate < today ? 'En retard · ' : ''}Échéance le {date(bill.dueDate)}
                </span>
              </div>
              <AppButton size="sm" onClick={() => pay(bill)} disabled={busy}>J’ai payé</AppButton>
            </li>
          ))}
        </ul>
        <p>Rappel trois jours avant l’échéance, à l’échéance puis chaque semaine si elle reste impayée. Les parts à rembourser font l’objet d’un rappel après sept jours, puis chaque semaine.</p>
      </section>

      <section className="app-card">
        <div className="regular-section-heading">
          <h2>Récapitulatifs mensuels</h2>
          {data?.reports.length > 0 && (
            <select className="app-form-select regular-report-select" aria-label="Mois du récapitulatif"
              value={selectedReport?.id || ''} onChange={(event) => setReportId(event.target.value)}>
              {data.reports.map((report) => <option key={report.id} value={report.id}>{month(report.period)}</option>)}
            </select>
          )}
        </div>
        <p>Un récapitulatif est généré au début de chaque mois, à partir des dépenses enregistrées du mois précédent. Les échéances en attente sont visibles dans « À payer ».</p>
        {data?.reports.length === 0 && <p>Le premier récapitulatif sera disponible après le prochain traitement automatique.</p>}
        {selectedReport && (
          <>
            <p className="regular-report-total">{money(selectedReport.total)} · {selectedReport.expenseCount} dépenses</p>
            <ul className="regular-list">
              {selectedReport.categories.map((entry) => (
                <li key={entry.category}><span>{EXPENSE_CATEGORIES[entry.category] || entry.category}</span><strong>{money(entry.amount)}</strong></li>
              ))}
            </ul>
            <p>Ce récapitulatif conserve les montants au moment de sa génération.</p>
          </>
        )}
      </section>
    </div>
  );
}
