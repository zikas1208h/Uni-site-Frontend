import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { authAPI } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import Icon from '../../components/Icon';
import './AuditLogs.css';

const ACTION_OPTIONS = [
  'all',
  'staff.create',
  'staff.update',
  'staff.delete',
  'staff.semester_reset',
  'student.update',
  'student.enroll_add',
  'student.enroll_remove',
  'student.reset_password',
  'grade.semester_save',
  'grade.delete',
  'export.download',
  'import.commit',
  'auth.password_reset_self',
];

const formatDetails = (details) => {
  if (!details || typeof details !== 'object') return '—';
  const entries = Object.entries(details).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (entries.length === 0) return '—';
  return entries
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ')
    .slice(0, 140);
};

const AuditLogs = () => {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('all');

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['audit-logs', page, actionFilter],
    queryFn: async () => {
      const params = { page, limit: 25 };
      if (actionFilter !== 'all') params.action = actionFilter;
      return (await authAPI.getAuditLogs(params)).data;
    },
    placeholderData: (prev) => prev,
  });

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="al-page">
      <div className="al-header">
        <div>
          <h1><Icon name="staff" size={22} /> {t('auditLogs.title')}</h1>
          <p>{t('auditLogs.subtitle')}</p>
        </div>
        <div className="al-controls">
          <select
            className="al-select"
            value={actionFilter}
            onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
            aria-label={t('auditLogs.filterAction')}
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'all' ? t('auditLogs.allActions') : opt}
              </option>
            ))}
          </select>
          <button type="button" className="al-refresh-btn" onClick={() => refetch()} disabled={isFetching}>
            <Icon name="refresh" size={15} />
            <span>{t('auditLogs.refresh')}</span>
          </button>
        </div>
      </div>

      {error ? (
        <div className="vs-error-box">
          <p className="vs-error-title"><Icon name="warning" size={18} /> {t('auditLogs.failedLoad')}</p>
          <p className="vs-error-msg">{error?.response?.data?.message || error?.message}</p>
          <button type="button" className="vs-retry-btn" onClick={() => refetch()}>
            <Icon name="refresh" size={16} />
            <span>{t('gradeStats.retry')}</span>
          </button>
        </div>
      ) : isLoading ? (
        <div className="loading">{t('common.loading')}</div>
      ) : items.length === 0 ? (
        <div className="al-empty">
          <Icon name="clock" size={28} />
          <p>{t('auditLogs.noLogs')}</p>
        </div>
      ) : (
        <>
          <div className="al-table-wrap">
            <table className="al-table">
              <thead>
                <tr>
                  <th>{t('auditLogs.colTime')}</th>
                  <th>{t('auditLogs.colActor')}</th>
                  <th>{t('auditLogs.colAction')}</th>
                  <th>{t('auditLogs.colTarget')}</th>
                  <th>{t('auditLogs.colDetails')}</th>
                  <th>{t('auditLogs.colIp')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((log) => (
                  <tr key={log._id}>
                    <td className="al-mono">{new Date(log.createdAt).toLocaleString()}</td>
                    <td>
                      <div className="al-actor">
                        <span>{log.actorEmail || 'system'}</span>
                        <span className="al-role-tag">{log.actorRole}</span>
                      </div>
                    </td>
                    <td><span className="al-action-badge">{log.action}</span></td>
                    <td className="al-mono">{log.targetType ? `${log.targetType}${log.targetId ? `:${log.targetId.slice(-6)}` : ''}` : '—'}</td>
                    <td className="al-details">{formatDetails(log.details)}</td>
                    <td className="al-mono">{log.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="vs-pagination">
              <button
                type="button"
                className="vs-page-btn"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <Icon name="prev" size={15} />
                <span>{t('pagination.prev')}</span>
              </button>
              <span className="vs-page-info">{t('pagination.pageOf', { page, totalPages, total })}</span>
              <button
                type="button"
                className="vs-page-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>{t('pagination.next')}</span>
                <Icon name="next" size={15} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AuditLogs;
