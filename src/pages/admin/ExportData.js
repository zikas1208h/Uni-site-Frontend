import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { exportAPI } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import Icon from '../../components/Icon';
import { ensureArabicPdfFont, shapePdfText, containsArabic } from '../../utils/arabicPdf';
import './ExportData.css';

const FORMAT_OPTIONS = [
  { key: 'pdf',  icon: 'pdf',   ext: '.pdf',  badgeClass: 'pdf'  },
  { key: 'xlsx', icon: 'excel', ext: '.xlsx', badgeClass: 'xlsx' },
  { key: 'csv',  icon: 'excel', ext: '.csv',  badgeClass: 'csv'  },
  { key: 'json', icon: 'json',  ext: '.json', badgeClass: 'json' },
];

const ASCII_SAFE = (val) => {
  if (val === null || val === undefined) return '-';
  const s = String(val);
  return /^[\x20-\x7E\r\n\t]*$/.test(s) ? s : s.replace(/[^\x20-\x7E\r\n\t]/g, '?');
};

async function generateExecutivePDF(payload, language = 'en') {
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const cols = payload.columns || [];
  const sheetsToRender = payload.sheets && payload.sheets.length > 0
    ? payload.sheets
    : [{ name: payload.title, title: payload.title, columns: cols, rows: payload.rows || [] }];

  const widestCols = Math.max(...sheetsToRender.map((s) => (s.columns || []).length), cols.length);
  const orientation = widestCols >= 7 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  const needsArabic =
    language === 'ar' ||
    containsArabic(payload.title) ||
    sheetsToRender.some((sh) =>
      (sh.rows || []).some((r) => (sh.columns || []).some((c) => containsArabic(r[c.key])))
    );
  const hasArabicFont = needsArabic ? await ensureArabicPdfFont(doc) : false;
  const fontFamily = hasArabicFont ? 'ArabicPDF' : 'helvetica';
  const fmtText = (v) => (hasArabicFont ? shapePdfText(v) : ASCII_SAFE(v));

  // Header band
  doc.setFillColor(9, 9, 11);
  doc.rect(0, 0, W, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(17);
  doc.text('HNU University Portal — Official Data Export', 14, 13);
  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(11);
  doc.text(fmtText(payload.title || 'Report'), 14, 21);
  doc.setFontSize(8.5);
  doc.setTextColor(180, 180, 188);
  const metaLine = `Generated: ${new Date(payload.generatedAt || Date.now()).toLocaleString('en-US')}  |  By: ${fmtText(payload.generatedBy)}  |  Filters: ${fmtText(payload.filtersSummary || 'All Records')}`;
  doc.text(metaLine.slice(0, 145), 14, 28.5);

  let y = 41;

  // KPI strip
  const summary = (payload.summary || []).slice(0, 4);
  if (summary.length > 0) {
    const gap = 4;
    const cardW = (W - 28 - gap * (summary.length - 1)) / summary.length;
    summary.forEach((item, idx) => {
      const x = 14 + idx * (cardW + gap);
      doc.setFillColor(244, 244, 245);
      doc.setDrawColor(212, 212, 216);
      doc.roundedRect(x, y, cardW, 17, 2, 2, 'FD');
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(13);
      doc.setTextColor(9, 9, 11);
      doc.text(fmtText(item.value ?? '-'), x + cardW / 2, y + 8, { align: 'center' });
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(82, 82, 91);
      doc.text(fmtText(item.label).slice(0, 26), x + cardW / 2, y + 14, { align: 'center' });
    });
    y += 24;
  }

  for (let sIdx = 0; sIdx < sheetsToRender.length; sIdx++) {
    const sh = sheetsToRender[sIdx];
    const shCols = sh.columns || [];
    const shRows = sh.rows || [];

    if (sIdx > 0) {
      if (y > H - 48) {
        doc.addPage();
        y = 16;
      } else {
        y += 6;
      }
    }

    if (sheetsToRender.length > 1) {
      doc.setFillColor(24, 24, 27);
      doc.roundedRect(14, y, W - 28, 8, 1.5, 1.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.text(`${fmtText(sh.title || sh.name)} (${shRows.length})`, 18, y + 5.5);
      y += 11;
    }

    autoTable(doc, {
      startY: y,
      head: [shCols.map((c) => fmtText(c.label))],
      body: shRows.map((r) => shCols.map((c) => fmtText(r[c.key] ?? '-'))),
      theme: 'grid',
      styles: { font: fontFamily, fontSize: 7.5, cellPadding: 2.3, textColor: [24, 24, 27], overflow: 'linebreak' },
      headStyles: { font: fontFamily, fillColor: [24, 24, 27], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      alternateRowStyles: { fillColor: [248, 248, 250] },
      margin: { left: 14, right: 14, bottom: 16 },
    });

    y = (doc.lastAutoTable?.finalY || y) + 6;
  }

  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFillColor(244, 244, 245);
    doc.rect(0, H - 11, W, 11, 'F');
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(82, 82, 91);
    doc.text('HNU University Portal — Official Export', 14, H - 4);
    doc.text(`Page ${i} of ${totalPages}`, W - 14, H - 4, { align: 'right' });
  }

  const filename = `HNU_${payload.dataset || 'export'}_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

const DEFAULT_FILTERS = {
  search: '',
  major: 'all',
  year: 'all',
  semester: 'all',
  courseId: 'all',
  group: 'all',
  status: 'all',
};

const ExportData = () => {
  const { t, language } = useLanguage();

  const [datasets, setDatasets] = useState([]);
  const [filterOpts, setFilterOpts] = useState({ majors: [], years: [1, 2, 3, 4], semesters: ['Fall', 'Spring', 'Summer'], courses: [] });
  const [selectedDataset, setSelectedDataset] = useState('students');
  const [selectedFormat, setSelectedFormat] = useState('xlsx');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedColumns, setSelectedColumns] = useState([]);

  const [previewData, setPreviewData] = useState(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setMetaLoading(true);
    exportAPI.getMeta()
      .then((res) => {
        if (!active) return;
        const list = res.data?.datasets || [];
        setDatasets(list);
        if (res.data?.filters) setFilterOpts(res.data.filters);
        if (list.length > 0 && !list.some((d) => d.key === selectedDataset)) {
          setSelectedDataset(list[0].key);
        }
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || t('exportCenter.loadFailed'));
      })
      .finally(() => {
        if (active) setMetaLoading(false);
      });
    return () => { active = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activeDef = useMemo(
    () => datasets.find((d) => d.key === selectedDataset) || null,
    [datasets, selectedDataset]
  );

  // Reset selected columns to full list when dataset switches
  useEffect(() => {
    if (activeDef?.columns) {
      setSelectedColumns(activeDef.columns.map((c) => c.key));
    } else {
      setSelectedColumns([]);
    }
  }, [selectedDataset, activeDef]);

  const buildParams = useCallback(() => {
    const params = { dataset: selectedDataset };
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params[k] = v;
    });
    if (selectedDataset !== 'full_backup' && selectedColumns.length > 0) {
      params.columns = selectedColumns.join(',');
    }
    return params;
  }, [selectedDataset, filters, selectedColumns]);

  const fetchPreview = useCallback(async () => {
    if (!selectedDataset) return;
    setPreviewLoading(true);
    setError('');
    try {
      const res = await exportAPI.preview({ ...buildParams(), limit: 25 });
      setPreviewData(res.data);
    } catch (e) {
      setError(e.response?.data?.message || t('exportCenter.previewFailed'));
    } finally {
      setPreviewLoading(false);
    }
  }, [selectedDataset, buildParams, t]);

  useEffect(() => {
    if (!metaLoading && datasets.length > 0) {
      const timer = setTimeout(() => { fetchPreview(); }, 180);
      return () => clearTimeout(timer);
    }
  }, [metaLoading, datasets.length, fetchPreview]);

  const toggleColumn = (colKey) => {
    setSelectedColumns((prev) => {
      if (prev.includes(colKey)) {
        if (prev.length <= 1) return prev; // Keep at least 1 column selected
        return prev.filter((k) => k !== colKey);
      }
      const order = (activeDef?.columns || []).map((c) => c.key);
      return [...prev, colKey].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    });
  };

  const selectAllColumns = () => {
    if (activeDef?.columns) {
      setSelectedColumns(activeDef.columns.map((c) => c.key));
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    setError('');
    setSuccessMsg('');
    try {
      const params = buildParams();
      if (selectedFormat === 'pdf') {
        const res = await exportAPI.getData(params);
        const filename = await generateExecutivePDF(res.data, language);
        setSuccessMsg(t('exportCenter.downloadDone', { file: filename }));
      } else {
        const res = await exportAPI.download({ ...params, format: selectedFormat });
        const disp = res.headers?.['content-disposition'] || '';
        const match = disp.match(/filename="?([^"]+)"?/i);
        const filename = match ? match[1] : `HNU_${selectedDataset}_${new Date().toISOString().slice(0, 10)}.${selectedFormat}`;
        const blob = new Blob([res.data], { type: res.headers?.['content-type'] || 'application/octet-stream' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        setSuccessMsg(t('exportCenter.downloadDone', { file: filename }));
      }
    } catch (e) {
      setError(e.response?.data?.message || e.message || t('exportCenter.downloadFailed'));
    } finally {
      setDownloading(false);
    }
  };

  const hasActiveFilters = Object.entries(filters).some(([k, v]) => (k === 'search' ? v.trim() !== '' : v !== 'all'));

  if (metaLoading) {
    return (
      <div className="export-page">
        <div className="export-loading">
          <div className="export-spinner" />
          <p>{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  const displayedCols = previewData?.activeColumns || activeDef?.columns || [];

  return (
    <div className="export-page">
      {/* Header */}
      <div className="export-header">
        <div>
          <h1>📤 {t('exportCenter.title')}</h1>
          <p>{t('exportCenter.subtitle')}</p>
        </div>
        <div className="export-format-badges">
          <span className="export-format-pill">📄 PDF Report</span>
          <span className="export-format-pill">📊 Excel .xlsx</span>
          <span className="export-format-pill">🧾 CSV UTF-8</span>
          <span className="export-format-pill">🧩 JSON</span>
        </div>
      </div>

      {/* Dataset Selector Grid */}
      <div className="export-types-grid">
        {datasets.map((ds) => {
          const isSelected = selectedDataset === ds.key;
          return (
            <button
              type="button"
              key={ds.key}
              className={`export-type-card ${isSelected ? 'selected' : ''}`}
              onClick={() => {
                setSelectedDataset(ds.key);
                setSuccessMsg('');
              }}
            >
              <div className="export-type-top">
                <span className="export-type-icon">{ds.icon}</span>
                <span className="export-type-count">{ds.count}</span>
              </div>
              <span className="export-type-label">{t(`exportCenter.ds_${ds.key}`) || ds.title}</span>
              <span className="export-type-desc">{t(`exportCenter.ds_${ds.key}_desc`) || ds.description}</span>
              {isSelected && <span className="export-type-check">✓</span>}
            </button>
          );
        })}
      </div>

      {error && <div className="export-alert export-alert--err">⚠️ {error}</div>}
      {successMsg && <div className="export-alert export-alert--ok">✅ {successMsg}</div>}

      {/* Controls: Filters, Columns & Format */}
      <div className="export-controls-card">
        <div className="export-section-head">
          <h3>🔍 {t('exportCenter.filtersTitle')}</h3>
          {hasActiveFilters && (
            <button
              type="button"
              className="export-link-btn"
              onClick={() => setFilters(DEFAULT_FILTERS)}
            >
              ✕ {t('exportCenter.resetFilters')}
            </button>
          )}
        </div>

        <div className="export-filters-grid">
          <input
            type="text"
            className="export-input"
            placeholder={t('exportCenter.searchPh')}
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
          />
          {['students', 'courses', 'grades', 'full_backup'].includes(selectedDataset) && (
            <select
              className="export-select"
              value={filters.major}
              onChange={(e) => setFilters((f) => ({ ...f, major: e.target.value }))}
            >
              <option value="all">{t('exportCenter.allMajors')}</option>
              {filterOpts.majors.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          )}
          {['students', 'courses', 'grades', 'assignments', 'full_backup'].includes(selectedDataset) && (
            <select
              className="export-select"
              value={filters.year}
              onChange={(e) => setFilters((f) => ({ ...f, year: e.target.value }))}
            >
              <option value="all">{t('exportCenter.allYears')}</option>
              {filterOpts.years.map((y) => <option key={y} value={y}>{t('common.yearN', { n: y })}</option>)}
            </select>
          )}
          {['courses', 'grades', 'assignments'].includes(selectedDataset) && (
            <select
              className="export-select"
              value={filters.semester}
              onChange={(e) => setFilters((f) => ({ ...f, semester: e.target.value }))}
            >
              <option value="all">{t('exportCenter.allSemesters')}</option>
              {filterOpts.semesters.map((s) => (
                <option key={s} value={s}>{t(`common.${s.toLowerCase()}`) || s}</option>
              ))}
            </select>
          )}
          {['students', 'grades', 'quizzes', 'assignments', 'schedule'].includes(selectedDataset) && (
            <select
              className="export-select"
              value={filters.courseId}
              onChange={(e) => setFilters((f) => ({ ...f, courseId: e.target.value }))}
            >
              <option value="all">{t('exportCenter.allCourses')}</option>
              {filterOpts.courses.map((c) => (
                <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>
              ))}
            </select>
          )}
          {['students', 'schedule'].includes(selectedDataset) && (
            <select
              className="export-select"
              value={filters.group}
              onChange={(e) => setFilters((f) => ({ ...f, group: e.target.value }))}
            >
              <option value="all">{t('exportCenter.allGroups')}</option>
              {[1, 2, 3, 4, 5, 6].map((g) => (
                <option key={g} value={g}>{t('common.groupN', { n: g })}</option>
              ))}
            </select>
          )}
          {['courses', 'quizzes'].includes(selectedDataset) && (
            <select
              className="export-select"
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            >
              <option value="all">{t('exportCenter.allStatus')}</option>
              {selectedDataset === 'courses' ? (
                <>
                  <option value="active">{t('common.active')}</option>
                  <option value="completed">{t('courses.completed')}</option>
                </>
              ) : (
                <>
                  <option value="submitted">{t('quiz.status_submitted')}</option>
                  <option value="flagged_auto_submitted">{t('quiz.status_flagged_auto_submitted')}</option>
                  <option value="timed_out">{t('quiz.status_timed_out')}</option>
                  <option value="in_progress">{t('quiz.status_in_progress')}</option>
                </>
              )}
            </select>
          )}
        </div>

        {/* Column Picker */}
        {selectedDataset !== 'full_backup' && activeDef?.columns && (
          <div className="export-columns-block">
            <div className="export-section-head">
              <h4>🧩 {t('exportCenter.columnsTitle')} ({selectedColumns.length}/{activeDef.columns.length})</h4>
              <button type="button" className="export-link-btn" onClick={selectAllColumns}>
                {t('exportCenter.selectAll')}
              </button>
            </div>
            <div className="export-columns-wrap">
              {activeDef.columns.map((col) => {
                const active = selectedColumns.includes(col.key);
                return (
                  <button
                    type="button"
                    key={col.key}
                    className={`export-col-chip ${active ? 'active' : ''}`}
                    onClick={() => toggleColumn(col.key)}
                  >
                    <span>{active ? '✓' : '+'}</span>
                    <span>{col.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Format & Action Bar */}
        <div className="export-action-row">
          <div className="export-format-picker">
            {FORMAT_OPTIONS.map((fmt) => (
              <button
                type="button"
                key={fmt.key}
                className={`export-fmt-btn ${selectedFormat === fmt.key ? 'active' : ''}`}
                onClick={() => setSelectedFormat(fmt.key)}
              >
                <Icon name={fmt.icon} size={15} />
                <span>{t(`exportCenter.fmt_${fmt.key}`)}</span>
              </button>
            ))}
          </div>
          <div className="export-action-btns">
            <button
              type="button"
              className="export-btn-secondary"
              onClick={fetchPreview}
              disabled={previewLoading}
            >
              🔄 {t('exportCenter.refreshPreview')}
            </button>
            <button
              type="button"
              className="export-btn-primary"
              onClick={handleDownload}
              disabled={downloading || previewLoading}
            >
              {downloading ? t('exportCenter.exporting') : `⬇️ ${t('exportCenter.downloadBtn')}`}
            </button>
          </div>
        </div>
      </div>

      {/* Live Preview & KPI Strip */}
      <div className="export-preview-card">
        <div className="export-preview-head">
          <div>
            <h3>📊 {t('exportCenter.previewTitle')}</h3>
            <p className="export-preview-sub">
              {previewData
                ? t('exportCenter.showingOf', { shown: previewData.rows?.length || 0, total: previewData.totalCount ?? 0 })
                : t('common.loading')}
            </p>
          </div>
          {previewData?.filtersSummary && (
            <span className="export-filter-tag">{previewData.filtersSummary}</span>
          )}
        </div>

        {/* Summary KPI Strip */}
        {previewData?.summary?.length > 0 && (
          <div className="export-kpi-row">
            {previewData.summary.map((kpi, idx) => (
              <div key={idx} className="export-kpi">
                <span className="export-kpi-val">{kpi.value}</span>
                <span className="export-kpi-lbl">{kpi.label}</span>
              </div>
            ))}
          </div>
        )}

        {previewLoading ? (
          <div className="export-loading export-loading--sm">
            <div className="export-spinner" />
            <p>{t('common.loading')}</p>
          </div>
        ) : !previewData || (previewData.rows || []).length === 0 ? (
          <div className="export-empty">
            <span>📭</span>
            <p>{t('exportCenter.noRows')}</p>
          </div>
        ) : (
          <div className="export-table-wrap">
            <table className="export-table">
              <thead>
                <tr>
                  {displayedCols.map((c) => (
                    <th key={c.key}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewData.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {displayedCols.map((c) => (
                      <td key={c.key}>{row[c.key] ?? '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExportData;
