/**
 * University Portal System - Registration Periods (Admin)
 * Copyright (c) 2026 Mazen Hossam. All Rights Reserved.
 *
 * Superadmin page to create / edit / activate enrollment windows.
 * Backed by registrationAPI (services/api.js) → /api/registration.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { registrationAPI } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useFeedback } from '../../context/FeedbackContext';
import './RegistrationPeriods.css';

const SEMESTERS = ['Fall', 'Spring', 'Summer'];
const ALL_YEARS = [1, 2, 3, 4];

const toInputDate = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '';
  // yyyy-MM-dd for <input type="date">
  return dt.toISOString().slice(0, 10);
};

const fmtDate = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const emptyForm = (current) => ({
  name: '',
  semester: current?.semester || 'Spring',
  academicYear: current?.academicYear || '',
  startDate: '',
  endDate: '',
  allowedYears: [...ALL_YEARS],
  notes: '',
});

const RegistrationPeriods = () => {
  const { t } = useLanguage();
  const { confirm } = useFeedback();
  const [periods, setPeriods] = useState([]);
  const [current, setCurrent] = useState(null);   // current-semester info from server
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());

  const load = useCallback(async () => {
    setError('');
    try {
      const [listRes, semRes] = await Promise.all([
        registrationAPI.getAllPeriods(),
        registrationAPI.getCurrentSemester().catch(() => ({ data: { data: null } })),
      ]);
      setPeriods(listRes.data?.data || []);
      setCurrent(semRes.data?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load registration periods.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Auto-clear transient banners
  useEffect(() => {
    if (!success && !error) return;
    const t = setTimeout(() => { setSuccess(''); setError(''); }, 4000);
    return () => clearTimeout(t);
  }, [success, error]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm(current));
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name || '',
      semester: p.semester || 'Spring',
      academicYear: p.academicYear || '',
      startDate: toInputDate(p.startDate),
      endDate: toInputDate(p.endDate),
      allowedYears: p.allowedYears?.length ? [...p.allowedYears] : [...ALL_YEARS],
      notes: p.notes || '',
    });
    setShowForm(true);
  };

  const closeForm = () => { setShowForm(false); setEditingId(null); };

  const toggleYear = (yr) => {
    setForm((f) => {
      const has = f.allowedYears.includes(yr);
      const next = has ? f.allowedYears.filter((y) => y !== yr) : [...f.allowedYears, yr].sort();
      return { ...f, allowedYears: next };
    });
  };

  const validate = () => {
    if (!form.name.trim()) return 'Name is required.';
    if (!form.academicYear.trim()) return 'Academic year is required (e.g. 2025-2026).';
    if (!form.startDate || !form.endDate) return 'Start and end dates are required.';
    if (new Date(form.endDate) < new Date(form.startDate)) return 'End date must be after start date.';
    if (!form.allowedYears.length) return 'Select at least one allowed year.';
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validate();
    if (v) { setError(v); return; }
    setSaving(true);
    setError('');
    try {
      const payload = { ...form, name: form.name.trim(), academicYear: form.academicYear.trim() };
      if (editingId) {
        await registrationAPI.updatePeriod(editingId, payload);
        setSuccess('Registration period updated.');
      } else {
        await registrationAPI.createPeriod(payload);
        setSuccess('Registration period created.');
      }
      closeForm();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save registration period.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p) => {
    setError('');
    try {
      await registrationAPI.togglePeriod(p._id);
      setSuccess(p.isActive ? 'Period deactivated.' : 'Period activated. Any other active period was turned off.');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to change status.');
    }
  };

  const remove = async (p) => {
    if (!(await confirm(t('registration.confirmDelete', { name: p.name }), { danger: true }))) return;
    setError('');
    try {
      await registrationAPI.deletePeriod(p._id);
      setSuccess(t('common.delete'));
      await load();
    } catch (err) {
      setError(err.response?.data?.message || t('common.error'));
    }
  };

  const isLive = (p) => {
    if (!p.isActive) return false;
    const now = Date.now();
    return new Date(p.startDate).getTime() <= now && now <= new Date(p.endDate).getTime();
  };

  if (loading) return <div className="rp-loading">{t('common.loading')}</div>;

  return (
    <div className="rp-page">
      <div className="rp-header">
        <div>
          <h1>{t('registration.title')}</h1>
          <p className="rp-sub">
            {t('registration.subtitle')}
            {current && (
              <span className="rp-current-chip">
                {t('registration.currentChip')} {current.semester} {current.academicYear}
              </span>
            )}
          </p>
        </div>
        <button className="rp-btn rp-btn-primary" onClick={openCreate}>{t('registration.newPeriod')}</button>
      </div>

      {error && <div className="rp-banner rp-error">{error}</div>}
      {success && <div className="rp-banner rp-success">{success}</div>}

      {periods.length === 0 ? (
        <div className="rp-empty">
          <span>🗓️</span>
          <p>{t('registration.noPeriodsFound')}</p>
          <button className="rp-btn rp-btn-primary" onClick={openCreate}>{t('registration.createFirst')}</button>
        </div>
      ) : (
        <div className="rp-table-wrap">
          <table className="rp-table">
            <thead>
              <tr>
                <th>{t('registration.colName')}</th>
                <th>{t('registration.colTerm')}</th>
                <th>{t('registration.colWindow')}</th>
                <th>{t('registration.colYears')}</th>
                <th>{t('registration.colStatus')}</th>
                <th>{t('registration.colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p._id} className={isLive(p) ? 'rp-row-live' : ''}>
                  <td>
                    <div className="rp-name">{p.name}</div>
                    {p.notes && <div className="rp-notes">{p.notes}</div>}
                  </td>
                  <td>{p.semester} <span className="rp-ay">{p.academicYear}</span></td>
                  <td>{fmtDate(p.startDate)} → {fmtDate(p.endDate)}</td>
                  <td>
                    <div className="rp-years">
                      {(p.allowedYears || []).map((y) => <span key={y} className="rp-year-pill">Y{y}</span>)}
                    </div>
                  </td>
                  <td>
                    {isLive(p) ? (
                      <span className="rp-status rp-status-live">{t('registration.live')}</span>
                    ) : p.isActive ? (
                      <span className="rp-status rp-status-scheduled">{t('registration.outsideWindow')}</span>
                    ) : (
                      <span className="rp-status rp-status-off">{t('registration.inactive')}</span>
                    )}
                  </td>
                  <td>
                    <div className="rp-actions">
                      <button className="rp-btn rp-btn-ghost" onClick={() => toggleActive(p)}>
                        {p.isActive ? t('registration.deactivate') : t('registration.activate')}
                      </button>
                      <button className="rp-btn rp-btn-ghost" onClick={() => openEdit(p)}>{t('common.edit')}</button>
                      <button className="rp-btn rp-btn-danger" onClick={() => remove(p)}>{t('common.delete')}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="rp-modal-overlay" onClick={closeForm}>
          <div className="rp-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rp-modal-head">
              <h2>{editingId ? t('registration.editModal') : t('registration.newModal')}</h2>
              <button className="rp-close" onClick={closeForm}>✕</button>
            </div>
            <form onSubmit={submit} className="rp-form">
              <label className="rp-field">
                <span>{t('registration.nameLabel')}</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Spring 2026 Registration" />
              </label>

              <div className="rp-field-row">
                <label className="rp-field">
                  <span>{t('common.semester')}</span>
                  <select value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
                    {SEMESTERS.map((s) => <option key={s} value={s}>{t(`common.${s.toLowerCase()}`)}</option>)}
                  </select>
                </label>
                <label className="rp-field">
                  <span>{t('registration.academicYear')}</span>
                  <input value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                    placeholder="2025-2026" />
                </label>
              </div>

              <div className="rp-field-row">
                <label className="rp-field">
                  <span>{t('registration.startDate')}</span>
                  <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                </label>
                <label className="rp-field">
                  <span>{t('registration.endDate')}</span>
                  <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                </label>
              </div>

              <div className="rp-field">
                <span>{t('registration.allowedYears')}</span>
                <div className="rp-year-toggles">
                  {ALL_YEARS.map((y) => (
                    <button type="button" key={y}
                      className={`rp-year-toggle ${form.allowedYears.includes(y) ? 'on' : ''}`}
                      onClick={() => toggleYear(y)}>
                      {t('common.yearN', { n: y })}
                    </button>
                  ))}
                </div>
              </div>

              <label className="rp-field">
                <span>{t('registration.notesOptional')}</span>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder={t('registration.notesPlaceholder')} />
              </label>

              {error && <div className="rp-banner rp-error">{error}</div>}

              <div className="rp-modal-actions">
                <button type="button" className="rp-btn rp-btn-ghost" onClick={closeForm}>{t('common.cancel')}</button>
                <button type="submit" className="rp-btn rp-btn-primary" disabled={saving}>
                  {saving ? t('registration.saving') : editingId ? t('registration.saveChanges') : t('registration.createPeriod')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RegistrationPeriods;
