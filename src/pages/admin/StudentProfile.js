import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { studentAPI, gradeAPI, courseAPI, API_URL } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useFeedback } from '../../context/FeedbackContext';
import { exportSchedulePDF, exportScheduleExcel } from '../Schedule';
import Icon from '../../components/Icon';
import './StudentProfile.css';

const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS = ['8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'];
const COLORS = ['#667eea','#f6ad55','#68d391','#fc8181','#76e4f7','#b794f4','#f687b3','#4fd1c5','#fbb6ce','#90cdf4'];

// ── GPA helpers ──────────────────────────────────────────────────────────────
const getCgpaColor  = (c) => c >= 3.4 ? '#27ae60' : c >= 3.0 ? '#2980b9' : c >= 2.0 ? '#f39c12' : c >= 1.0 ? '#e67e22' : '#e74c3c';
const getCgpaLabel  = (c, t) => {
  if (!t) return c >= 3.4 ? 'Good Standing' : c >= 3.0 ? 'Satisfactory' : c >= 2.0 ? 'Pass' : c >= 1.0 ? 'Below Average' : 'Probation';
  return c >= 3.4 ? t('studentProfile.cgpaGoodStanding')
    : c >= 3.0 ? t('studentProfile.cgpaSatisfactory')
    : c >= 2.0 ? t('studentProfile.cgpaPass')
    : c >= 1.0 ? t('studentProfile.cgpaBelowAvg')
    : t('studentProfile.cgpaProbation');
};
const _gradeFromPoint = (gp) => {
  if (gp >= 4.0) return 'A+'; if (gp >= 3.7) return 'A';  if (gp >= 3.4) return 'A-';
  if (gp >= 3.2) return 'B+'; if (gp >= 3.0) return 'B';  if (gp >= 2.8) return 'B-';
  if (gp >= 2.6) return 'C+'; if (gp >= 2.4) return 'C';  if (gp >= 2.2) return 'C-';
  if (gp >= 2.0) return 'D+'; if (gp >= 1.5) return 'D';  if (gp >= 1.0) return 'D-';
  return 'F';
};

// ── PDF generator ────────────────────────────────────────────────────────────
const generateStudentPDF = async (sections, student, gradesData, adminUser) => {
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc  = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W    = doc.internal.pageSize.getWidth();
  const now  = new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });
  const cgpa = gradesData?.cgpa || 0;
  const grades = gradesData?.grades || [];
  let y = 0;

  // ── Header band ────────────────────────────────────────────────────────────
  doc.setFillColor(30, 41, 59);
  doc.rect(0, 0, W, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17); doc.setFont('helvetica', 'bold');
  doc.text('HNU University Portal', W / 2, 11, { align: 'center' });
  doc.setFontSize(11); doc.setFont('helvetica', 'normal');
  doc.text('Individual Student Report', W / 2, 19, { align: 'center' });
  doc.setFontSize(8); doc.setTextColor(148, 163, 184);
  doc.text(`Generated: ${now}  |  By: ${adminUser?.firstName} ${adminUser?.lastName} (${adminUser?.role})`, W / 2, 27, { align: 'center' });
  y = 42;

  const sectionBand = (title, rgb) => {
    if (y > 252) { doc.addPage(); y = 15; }
    doc.setFillColor(...rgb);
    doc.roundedRect(14, y, W - 28, 9, 2, 2, 'F');
    doc.setTextColor(255, 255, 255); doc.setFontSize(10); doc.setFont('helvetica', 'bold');
    doc.text(title, 19, y + 6);
    doc.setTextColor(30, 41, 59);
    y += 13;
  };

  // ── Student info card ──────────────────────────────────────────────────────
  if (sections.info) {
    sectionBand('👤 Student Information', [30, 41, 59]);
    const rgbCgpa = getCgpaColor(cgpa).replace('#','').match(/.{2}/g).map(h=>parseInt(h,16));

    // Left info block
    const lines = [
      ['Full Name',    `${student.firstName} ${student.lastName}`],
      ['Student ID',   student.studentId || '—'],
      ['Email',        student.email || '—'],
      ['Major',        student.major || '—'],
      ['Year',         student.year ? `Year ${student.year}` : '—'],
      ['Group',        student.lectureGroup ? `Group ${student.lectureGroup} — Section ${student.section}` : '—'],
    ];
    const colW = (W - 28) / 2 - 6;
    lines.forEach(([label, value], i) => {
      const lx = 14, ly = y + i * 8;
      if (ly > 265) return;
      doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(100, 116, 139);
      doc.text(label, lx, ly);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(30, 41, 59);
      doc.text(value, lx + 28, ly);
    });

    // CGPA badge on right
    const bx = W / 2 + 10, by = y;
    doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, by, colW, 44, 4, 4, 'FD');
    doc.setFontSize(28); doc.setFont('helvetica', 'bold'); doc.setTextColor(...rgbCgpa);
    doc.text((cgpa ?? 0).toFixed(2), bx + colW / 2, by + 18, { align: 'center' });
    doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 116, 139);
    doc.text('CGPA / 4.0', bx + colW / 2, by + 26, { align: 'center' });
    doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(...rgbCgpa);
    doc.text(getCgpaLabel(cgpa), bx + colW / 2, by + 34, { align: 'center' });

    // Stats row
    const enrolled = student.enrolledCourses || [];
    const totalCredits = enrolled.reduce((s, c) => s + (c.credits || 0), 0);
    const stats = [
      { label: 'Enrolled', value: enrolled.length },
      { label: 'Graded',   value: grades.length   },
      { label: 'Credits',  value: totalCredits     },
    ];
    const sw = (colW - 8) / 3;
    stats.forEach((s, i) => {
      const sx = bx + i * (sw + 4), sy = by + 46;
      doc.setFillColor(240, 249, 255); doc.roundedRect(sx, sy, sw, 14, 2, 2, 'F');
      doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 41, 59);
      doc.text(String(s.value), sx + sw / 2, sy + 7, { align: 'center' });
      doc.setFontSize(6); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 116, 139);
      doc.text(s.label, sx + sw / 2, sy + 12, { align: 'center' });
    });

    y += 70;
  }

  // ── Grades ────────────────────────────────────────────────────────────────
  if (sections.grades && grades.length > 0) {
    sectionBand('📊 Academic Grades', [15, 118, 110]);

    // Group by semester
    const byTerm = grades.reduce((acc, g) => {
      const key = `${g.semester} ${g.year}`;
      (acc[key] = acc[key] || []).push(g);
      return acc;
    }, {});

    for (const [term, termGrades] of Object.entries(byTerm)) {
      if (y > 240) { doc.addPage(); y = 15; }
      const avg = termGrades.reduce((s, g) => s + (g.semesterGrade?.gradePoint ?? 0), 0) / termGrades.length;
      doc.setFillColor(51, 65, 85); doc.roundedRect(14, y, W - 28, 7, 1, 1, 'F');
      doc.setTextColor(255, 255, 255); doc.setFontSize(8); doc.setFont('helvetica', 'bold');
      doc.text(`${term}   —   Semester GPA: ${(avg ?? 0).toFixed(2)}`, 18, y + 4.8);
      y += 9;

      autoTable(doc, {
        startY: y,
        head: [['Code', 'Course Name', 'Credits', 'Final', 'Practical', 'Total', 'Grade', 'GPA Points']],
        body: termGrades.map(g => [
          g.course?.courseCode || '—',
          (g.course?.courseName || '—') + (g.isRetake ? ' ↩' : ''),
          g.course?.credits || '—',
          g.semesterGrade?.finalScore != null ? g.semesterGrade.finalScore : '—',
          g.semesterGrade?.practicalScore != null ? g.semesterGrade.practicalScore : '—',
          g.semesterGrade?.totalScore != null ? Number(g.semesterGrade.totalScore).toFixed(1) : '—',
          g.semesterGrade?.grade || '—',
          g.semesterGrade?.gradePoint != null ? Number(g.semesterGrade.gradePoint).toFixed(2) : '—',
        ]),
        theme: 'grid',
        styles: { fontSize: 7.5, cellPadding: 2.5, textColor: [30, 41, 59] },
        headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold', fontSize: 8 },
        alternateRowStyles: { fillColor: [240, 253, 250] },
        columnStyles: {
          0: { fontStyle: 'bold', textColor: [15, 118, 110] },
          6: { halign: 'center', fontStyle: 'bold' },
          7: { halign: 'center' },
        },
        margin: { left: 14, right: 14 },
      });
      y = doc.lastAutoTable.finalY + 8;
    }

    // CGPA summary row
    if (y > 260) { doc.addPage(); y = 15; }
    doc.setFillColor(30, 41, 59); doc.roundedRect(14, y, W - 28, 10, 2, 2, 'F');
    doc.setTextColor(255, 255, 255); doc.setFontSize(10); doc.setFont('helvetica', 'bold');
    doc.text(`Cumulative GPA (CGPA): ${(cgpa ?? 0).toFixed(2)}  —  ${getCgpaLabel(cgpa)}`, W / 2, y + 6.5, { align: 'center' });
    y += 16;
  }

  // ── Enrolled Courses ──────────────────────────────────────────────────────
  if (sections.courses) {
    const enrolled = student.enrolledCourses || [];
    if (y > 230) { doc.addPage(); y = 15; }
    sectionBand(`📚 Currently Enrolled Courses (${enrolled.length})`, [79, 70, 229]);

    if (enrolled.length === 0) {
      doc.setFontSize(10); doc.setTextColor(100, 116, 139);
      doc.text('No courses currently enrolled.', 14, y);
      y += 10;
    } else {
      autoTable(doc, {
        startY: y,
        head: [['Code', 'Course Name', 'Major', 'Credits', 'Year', 'Semester', 'Instructor']],
        body: enrolled.map(c => [
          c.courseCode || '—',
          c.courseName || '—',
          c.major || 'Shared',
          c.credits || '—',
          c.year ? `Year ${c.year}` : '—',
          c.semester || '—',
          c.instructor || '—',
        ]),
        theme: 'grid',
        styles: { fontSize: 7.5, cellPadding: 2.5, textColor: [30, 41, 59] },
        headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold', fontSize: 8 },
        alternateRowStyles: { fillColor: [245, 243, 255] },
        columnStyles: { 0: { fontStyle: 'bold', textColor: [79, 70, 229] }, 3: { halign: 'center' } },
        margin: { left: 14, right: 14 },
      });
      y = doc.lastAutoTable.finalY + 8;
    }
  }

  // ── Footer on every page ──────────────────────────────────────────────────
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const pH = doc.internal.pageSize.getHeight();
    doc.setFillColor(248, 250, 252); doc.rect(0, pH - 12, W, 12, 'F');
    doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 116, 139);
    doc.text(`HNU Portal — Student Report: ${student.firstName} ${student.lastName} (${student.studentId})`, 14, pH - 4);
    doc.text(`Page ${i} of ${pageCount}`, W - 14, pH - 4, { align: 'right' });
  }

  const fn = `HNU_Report_${student.firstName}_${student.lastName}_${new Date().toISOString().slice(0,10)}.pdf`;
  doc.save(fn);
};

// ── Excel generator ───────────────────────────────────────────────────────────
const generateStudentExcel = async (sections, student, gradesData) => {
  const { downloadStyledExcel } = await import('../../utils/excelExport');
  const isRTL = typeof document !== 'undefined' && document.documentElement?.dir === 'rtl';
  const cgpa  = gradesData?.cgpa || 0;
  const grades = gradesData?.grades || [];
  const now   = new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });
  const sheets = [];

  if (sections.info) {
    const enrolled = student.enrolledCourses || [];
    const totalCredits = enrolled.reduce((s, c) => s + (c.credits || 0), 0);
    sheets.push({
      name: 'Student Info',
      bannerRowIndex: 0,
      headerRowIndex: 3,
      colWidths: [22, 35],
      rows: [
        ['HNU University Portal — Student Report'],
        [`Generated: ${now}`],
        [],
        ['Field', 'Value'],
        ['Full Name',   `${student.firstName} ${student.lastName}`],
        ['Student ID',  student.studentId || '—'],
        ['Email',       student.email || '—'],
        ['Major',       student.major || '—'],
        ['Year',        student.year ? `Year ${student.year}` : '—'],
        ['Group',       student.lectureGroup ? `Group ${student.lectureGroup} — Section ${student.section}` : '—'],
        ['CGPA',        +(cgpa ?? 0).toFixed(2)],
        ['Standing',    getCgpaLabel(cgpa)],
        ['Enrolled Courses', enrolled.length],
        ['Total Credits', totalCredits],
        ['Graded Courses', grades.length],
      ],
    });
  }

  if (sections.grades && grades.length > 0) {
    const passGP = 1.0;
    const passCount = grades.filter(g => (g.semesterGrade?.gradePoint ?? 0) >= passGP).length;
    const failCount = grades.length - passCount;
    const totalCreditsAttempted = grades.reduce((s, g) => s + (g.course?.credits || 0), 0);
    const totalCreditsEarned    = grades.filter(g => (g.semesterGrade?.gradePoint ?? 0) >= passGP).reduce((s, g) => s + (g.course?.credits || 0), 0);

    const calcTotal = (g) => {
      const t = g.semesterGrade?.totalScore;
      return t != null ? +Number(t).toFixed(1) : '—';
    };

    const gradesHeader = [
      'Semester', 'Year', 'Course Code', 'Course Name', 'Major', 'Course Year', 'Sem No.',
      'Credits', 'Instructor',
      'Final Score', 'Practical Score', 'Total (/100)',
      'Letter Grade', 'GPA Points', 'Weighted Points', 'Status', 'Retake'
    ];
    sheets.push({
      name: 'Grades',
      bannerRowIndex: 0,
      headerRowIndex: 3,
      colWidths: [12, 6, 13, 30, 10, 11, 7, 8, 22, 11, 17, 12, 13, 14, 11, 16, 8],
      rows: [
        [`HNU University Portal — Grade Record: ${student.firstName} ${student.lastName} (${student.studentId || ''})`],
        [`CGPA: ${(cgpa ?? 0).toFixed(2)}  |  Pass: ${passCount}  |  Fail: ${failCount}  |  Credits Earned: ${totalCreditsEarned}/${totalCreditsAttempted}  |  Generated: ${now}`],
        [],
        gradesHeader,
        ...grades.map(g => {
          const sg       = g.semesterGrade || {};
          const credits  = g.course?.credits || 0;
          const gp       = sg.gradePoint ?? 0;
          const weighted = +(gp * credits).toFixed(2);
          const status   = gp >= passGP ? 'PASS' : 'FAIL';
          return [
            g.semester || '—',
            g.year || '—',
            g.course?.courseCode || '—',
            g.course?.courseName || '—',
            g.course?.major || 'Shared',
            g.course?.year ? `Year ${g.course.year}` : '—',
            g.course?.semester || '—',
            credits,
            g.course?.instructor || '—',
            sg.finalScore != null ? +sg.finalScore : '—',
            sg.practicalScore != null ? +sg.practicalScore : '—',
            calcTotal(g),
            sg.grade || '—',
            +Number(gp).toFixed(2),
            weighted,
            status,
            g.isRetake ? 'Yes' : 'No',
          ];
        }),
        [],
        ['', '', '', '', '', '', '', '', '', '', '', '', 'CGPA →', +(cgpa ?? 0).toFixed(2), '', '', ''],
      ],
    });
  }

  if (sections.courses) {
    const enrolled = student.enrolledCourses || [];
    sheets.push({
      name: 'Enrolled Courses',
      headerRowIndex: 0,
      colWidths: [12, 28, 10, 8, 7, 9, 20],
      rows: [
        ['Course Code', 'Course Name', 'Major', 'Credits', 'Year', 'Semester', 'Instructor'],
        ...enrolled.map(c => [
          c.courseCode || '—',
          c.courseName || '—',
          c.major || 'Shared',
          c.credits || '—',
          c.year ? `Year ${c.year}` : '—',
          c.semester || '—',
          c.instructor || '—',
        ]),
      ],
    });
  }

  await downloadStyledExcel({
    fileName: `HNU_Report_${student.firstName}_${student.lastName}_${new Date().toISOString().slice(0, 10)}.xlsx`,
    sheets,
    isRTL,
  });
};

// ── Report modal ──────────────────────────────────────────────────────────────
const StudentReportModal = ({ student, gradesData, adminUser, onClose }) => {
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const [sections, setSections] = useState({ info: true, grades: true, courses: true });
  const [generating, setGenerating] = useState(false);
  const [genType,    setGenType]    = useState(null);
  const toggle = (k) => setSections(s => ({ ...s, [k]: !s[k] }));

  const OPTS = [
    { key: 'info',    icon: <Icon name="profile" size={16} />, label: t('studentProfile.optInfo'),    desc: t('studentProfile.optInfoDesc') },
    { key: 'grades',  icon: <Icon name="grades" size={16} />,  label: t('studentProfile.optGrades'),  desc: t('studentProfile.optGradesDesc') },
    { key: 'courses', icon: <Icon name="courses" size={16} />, label: t('studentProfile.optCourses'), desc: t('studentProfile.optCoursesDesc') },
  ];
  const hasSelection = OPTS.some(o => sections[o.key]);

  const handleGenerate = async (type) => {
    setGenerating(true); setGenType(type);
    try {
      if (type === 'excel') await generateStudentExcel(sections, student, gradesData);
      else                  await generateStudentPDF(sections, student, gradesData, adminUser);
    } catch (e) { toast(t('report.genFailed') + ': ' + e.message, 'error'); }
    finally { setGenerating(false); setGenType(null); }
  };

  return (
    <div className="report-overlay" onClick={onClose}>
      <div className="report-modal" onClick={e => e.stopPropagation()}>
        <div className="report-modal-header">
          <div>
            <h2>{t('studentProfile.reportTitle')}</h2>
            <p>{student.firstName} {student.lastName} — {student.studentId}</p>
          </div>
          <button className="report-close" onClick={onClose}>✕</button>
        </div>

        <div className="report-options">
          {OPTS.map(o => (
            <label key={o.key} className={`report-option ${sections[o.key] ? 'selected' : ''}`}>
              <input type="checkbox" checked={sections[o.key]} onChange={() => toggle(o.key)} />
              <span className="report-option-icon">{o.icon}</span>
              <div className="report-option-text">
                <strong>{o.label}</strong>
                <span>{o.desc}</span>
              </div>
              <span className={`report-option-check ${sections[o.key] ? 'on' : ''}`}>{sections[o.key] ? '✓' : ''}</span>
            </label>
          ))}
        </div>

        <div className="report-preview">
          <span className="report-preview-label">{t('report.willInclude')}</span>
          {OPTS.filter(o => sections[o.key]).map(o => (
            <span key={o.key} className="report-preview-chip">{o.icon} {o.label}</span>
          ))}
          {!hasSelection && <span style={{ color:'#ef4444', fontSize:13 }}>{t('report.selectAtLeastOne')}</span>}
        </div>

        <div className="report-modal-footer">
          <button className="report-cancel" onClick={onClose}>{t('common.cancel')}</button>
          <button className="report-generate report-generate--excel"
            onClick={() => handleGenerate('excel')}
            disabled={generating || !hasSelection}>
            {generating && genType === 'excel' ? t('report.generating') : t('report.downloadExcel')}
          </button>
          <button className="report-generate"
            onClick={() => handleGenerate('pdf')}
            disabled={generating || !hasSelection}>
            {generating && genType === 'pdf' ? t('report.generating') : t('report.downloadPdf')}
          </button>
        </div>
      </div>
    </div>
  );
};

const StudentProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: adminUser } = useAuth();
  const { t } = useLanguage();
  const isSuperAdmin = adminUser?.role === 'admin' || adminUser?.role === 'superadmin';

  const [student, setStudent]       = useState(null);
  const [gradesData, setGradesData] = useState({ grades: [], cgpa: 0 });
  const [allCourses, setAllCourses] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [activeTab, setActiveTab]   = useState('overview');
  const [showReport, setShowReport] = useState(false);

  // Edit panel state
  const [editName, setEditName]           = useState({ firstName: '', lastName: '' });
  const [editGroup, setEditGroup]         = useState({ lectureGroup: '', section: '' });
  const [resetPwd, setResetPwd]           = useState('');
  const [addCourseId, setAddCourseId]     = useState('');
  const [saving, setSaving]               = useState('');
  const [msg, setMsg]                     = useState({ text: '', ok: true });

  const showMsg = (text, ok = true) => { setMsg({ text, ok }); setTimeout(() => setMsg({ text: '', ok: true }), 3500); };

  const refetch = async () => {
    const res = await studentAPI.getStudentById(id);
    setStudent(res.data);
    setEditName({ firstName: res.data.firstName, lastName: res.data.lastName });
    setEditGroup({ lectureGroup: res.data.lectureGroup || '', section: res.data.section || '' });
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [studentRes, gradesRes, coursesRes] = await Promise.all([
          studentAPI.getStudentById(id),
          gradeAPI.getStudentGradesById(id).catch(() => ({ data: { grades: [], cgpa: 0 } })),
          courseAPI.getAllCourses().catch(() => ({ data: [] })),
        ]);
        setStudent(studentRes.data);
        setGradesData(gradesRes.data || { grades: [], cgpa: 0 });
        setAllCourses(coursesRes.data || []);
        setEditName({ firstName: studentRes.data.firstName, lastName: studentRes.data.lastName });
        setEditGroup({ lectureGroup: studentRes.data.lectureGroup || '', section: studentRes.data.section || '' });
      } catch (err) {
        console.error('Error:', err);
        setFetchError(err.response?.data?.message || err.message || t('studentProfile.failedLoad'));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id, t]);

  // ── Actions ──────────────────────────────────────
  const saveName = async () => {
    setSaving('name');
    try {
      await studentAPI.updateStudent(id, editName);
      await refetch();
      showMsg(t('studentProfile.nameUpdated'));
    } catch { showMsg(t('studentProfile.actionFailed'), false); }
    setSaving('');
  };

  const saveGroup = async () => {
    setSaving('group');
    try {
      await studentAPI.updateStudent(id, { lectureGroup: editGroup.lectureGroup, section: editGroup.section });
      await refetch();
      showMsg(t('studentProfile.groupUpdated'));
    } catch { showMsg(t('studentProfile.actionFailed'), false); }
    setSaving('');
  };

  const handleResetPassword = async () => {
    setSaving('pwd');
    try {
      const pwd = resetPwd.trim() || undefined;
      const res = await studentAPI.resetPassword(id, pwd);
      showMsg('✅ ' + res.data.message);
      setResetPwd('');
    } catch { showMsg(t('studentProfile.actionFailed'), false); }
    setSaving('');
  };

  const handleAddCourse = async () => {
    if (!addCourseId) { showMsg(t('studentProfile.selectCourseReq'), false); return; }
    setSaving('add');
    try {
      const res = await studentAPI.addCourseToStudent(id, addCourseId);
      setStudent(res.data);
      setAddCourseId('');
      showMsg(t('studentProfile.courseAdded'));
    } catch (e) { showMsg('❌ ' + (e.response?.data?.message || t('common.error')), false); }
    setSaving('');
  };

  const { confirm } = useFeedback();

  const handleRemoveCourse = async (courseId) => {
    if (!(await confirm(t('studentProfile.confirmRemoveCourse'), { danger: true }))) return;
    setSaving('remove-' + courseId);
    try {
      const res = await studentAPI.removeCourseFromStudent(id, courseId);
      setStudent(res.data);
      showMsg(t('studentProfile.courseRemoved'));
    } catch (e) { showMsg('❌ ' + (e.response?.data?.message || t('common.error')), false); }
    setSaving('');
  };

  // ── Helpers ───────────────────────────────────────

  const buildSchedule = () => {
    const schedule = {};
    DAYS_ORDER.forEach(day => { schedule[day] = {}; });
    (student?.enrolledCourses || []).forEach((course, idx) => {
      (course.schedule?.days || []).forEach(day => {
        if (schedule[day] !== undefined)
          schedule[day][course.schedule?.time || ''] = { course, color: COLORS[idx % COLORS.length] };
      });
    });
    return schedule;
  };

  const activeDays = DAYS_ORDER.filter(day =>
    (student?.enrolledCourses || []).some(c => c.schedule?.days?.includes(day))
  );

  if (loading) return <div className="sp-loading"><div className="sp-spinner"></div><p>{t('common.loading')}</p></div>;
  if (fetchError) return <div className="sp-error"><p>⚠️ {fetchError}</p><button onClick={() => navigate(-1)}>{t('studentProfile.goBack')}</button></div>;
  if (!student) return <div className="sp-error"><p>{t('studentProfile.notFound')}</p><button onClick={() => navigate(-1)}>{t('studentProfile.goBack')}</button></div>;

  const schedule    = buildSchedule();
  const cgpa        = gradesData?.cgpa || 0;
  const grades      = gradesData?.grades || [];
  const enrolledCourses = student.enrolledCourses || [];
  const enrolledIds     = enrolledCourses.map(c => c._id);
  const availableCourses = allCourses.filter(c => {
    if (enrolledIds.includes(c._id)) return false;
    const isShared = !c.major || c.major === 'Shared' || c.major === 'shared';
    const matchesMajor = c.major === student.major;
    return isShared || matchesMajor;
  });

  const gradesBySemester = grades.reduce((acc, g) => {
    const key = `${g.semester} ${g.year}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(g);
    return acc;
  }, {});

  return (
    <div className="student-profile">
      {showReport && (
        <StudentReportModal
          student={student}
          gradesData={gradesData}
          adminUser={adminUser}
          onClose={() => setShowReport(false)}
        />
      )}

      <div className="sp-top-bar">
        <button className="sp-back-btn" onClick={() => navigate(-1)}>{t('studentProfile.back')}</button>
        <button className="report-trigger-btn" onClick={() => setShowReport(true)}>{t('studentProfile.downloadReport')}</button>
      </div>

      {/* Floating message */}
      {msg.text && (
        <div className={`sp-float-msg ${msg.ok ? 'sp-float-ok' : 'sp-float-err'}`}>{msg.text}</div>
      )}

      {/* Hero */}
      <div className="sp-hero">
        <div className="sp-avatar">
          {student.profilePicture ? (
            <img src={(student.profilePicture.startsWith('data:') || student.profilePicture.startsWith('http://') || student.profilePicture.startsWith('https://')) ? student.profilePicture : `${API_URL}/${student.profilePicture}`}
              alt={`${student.firstName} ${student.lastName}`} className="sp-avatar-img" />
          ) : (<>{student.firstName?.[0]}{student.lastName?.[0]}</>)}
        </div>
        <div className="sp-hero-info">
          <h1>{student.firstName} {student.lastName}</h1>
          <p className="sp-subtitle">{student.studentId} · {student.email}</p>
          <p className="sp-meta">
            {student.major} · {t('gradeStats.yearLabel', { year: student.year })}
            {student.lectureGroup ? ` · ${t('studentProfile.groupSectionMeta', { group: student.lectureGroup, section: student.section })}` : ''}
          </p>
        </div>
        <div className="sp-cgpa-card" style={{ borderColor: getCgpaColor(cgpa) }}>
          <div className="sp-cgpa-value" style={{ color: getCgpaColor(cgpa) }}>{cgpa}</div>
          <div className="sp-cgpa-label">{t('studentProfile.cgpa')}</div>
          <div className="sp-cgpa-status" style={{ color: getCgpaColor(cgpa) }}>{getCgpaLabel(cgpa, t)}</div>
        </div>
      </div>

      {/* Stats */}
      <div className="sp-stats-row">
        <div className="sp-stat"><div className="sp-stat-value">{enrolledCourses.length}</div><div className="sp-stat-label">{t('studentProfile.enrolledStat')}</div></div>
        <div className="sp-stat"><div className="sp-stat-value">{grades.length}</div><div className="sp-stat-label">{t('studentProfile.gradesStat')}</div></div>
        <div className="sp-stat"><div className="sp-stat-value">{enrolledCourses.reduce((s,c)=>s+(c.credits||0),0)}</div><div className="sp-stat-label">{t('studentProfile.creditsStat')}</div></div>
        {student.lectureGroup && <div className="sp-stat"><div className="sp-stat-value">G{student.lectureGroup}</div><div className="sp-stat-label">{t('studentProfile.groupStat')}</div></div>}
        {student.section      && <div className="sp-stat"><div className="sp-stat-value">S{student.section}</div><div className="sp-stat-label">{t('studentProfile.sectionStat')}</div></div>}
        <div className="sp-stat"><div className="sp-stat-value" style={{ color: getCgpaColor(cgpa) }}>{cgpa}</div><div className="sp-stat-label">{t('studentProfile.cgpa')}</div></div>
      </div>

      {/* Tabs */}
      <div className="sp-tabs">
        {['overview','grades','schedule', ...(isSuperAdmin ? ['manage'] : [])].map(tab => (
          <button key={tab} className={`sp-tab ${activeTab===tab?'active':''}`} onClick={() => setActiveTab(tab)}>
            {tab==='overview' && t('studentProfile.tabOverview')}
            {tab==='grades'   && t('studentProfile.tabGrades')}
            {tab==='schedule' && t('studentProfile.tabSchedule')}
            {tab==='manage'   && t('studentProfile.tabManage')}
          </button>
        ))}
      </div>

      <div className="sp-content">

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="sp-overview">
            <div className="sp-section">
              <h2>{t('studentProfile.enrolledCoursesHeading', { count: enrolledCourses.length })}</h2>
              {enrolledCourses.length > 0 ? (
                <div className="sp-courses-grid">
                  {enrolledCourses.map((course, idx) => (
                    <div key={course._id} className="sp-course-card" style={{ borderLeftColor: COLORS[idx % COLORS.length] }}>
                      <div className="sp-course-code" style={{ color: COLORS[idx % COLORS.length] }}>{course.courseCode}</div>
                      <div className="sp-course-name">{course.courseName}</div>
                      <div className="sp-course-meta">
                        <span>👤 {course.instructor}</span>
                        <span>📚 {t('courses.creditsCount', { credits: course.credits })}</span>
                      </div>
                      {course.schedule?.days?.length > 0 && (
                        <div className="sp-course-schedule">🕒 {course.schedule.days.map(d => t(`schedule.${d.toLowerCase()}`) || d).join(', ')} · {course.schedule.time}</div>
                      )}
                      {course.prerequisites?.length > 0 && (
                        <div className="sp-prereq-list">
                          <strong>{t('studentProfile.prerequisites')}:</strong>
                          {course.prerequisites.map((p,i) => <span key={i} className="sp-prereq-tag">{p}</span>)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : <div className="sp-empty">{t('studentProfile.noEnrolled')}</div>}
            </div>
          </div>
        )}

        {/* GRADES */}
        {activeTab === 'grades' && (
          <div className="sp-grades">
            {grades.length > 0 ? Object.entries(gradesBySemester).map(([semester, semGrades]) => (
              <div key={semester} className="sp-section">
                <h2>📅 {semester}</h2>
                <div className="sp-grades-table">
                  <div className="sp-table-header"><span>{t('gradeStats.colCourse')}</span><span>{t('gradeStats.colCode')}</span><span>{t('gradeStats.colGrade')}</span><span>{t('studentProfile.points')}</span></div>
                  {semGrades.map(g => (
                    <div key={g._id} className="sp-table-row">
                      <span>{g.course?.courseName || '—'}</span>
                      <span className="sp-course-code-badge">{g.course?.courseCode || '—'}</span>
                      <span className="sp-grade-badge" style={{color:getCgpaColor(g.semesterGrade?.gradePoint)}}>{g.semesterGrade?.grade || '—'}</span>
                      <span>{g.semesterGrade?.gradePoint != null ? Number(g.semesterGrade.gradePoint).toFixed(1) : '—'}</span>
                    </div>
                  ))}
                  <div className="sp-table-footer">
                    <span>{t('studentProfile.semAverage')}</span><span></span><span></span>
                    <span style={{color:getCgpaColor(semGrades.reduce((s,g)=>s+(g.semesterGrade?.gradePoint??0),0)/semGrades.length)}}>
                      {(semGrades.reduce((s,g)=>s+(g.semesterGrade?.gradePoint??0),0)/semGrades.length).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            )) : <div className="sp-empty">{t('studentProfile.noGrades')}</div>}
          </div>
        )}

        {/* SCHEDULE */}
        {activeTab === 'schedule' && (
          <div className="sp-schedule">
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10, marginBottom:16 }}>
              <h2>{t('studentProfile.weeklySchedule')}</h2>
              {enrolledCourses.length > 0 && (() => {
                // Build slots from enrolled courses for export
                const slots = [];
                enrolledCourses.forEach(course => {
                  (course.schedule?.days || []).forEach(day => {
                    slots.push({
                      day, courseCode: course.courseCode, courseName: course.courseName,
                      startTime: course.schedule?.time?.split('–')[0]?.trim() || course.schedule?.time || '',
                      endTime: course.schedule?.time?.split('–')[1]?.trim() || '',
                      type: 'lecture', venue: course.schedule?.room || '',
                      staffName: course.instructor || '',
                    });
                  });
                });
                const fileBase = `HNU_${student.firstName}_${student.lastName}_Schedule`;
                return (
                  <div style={{ display:'flex', gap:8 }}>
                    <button className="report-trigger-btn report-trigger-btn--excel"
                      onClick={() => exportScheduleExcel({ slots, title: `${student.firstName} ${student.lastName} — Schedule`, subtitle: `ID: ${student.studentId}`, fileName: fileBase + '.xlsx' })}>
                      <Icon name="excel" size={15} /> {t('common.excel')}
                    </button>
                    <button className="report-trigger-btn"
                      onClick={() => exportSchedulePDF({ slots, title: `${student.firstName} ${student.lastName} — Schedule`, subtitle: `ID: ${student.studentId}`, fileName: fileBase + '.pdf' })}>
                      <Icon name="pdf" size={15} /> {t('common.pdf')}
                    </button>
                  </div>
                );
              })()}
            </div>
            {enrolledCourses.length > 0 ? (
              <>
                <div className="sp-timetable">
                  <div className="sp-timetable-header" style={{ gridTemplateColumns: `80px repeat(${activeDays.length}, 1fr)` }}>
                    <div className="sp-time-col"></div>
                    {activeDays.map(day => <div key={day} className="sp-day-header">{t(`schedule.${day.toLowerCase()}`)}</div>)}
                  </div>
                  {HOURS.map(hour => (
                    <div key={hour} className="sp-timetable-row" style={{ gridTemplateColumns: `80px repeat(${activeDays.length}, 1fr)` }}>
                      <div className="sp-time-label">{hour}</div>
                      {activeDays.map(day => {
                        const slot = schedule[day]?.[hour];
                        return (
                          <div key={day} className="sp-slot">
                            {slot && <div className="sp-slot-content" style={{background:slot.color}}>
                              <div className="sp-slot-code">{slot.course.courseCode}</div>
                              <div className="sp-slot-name">{slot.course.courseName}</div>
                            </div>}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <div className="sp-legend">
                  {enrolledCourses.map((course,idx) => (
                    <div key={course._id} className="sp-legend-item">
                      <div className="sp-legend-color" style={{background:COLORS[idx%COLORS.length]}}></div>
                      <span>{course.courseCode} - {course.courseName}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : <div className="sp-empty">{t('studentProfile.noEnrolled')}</div>}
          </div>
        )}

        {/* MANAGE (superadmin only) */}
        {activeTab === 'manage' && isSuperAdmin && (
          <div className="sp-manage">

            {/* Edit Name */}
            <div className="sp-manage-card">
              <h3>{t('studentProfile.editName')}</h3>
              <div className="sp-manage-row">
                <input value={editName.firstName} onChange={e=>setEditName({...editName,firstName:e.target.value})} placeholder={t('register.firstName')} />
                <input value={editName.lastName}  onChange={e=>setEditName({...editName,lastName:e.target.value})}  placeholder={t('register.lastName')} />
                <button className="sp-btn-save" onClick={saveName} disabled={saving==='name'}>
                  {saving==='name'?t('common.saving'):t('studentProfile.saveName')}
                </button>
              </div>
            </div>

            {/* Change Group / Section */}
            <div className="sp-manage-card">
              <h3>{t('studentProfile.changeGroup')}</h3>
              <div className="sp-manage-row">
                <select value={editGroup.lectureGroup} onChange={e=>setEditGroup({...editGroup,lectureGroup:e.target.value})}>
                  <option value="">{t('studentProfile.selectGroupPh')}</option>
                  {[1,2,3,4,5,6].map(g=><option key={g} value={g}>{t('viewSchedule.groupOption', { n: g })}</option>)}
                </select>
                <select value={editGroup.section} onChange={e=>setEditGroup({...editGroup,section:e.target.value})}>
                  <option value="">{t('studentProfile.selectSectionPh')}</option>
                  <option value="1">{t('viewSchedule.sectionOption', { n: 1 })}</option>
                  <option value="2">{t('viewSchedule.sectionOption', { n: 2 })}</option>
                </select>
                <button className="sp-btn-save" onClick={saveGroup} disabled={saving==='group'}>
                  {saving==='group'?t('common.saving'):t('studentProfile.saveGroup')}
                </button>
              </div>
            </div>

            {/* Add Course */}
            <div className="sp-manage-card">
              <h3>{t('studentProfile.addCourse')}</h3>
              <div className="sp-manage-row">
                <select value={addCourseId} onChange={e=>setAddCourseId(e.target.value)} style={{flex:2}}>
                  <option value="">{t('studentProfile.selectCourseAdd')}</option>
                  {availableCourses.map(c=>(
                    <option key={c._id} value={c._id}>[{c.courseCode}] {c.courseName} ({c.credits})</option>
                  ))}
                </select>
                <button className="sp-btn-save" onClick={handleAddCourse} disabled={saving==='add'}>
                  {saving==='add'?t('studentProfile.adding'):t('studentProfile.addCourseBtn')}
                </button>
              </div>
            </div>

            {/* Remove Course */}
            <div className="sp-manage-card">
              <h3>{t('studentProfile.removeCourse')}</h3>
              {enrolledCourses.length === 0
                ? <p className="sp-empty-small">{t('studentProfile.noEnrolled')}</p>
                : <div className="sp-remove-list">
                    {enrolledCourses.map(course => (
                      <div key={course._id} className="sp-remove-item">
                        <div>
                          <span className="sp-remove-code">{course.courseCode}</span>
                          <span className="sp-remove-name">{course.courseName}</span>
                          <span className="sp-remove-credits">{t('courses.creditsCount', { credits: course.credits })}</span>
                        </div>
                        <button className="sp-btn-remove" onClick={()=>handleRemoveCourse(course._id)} disabled={saving==='remove-'+course._id}>
                          {saving==='remove-'+course._id ? '…' : t('studentProfile.removeBtn')}
                        </button>
                      </div>
                    ))}
                  </div>
              }
            </div>

            {/* Reset Password */}
            <div className="sp-manage-card">
              <h3>{t('studentProfile.resetPassword')}</h3>
              <div className="sp-manage-row">
                <input type="text" value={resetPwd} onChange={e=>setResetPwd(e.target.value)}
                  placeholder={t('studentProfile.newPwPh')} style={{flex:2}} />
                <button className="sp-btn-danger" onClick={handleResetPassword} disabled={saving==='pwd'}>
                  {saving==='pwd'?t('studentProfile.resetting'):t('studentProfile.resetPwBtn')}
                </button>
              </div>
              <p className="sp-manage-hint">{t('studentProfile.resetPwHint')}</p>
            </div>

          </div>
        )}
      </div>
    </div>
  );
};

export default StudentProfile;


