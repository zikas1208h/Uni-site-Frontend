import React, { useState, useEffect, useCallback } from 'react';
import { gradeAPI, pageCache } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import './Grades.css';

const Grades = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [grades,    setGrades]    = useState([]);
  const [gpaData,   setGpaData]   = useState({ gpa: 0, totalCredits: 0, pendingCount: 0 });
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const [activeTab, setActiveTab] = useState('semester'); // 'semester' | 'classwork'

  const gradeClass = (g) => {
    if (!g) return '';
    const map = { 'A+':'a-plus','A':'a','A-':'a-minus','B+':'b-plus','B':'b','B-':'b-minus','C+':'c-plus','C':'c','C-':'c-minus','D+':'d-plus','D':'d','D-':'d-minus','F':'f' };
    return 'grade-' + (map[g] || g.toLowerCase());
  };

  const fetchGrades = useCallback(async () => {
    try {
      await pageCache(`grades:${user?._id || user?.id}`, async () => {
        const [gradesRes, gpaRes] = await Promise.all([gradeAPI.getStudentGrades(), gradeAPI.getGPA()]);
        return { grades: gradesRes.data || [], gpaData: gpaRes.data || { gpa: 0, totalCredits: 0, pendingCount: 0 } };
      }, (data) => {
        setGrades(data.grades);
        setGpaData(data.gpaData);
        setLoading(false);
      });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load grades');
      setLoading(false);
    }
  }, [user?._id, user?.id]);

  useEffect(() => { fetchGrades(); }, [fetchGrades]);

  const groupBySemester = (list) => {
    const grouped = {};
    list.forEach(g => {
      const key = `${g.semester} ${g.year}`;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(g);
    });
    return grouped;
  };

  const calculateSemesterGPA = (semesterGrades) => {
    let totalPoints = 0, totalCredits = 0;
    semesterGrades.forEach(g => {
      if (!g.semesterGrade?.isFinalized) return;
      if (g.isRetake && g.semesterGrade.gradePoint === 0 && g.semesterGrade.grade === 'F') return;
      const gp = Number(g.semesterGrade.gradePoint ?? 0);
      const cr = Number(g.course?.credits ?? 0);
      if (!cr) return;
      totalPoints  += gp * cr;
      totalCredits += cr;
    });
    return totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : '—';
  };

  const handleExportPDF = async () => {
    const { default: jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const now = new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });

    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, W, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18); doc.setFont('helvetica', 'bold');
    doc.text('HNU University Portal', W / 2, 12, { align: 'center' });
    doc.setFontSize(11); doc.setFont('helvetica', 'normal');
    doc.text('Student Academic Transcript', W / 2, 20, { align: 'center' });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text(`${user?.firstName || ''} ${user?.lastName || ''}  |  ID: ${user?.studentId || '—'}  |  Generated: ${now}`, W / 2, 27, { align: 'center' });

    const finalizedAll = grades.filter(g => g.semesterGrade?.isFinalized);
    let y = 42;
    const kpis = [
      { label: 'Cumulative GPA', value: (gpaData.gpa ?? 0).toFixed(2), color: [99, 102, 241] },
      { label: 'Total Credits',  value: gpaData.totalCredits || 0,     color: [34, 197, 94] },
      { label: 'Completed',      value: finalizedAll.length,           color: [245, 158, 11] },
    ];
    const bw = (W - 28 - 8) / 3;
    kpis.forEach((k, i) => {
      const x = 14 + i * (bw + 4);
      doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, y, bw, 18, 2, 2, 'FD');
      doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(...k.color);
      doc.text(String(k.value), x + bw / 2, y + 9, { align: 'center' });
      doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 116, 139);
      doc.text(k.label, x + bw / 2, y + 15, { align: 'center' });
    });
    y += 26;

    const groupedExport = groupBySemester(grades);
    for (const [sem, semGrades] of Object.entries(groupedExport)) {
      if (y > 240) { doc.addPage(); y = 15; }
      doc.setFillColor(30, 41, 59); doc.roundedRect(14, y, W - 28, 8, 2, 2, 'F');
      doc.setTextColor(255, 255, 255); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
      doc.text(`${sem}   —   Semester GPA: ${calculateSemesterGPA(semGrades)}`, 19, y + 5.5);
      y += 11;
      autoTable(doc, {
        startY: y,
        head: [['Code', 'Course Name', 'Credits', 'Final', 'Practical', 'Total', 'Grade', 'GPA']],
        body: semGrades.map(g => {
          const sg = g.semesterGrade || {};
          const fin = sg.isFinalized;
          return [
            g.course?.courseCode || '—',
            (g.course?.courseName || '—') + (g.isRetake ? ' (Retake)' : ''),
            g.course?.credits ?? '—',
            sg.finalScore != null ? `${sg.finalScore}/${sg.finalMaxScore || 100}` : '—',
            g.course?.hasPractical ? (sg.practicalScore != null ? `${sg.practicalScore}/${sg.practicalMaxScore || 100}` : 'Pending') : 'N/A',
            sg.totalScore != null ? Number(sg.totalScore).toFixed(1) : '—',
            fin ? (sg.grade || '—') : 'Pending',
            fin && sg.gradePoint != null ? Number(sg.gradePoint).toFixed(2) : '—',
          ];
        }),
        theme: 'grid',
        styles: { fontSize: 7.5, cellPadding: 2.5, textColor: [30, 41, 59] },
        headStyles: { fillColor: [51, 65, 85], textColor: 255, fontStyle: 'bold', fontSize: 8 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: { 6: { halign: 'center', fontStyle: 'bold' }, 7: { halign: 'center' } },
        margin: { left: 14, right: 14 },
      });
      y = doc.lastAutoTable.finalY + 8;
    }

    const pc = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pc; i++) {
      doc.setPage(i);
      const pH = doc.internal.pageSize.getHeight();
      doc.setFillColor(248, 250, 252); doc.rect(0, pH - 12, W, 12, 'F');
      doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 116, 139);
      doc.text('HNU University Portal — Student Transcript', 14, pH - 4);
      doc.text(`Page ${i} of ${pc}`, W - 14, pH - 4, { align: 'right' });
    }
    doc.save(`HNU_Transcript_${user?.firstName || 'Student'}_${user?.lastName || ''}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleExportExcel = async () => {
    const { downloadStyledExcel } = await import('../utils/excelExport');
    const isRTL = typeof document !== 'undefined' && document.documentElement?.dir === 'rtl';
    const now = new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });

    const finalized = grades.filter(g => g.semesterGrade?.isFinalized);
    const passCount = finalized.filter(g => (g.semesterGrade?.gradePoint ?? 0) >= 1.0).length;
    const failCount = finalized.length - passCount;
    const creditsEarned = finalized
      .filter(g => (g.semesterGrade?.gradePoint ?? 0) >= 1.0)
      .reduce((s, g) => s + (g.course?.credits || 0), 0);

    const summaryData = [
      ['HNU University Portal — Student Academic Transcript'],
      [`Student: ${user?.firstName || ''} ${user?.lastName || ''}  |  ID: ${user?.studentId || '—'}  |  Generated: ${now}`],
      [],
      ['Metric', 'Value'],
      ['Cumulative GPA (CGPA)', +(gpaData.gpa ?? 0).toFixed(2)],
      ['Total Credits Earned', creditsEarned],
      ['Finalized Courses', finalized.length],
      ['Courses Passed', passCount],
      ['Courses Failed', failCount],
      ['Pending Courses', grades.length - finalized.length],
    ];

    const header = [
      'Semester', 'Year', 'Course Code', 'Course Name', 'Credits',
      'Final Score', 'Practical Score', 'Total (/100)', 'Letter Grade', 'GPA Points', 'Status', 'Retake',
    ];
    const rows = grades.map(g => {
      const sg = g.semesterGrade || {};
      const fin = sg.isFinalized;
      const gp = fin ? Number(sg.gradePoint ?? 0) : null;
      return [
        g.semester || '—',
        g.year || '—',
        g.course?.courseCode || '—',
        g.course?.courseName || '—',
        g.course?.credits ?? 0,
        sg.finalScore != null ? +sg.finalScore : '—',
        g.course?.hasPractical ? (sg.practicalScore != null ? +sg.practicalScore : 'Pending') : 'N/A',
        sg.totalScore != null ? +Number(sg.totalScore).toFixed(1) : '—',
        fin ? (sg.grade || '—') : 'Pending',
        gp != null ? +gp.toFixed(2) : '—',
        fin ? (gp >= 1.0 ? 'PASS' : 'FAIL') : 'PENDING',
        g.isRetake ? 'Yes' : 'No',
      ];
    });

    await downloadStyledExcel({
      fileName: `HNU_Transcript_${user?.firstName || 'Student'}_${user?.lastName || ''}_${new Date().toISOString().slice(0, 10)}.xlsx`,
      isRTL,
      sheets: [
        {
          name: 'Summary',
          bannerRowIndex: 0,
          headerRowIndex: 3,
          colWidths: [28, 22],
          rows: summaryData,
        },
        {
          name: 'All Grades',
          bannerRowIndex: 0,
          headerRowIndex: 3,
          colWidths: [11, 6, 13, 30, 8, 12, 15, 12, 13, 11, 10, 8],
          rows: [
            ['HNU University Portal — Grade Record'],
            [`${user?.firstName || ''} ${user?.lastName || ''}  |  CGPA: ${(gpaData.gpa ?? 0).toFixed(2)}  |  Generated: ${now}`],
            [],
            header,
            ...rows,
          ],
        },
      ],
    });
  };

  if (loading) return <div className="loading">{t('grades.loading')}</div>;
  if (error) return (
    <div className="grades-page">
      <div className="grades-header"><h1>{t('grades.title')}</h1></div>
      <div style={{ padding:'40px', textAlign:'center', color:'#ef4444' }}>
        <p style={{ fontSize:18, fontWeight:700 }}>⚠️ {t('gradeStats.failedLoad')}</p>
        <p style={{ color:'#64748b', marginTop:8 }}>{error}</p>
        <button onClick={fetchGrades} style={{ marginTop:16, padding:'10px 24px', background:'#374151', color:'#fff', border:'none', borderRadius:10, fontWeight:700, cursor:'pointer' }}>🔄 {t('gradeStats.retry')}</button>
      </div>
    </div>
  );

  const semesterGrades  = grades.filter(g => g.semesterGrade?.finalScore != null || g.semesterGrade?.practicalScore != null || g.semesterGrade?.grade != null);
  const classworkGrades = grades.filter(g => g.classwork && g.classwork.length > 0);

  const groupedSemester  = groupBySemester(semesterGrades);
  const groupedClasswork = groupBySemester(classworkGrades);

  return (
    <div className="grades-page">
      {/* ── Header with CGPA & Transcript Exports ── */}
      <div className="grades-header">
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:12, marginBottom:16 }}>
          <h1 style={{ margin:0 }}>{t('grades.title')}</h1>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
            <button
              type="button"
              onClick={handleExportExcel}
              style={{ padding:'9px 16px', background:'var(--bg-tertiary)', color:'var(--text-primary)', border:'1px solid var(--border-strong)', borderRadius:10, fontWeight:700, cursor:'pointer', fontSize:13 }}
            >
              📊 {t('grades.excelTranscript')}
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              style={{ padding:'9px 16px', background:'var(--btn-primary-bg)', color:'var(--btn-primary-color)', border:'none', borderRadius:10, fontWeight:700, cursor:'pointer', fontSize:13 }}
            >
              📄 {t('grades.pdfTranscript')}
            </button>
          </div>
        </div>
        <div className="gpa-display">
          <div className="gpa-main">
            <span className="gpa-label">{t('grades.cumulativeGPA')}</span>
            <span className="gpa-value">{(gpaData.gpa ?? 0).toFixed(2)}</span>
            <span className="gpa-scale">/ 4.0</span>
          </div>
          <div className="gpa-info">
            <div className="info-item">
              <span className="info-label">{t('grades.totalCredits')}</span>
              <span className="info-value">{gpaData.totalCredits}</span>
            </div>
            <div className="info-item">
              <span className="info-label">{t('grades.coursesCompleted')}</span>
              <span className="info-value">{grades.filter(g => g.semesterGrade?.isFinalized).length}</span>
            </div>
          </div>
          {gpaData.pendingCount > 0 && (
            <div style={{ marginTop:12, padding:'10px 16px', borderRadius:10, background:'rgba(245,158,11,0.12)', border:'1px solid rgba(245,158,11,0.35)', fontSize:13, color:'#92400e', display:'flex', alignItems:'center', gap:8 }}>
              <span>⏳</span>
              <span>{gpaData.pendingCount === 1 ? t('grades.pendingBannerSingle') : t('grades.pendingBannerPlural', { count: gpaData.pendingCount })}</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="grade-mode-toggle" style={{ marginBottom: 24 }}>
        <button className={`mode-btn ${activeTab === 'semester' ? 'active' : ''}`} onClick={() => setActiveTab('semester')}>
          🎓 {t('grades.semesterTab')} <small style={{ opacity:.7 }}>{t('grades.semesterTabHint')}</small>
        </button>
        <button className={`mode-btn ${activeTab === 'classwork' ? 'active' : ''}`} onClick={() => setActiveTab('classwork')}>
          📝 {t('grades.classworkTab')} <small style={{ opacity:.7 }}>{t('grades.classworkTabHint')}</small>
        </button>
      </div>

      {/* ── SEMESTER GRADES TAB ── */}
      {activeTab === 'semester' && (
        Object.keys(groupedSemester).length === 0 ? (
          <div className="empty-message">{t('grades.noSemesterGrades')}</div>
        ) : (
          <div className="semesters-container">
            {Object.entries(groupedSemester).map(([sem, semGrades]) => (
              <div key={sem} className="semester-section">
                <div className="semester-header">
                  <h2>{sem}</h2>
                  <span className="semester-gpa">{t('grades.semesterGPA')}: {calculateSemesterGPA(semGrades)}</span>
                </div>
                <div className="grades-table-container">
                  <table className="grades-table">
                    <thead>
                      <tr>
                        <th>{t('common.code')}</th>
                        <th>{t('grades.course')}</th>
                        <th>{t('grades.credits')}</th>
                        <th>{t('grades.finalExam')}</th>
                        <th>{t('grades.practical')}</th>
                        <th>{t('grades.total')}</th>
                        <th>{t('grades.grade')}</th>
                        <th>{t('grades.gpaCol')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {semGrades.map(g => {
                        const sg = g.semesterGrade || {};
                        const finalized = sg.isFinalized;
                        const hasPractical = g.course?.hasPractical;
                        return (
                          <tr key={g._id} className={`${g.isRetake ? 'retake-row' : ''} ${!finalized ? 'partial-grade-row' : ''}`}>
                            <td className="course-code-cell">{g.course?.courseCode}</td>
                            <td className="course-name-cell">
                              {g.course?.courseName}
                              {g.isRetake && <span className="retake-badge">🔁 {t('grades.retake')} {g.previousGrade ? t('grades.wasGrade', { grade: g.previousGrade }) : ''}</span>}
                              {!finalized && <span className="partial-badge">{t('grades.pendingFinal')}</span>}
                            </td>
                            <td className="credits-cell">{g.course?.credits}</td>
                            <td className="scores-breakdown-cell">
                              {sg.finalScore != null
                                ? <span className="score-chip score-chip-final"><span className="score-chip-val">{sg.finalScore}/{sg.finalMaxScore || 100}</span></span>
                                : <span style={{ color:'#94a3b8', fontSize:12 }}>—</span>}
                            </td>
                            <td className="scores-breakdown-cell">
                              {hasPractical
                                ? sg.practicalScore != null
                                  ? <span className="score-chip score-chip-final"><span className="score-chip-val">{sg.practicalScore}/{sg.practicalMaxScore || 100}</span></span>
                                  : <span style={{ color:'#d97706', fontSize:12 }}>⏳ {t('grades.pending')}</span>
                                : <span style={{ color:'#94a3b8', fontSize:12 }}>{t('grades.na')}</span>}
                            </td>
                            <td style={{ fontWeight:700 }}>
                              {sg.totalScore != null ? `${Number(sg.totalScore).toFixed(1)}/100` : '—'}
                            </td>
                            <td>
                              {finalized
                                ? <span className={`grade-badge ${gradeClass(sg.grade)}`}>{sg.grade}</span>
                                : <span style={{ color:'#94a3b8', fontSize:13 }}>{t('grades.pending')}</span>}
                              {g.isRetake && sg.grade && sg.grade !== 'F' && <span className="retake-cap-note">{t('grades.maxCap')}</span>}
                            </td>
                            <td className="grade-point-cell" style={!finalized ? { color:'#94a3b8' } : {}}>
                              {finalized ? (sg.gradePoint != null ? Number(sg.gradePoint).toFixed(2) : '—') : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* ── CLASSWORK TAB ── */}
      {activeTab === 'classwork' && (
        classworkGrades.length === 0 ? (
          <div className="empty-message">{t('grades.noClassworkGrades')}</div>
        ) : (
          <div className="semesters-container">
            {Object.entries(groupedClasswork).map(([sem, cwGrades]) => (
              <div key={sem} className="semester-section">
                <div className="semester-header"><h2>{sem}</h2></div>
                {cwGrades.map(g => (
                  <div key={g._id} style={{ marginBottom: 20 }}>
                    <div style={{ padding:'10px 16px', background:'rgba(59,130,246,0.07)', borderRadius:'10px 10px 0 0', fontWeight:700, fontSize:14, color:'#1e40af', borderBottom:'1px solid rgba(59,130,246,0.15)' }}>
                      {g.course?.courseCode} — {g.course?.courseName}
                    </div>
                    <div className="grades-table-container" style={{ borderRadius:'0 0 10px 10px' }}>
                      <table className="grades-table">
                        <thead>
                          <tr>
                            <th>{t('grades.cwItemHeader')}</th>
                            <th>{t('assignments.type')}</th>
                            <th>{t('grades.cwScore')}</th>
                            <th>{t('grades.cwMax')}</th>
                            <th>{t('grades.cwPercent')}</th>
                            <th>{t('grades.cwStatus')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {g.classwork.map((entry, idx) => {
                            const pct = entry.isGraded && entry.score != null
                              ? ((entry.score / entry.maxScore) * 100).toFixed(1) : null;
                            return (
                              <tr key={idx}>
                                <td>{entry.name}</td>
                                <td><span className="comp-type-badge" data-type={entry.type}>{entry.type}</span></td>
                                <td style={{ fontWeight: entry.isGraded ? 700 : 400 }}>
                                  {entry.isGraded ? entry.score : <span style={{ color:'#94a3b8' }}>—</span>}
                                </td>
                                <td>{entry.maxScore}</td>
                                <td style={{ color: pct != null ? (Number(pct) >= 50 ? '#22c55e' : '#ef4444') : '#94a3b8', fontWeight:700 }}>
                                  {pct != null ? `${pct}%` : '—'}
                                </td>
                                <td>
                                  {entry.isGraded
                                    ? <span style={{ color:'#22c55e', fontSize:12, fontWeight:600 }}>{t('grades.cwGraded')}</span>
                                    : <span style={{ color:'#94a3b8', fontSize:12 }}>{t('grades.cwPending')}</span>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
};

export default Grades;
