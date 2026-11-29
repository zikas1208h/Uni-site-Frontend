import React, { useState, useEffect, useCallback } from 'react';
import { Calendar } from 'lucide-react';
import { scheduleAPI, courseAPI, staffAPI } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useFeedback } from '../../context/FeedbackContext';
import './ScheduleConfig.css';

const DAYS_ALL  = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const ROOM_TYPES = ['room','amphitheatre','lab'];

const defaultConfig = {
  workingDays: ['Sunday','Monday','Tuesday','Wednesday','Thursday'],
  dayStartTime: '08:00', dayEndTime: '18:00',
  breakBetweenSlots: 0,
  lectureDuration: 120, sectionDuration: 120, labDuration: 120,
  maxLecturesPerDay: 2, maxSectionsPerDay: 5, maxSlotsPerStudentPerDay: 5,
  rooms: [], semester: 'Spring', year: 2026,
};

const ScheduleConfig = () => {
  const { t } = useLanguage();
  const { confirm } = useFeedback();
  const [config, setConfig]         = useState(defaultConfig);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genMaster, setGenMaster]   = useState(false);
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');
  const [warnings, setWarnings]     = useState([]);
  const [newRoom, setNewRoom]       = useState({ name: '', type: 'room', capacity: 40 });

  // Targeted generation filter
  const [filterYear,     setFilterYear]     = useState('2');
  const [filterSemester, setFilterSemester] = useState('Spring');
  const [genFiltered,    setGenFiltered]    = useState(false);

  // Course-staff assignment
  const [courses,    setCourses]    = useState([]);
  const [allDoctors, setAllDoctors] = useState([]);
  const [allAssts,   setAllAssts]   = useState([]);
  const [staffTab,   setStaffTab]   = useState(false);

  const load = useCallback(async () => {
    try {
      const [cfgRes, courseRes, staffRes] = await Promise.all([
        scheduleAPI.getConfig().catch(() => ({ data: defaultConfig })),
        courseAPI.getAllCourses().catch(() => ({ data: [] })),
        staffAPI.getAll().catch(() => ({ data: [] })),
      ]);
      setConfig(cfgRes.data || defaultConfig);

      // Load course-staff assignments
      const csRes = await scheduleAPI.getCourseStaff().catch(() => ({ data: [] }));
      // Merge scheduleDoctors / scheduleAssistants into courses list
      const csMap = {};
      (csRes.data || []).forEach(c => { csMap[c._id] = c; });
      const merged = (courseRes.data || []).map(c => ({
        ...c,
        scheduleDoctors:    csMap[c._id]?.scheduleDoctors    || [],
        scheduleAssistants: csMap[c._id]?.scheduleAssistants || [],
      }));
      setCourses(merged);

      const staffList = staffRes.data?.data || staffRes.data || [];
      setAllDoctors(staffList.filter(s => s.role === 'doctor' || s.role === 'superadmin'));
      setAllAssts(staffList.filter(s => s.role === 'assistant'));
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const setField = (k, v) => setConfig(p => ({ ...p, [k]: v }));
  const toggleDay = (d) => {
    const curr = config.workingDays || [];
    setField('workingDays', curr.includes(d) ? curr.filter(x => x !== d) : [...curr, d]);
  };
  const addRoom = () => {
    if (!newRoom.name.trim()) return;
    setConfig(p => ({ ...p, rooms: [...(p.rooms||[]), { ...newRoom }] }));
    setNewRoom({ name: '', type: 'room', capacity: 40 });
  };
  const removeRoom = (i) => setConfig(p => ({ ...p, rooms: p.rooms.filter((_,idx) => idx !== i) }));
  const updateRoom = (i,k,v) => setConfig(p => {
    const rooms = [...p.rooms]; rooms[i] = { ...rooms[i], [k]: k==='capacity'?Number(v):v };
    return { ...p, rooms };
  });

  // Toggle a doctor/assistant for a course
  const toggleCourseStaff = async (courseId, staffId, type, currentList) => {
    const ids = currentList.map(s => s._id || s);
    const next = ids.includes(staffId) ? ids.filter(id => id !== staffId) : [...ids, staffId];
    const update = type === 'doctor' ? { doctors: next } : { assistants: next };
    try {
      const res = await scheduleAPI.setCourseStaff(courseId, update);
      setCourses(prev => prev.map(c => c._id === courseId ? {
        ...c,
        scheduleDoctors:    res.data.scheduleDoctors    || c.scheduleDoctors,
        scheduleAssistants: res.data.scheduleAssistants || c.scheduleAssistants,
      } : c));
    } catch(e) { setError('Failed to update course staff: ' + (e.response?.data?.message || e.message)); }
  };

  const handleSave = async () => {
    setSaving(true); setError(''); setSuccess('');
    try { await scheduleAPI.saveConfig(config); setSuccess(t('scheduleConfig.configSaved')); }
    catch(e) { setError(e.response?.data?.message || t('common.error')); }
    finally { setSaving(false); }
  };

  const handleGenerateMaster = async () => {
    if (!(await confirm(t('scheduleConfig.confirmGenMaster')))) return;
    setGenMaster(true); setError(''); setSuccess(''); setWarnings([]);
    try {
      const r = await scheduleAPI.generateMaster({});
      setSuccess(`✅ ${r.data.message}`);
      if (r.data.warnings?.length) setWarnings(r.data.warnings);
    } catch(e) { setError(e.response?.data?.message || t('scheduleConfig.error')); }
    finally { setGenMaster(false); }
  };

  const handleGenerateFiltered = async () => {
    if (!(await confirm(t('scheduleConfig.confirmGenMaster')))) return;
    setGenFiltered(true); setError(''); setSuccess(''); setWarnings([]);
    try {
      const params = {};
      if (filterYear)     params.filterYear     = Number(filterYear);
      if (filterSemester) params.filterSemester = filterSemester;
      const r = await scheduleAPI.generateMaster(params);
      setSuccess(`✅ ${r.data.message}`);
      if (r.data.warnings?.length) setWarnings(r.data.warnings);
    } catch(e) { setError(e.response?.data?.message || t('scheduleConfig.error')); }
    finally { setGenFiltered(false); }
  };

  const handleGenerateAll = async () => {
    if (!(await confirm(t('scheduleConfig.confirmPushAll')))) return;
    setGenerating(true); setError(''); setSuccess('');
    try { const r = await scheduleAPI.generateAll(); setSuccess(`✅ ${r.data.message}`); }
    catch(e) { setError(e.response?.data?.message || t('common.error')); }
    finally { setGenerating(false); }
  };

  if (loading) return <div className="sc-page"><div className="sc-loader"><div className="sc-spinner"/><p>{t('common.loading')}</p></div></div>;

  return (
    <div className="sc-page">
      <div className="sc-header">
        <div>
          <h1 style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <Calendar size={26} />
            {t('scheduleConfig.title')}
          </h1>
          <p>{t('scheduleConfig.subtitle')}</p>
        </div>
      <div className="sc-header-actions">
          {/* ── Targeted generation panel ── */}
          <div className="sc-gen-filter">
            <span className="sc-gen-filter-label">{t('scheduleConfig.generateFor')}</span>
            <select
              value={filterYear}
              onChange={e => setFilterYear(e.target.value)}
              className="sc-gen-select"
              title={t('common.year')}
            >
              <option value="">{t('scheduleConfig.allYears')}</option>
              <option value="1">{t('common.yearN', { n: 1 })}</option>
              <option value="2">{t('common.yearN', { n: 2 })}</option>
              <option value="3">{t('common.yearN', { n: 3 })}</option>
              <option value="4">{t('common.yearN', { n: 4 })}</option>
            </select>
            <select
              value={filterSemester}
              onChange={e => setFilterSemester(e.target.value)}
              className="sc-gen-select"
              title={t('common.semester')}
            >
              <option value="">{t('scheduleConfig.allSemesters')}</option>
              <option value="Fall">{t('common.fall')}</option>
              <option value="Spring">{t('common.spring')}</option>
              <option value="Summer">{t('common.summer')}</option>
            </select>
            <button
              className="sc-btn sc-btn--gold"
              onClick={handleGenerateFiltered}
              disabled={genFiltered}
            >
              {genFiltered ? t('scheduleConfig.generating') : t('scheduleConfig.generateFiltered')}
            </button>
          </div>

          {/* ── Full generation & push ── */}
          <button className="sc-btn sc-btn--outline" onClick={handleGenerateMaster} disabled={genMaster}>
            {genMaster ? t('common.loading') : t('scheduleConfig.generateAllCourses')}
          </button>
          <button className="sc-btn sc-btn--secondary" onClick={handleGenerateAll} disabled={generating}>
            {generating ? t('common.loading') : t('scheduleConfig.pushAllStudents')}
          </button>
          <button className="sc-btn sc-btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? t('scheduleConfig.saving') : t('scheduleConfig.saveConfig')}
          </button>
        </div>
      </div>

      {error   && <div className="sc-alert sc-alert--err">{error}</div>}
      {success && <div className="sc-alert sc-alert--ok">{success}</div>}
      {warnings.length > 0 && (
        <div className="sc-alert sc-alert--warn">
          <strong>{t('scheduleConfig.warningsLabel', { count: warnings.length })}</strong>
          <ul style={{margin:'6px 0 0 16px'}}>{warnings.map((w,i)=><li key={i}>{w}</li>)}</ul>
        </div>
      )}

      {/* Tab switcher */}
      <div className="sc-tabs">
        <button className={`sc-tab ${!staffTab?'active':''}`} onClick={()=>setStaffTab(false)}>{t('scheduleConfig.tabConfigRooms')}</button>
        <button className={`sc-tab ${staffTab?'active':''}`}  onClick={()=>setStaffTab(true)}>{t('scheduleConfig.tabCourseStaff')}</button>
      </div>

      {!staffTab ? (
        <div className="sc-grid">
          {/* Semester */}
          <div className="sc-card">
            <h2>{t('scheduleConfig.semesterCard')}</h2>
            <div className="sc-row">
              <div className="sc-field"><label>{t('common.semester')}</label>
                <select value={config.semester} onChange={e=>setField('semester',e.target.value)}>
                  <option value="Fall">{t('common.fall')}</option>
                  <option value="Spring">{t('common.spring')}</option>
                  <option value="Summer">{t('common.summer')}</option>
                </select>
              </div>
              <div className="sc-field"><label>{t('common.year')}</label>
                <input type="number" min="2020" max="2035" value={config.year} onChange={e=>setField('year',Number(e.target.value))}/>
              </div>
            </div>
          </div>

          {/* Working Days */}
          <div className="sc-card">
            <h2>{t('scheduleConfig.workingDaysCard')}</h2>
            <div className="sc-days">
              {DAYS_ALL.map(d=>(
                <button key={d} className={`sc-day-btn ${(config.workingDays||[]).includes(d)?'active':''}`} onClick={()=>toggleDay(d)}>
                  {t(`schedule.${d.toLowerCase()}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Time window — fixed per requirements */}
          <div className="sc-card">
            <h2>{t('scheduleConfig.timeWindowCard')}</h2>
            <p className="sc-card-hint">{t('scheduleConfig.timeWindowHint')}</p>
            <div className="sc-row">
              <div className="sc-field"><label>{t('scheduleConfig.startLabel')}</label>
                <input type="time" value={config.dayStartTime} onChange={e=>setField('dayStartTime',e.target.value)}/>
              </div>
              <div className="sc-field"><label>{t('scheduleConfig.endLabel')}</label>
                <input type="time" value={config.dayEndTime}   onChange={e=>setField('dayEndTime',e.target.value)}/>
              </div>
            </div>
          </div>

          {/* Rooms */}
          <div className="sc-card sc-card--full">
            <h2>{t('scheduleConfig.venuesCard')}</h2>
            <p className="sc-card-hint">{t('scheduleConfig.venuesHint')}</p>
            <div className="sc-add-room">
              <input placeholder={t('scheduleConfig.venueNamePlaceholder')} value={newRoom.name}
                onChange={e=>setNewRoom(p=>({...p,name:e.target.value}))} onKeyDown={e=>e.key==='Enter'&&addRoom()}/>
              <select value={newRoom.type} onChange={e=>setNewRoom(p=>({...p,type:e.target.value}))}>
                {ROOM_TYPES.map(rt=><option key={rt} value={rt}>{rt === 'amphitheatre' ? t('scheduleConfig.roomTypeAmphitheatre') : rt === 'lab' ? t('scheduleConfig.roomTypeLab') : t('scheduleConfig.roomTypeRoom')}</option>)}
              </select>
              <input type="number" placeholder={t('scheduleConfig.capacityPlaceholder')} min="1" max="2000" value={newRoom.capacity}
                onChange={e=>setNewRoom(p=>({...p,capacity:Number(e.target.value)}))} style={{width:90}}/>
              <button className="sc-btn sc-btn--primary" onClick={addRoom}>{t('scheduleConfig.addVenue')}</button>
            </div>
            {(config.rooms||[]).length===0 ? (
              <div className="sc-rooms-empty">{t('scheduleConfig.defaultVenuesNote')}</div>
            ) : (
              <div className="sc-rooms-list">
                <div className="sc-rooms-thead"><span>{t('common.name')}</span><span>{t('assignments.type')}</span><span>{t('scheduleConfig.capacityPlaceholder')}</span><span/></div>
                {config.rooms.map((r,i)=>(
                  <div key={i} className="sc-rooms-row">
                    <input value={r.name} onChange={e=>updateRoom(i,'name',e.target.value)}/>
                    <select value={r.type} onChange={e=>updateRoom(i,'type',e.target.value)}>
                      {ROOM_TYPES.map(rt=><option key={rt} value={rt}>{rt === 'amphitheatre' ? t('scheduleConfig.roomTypeAmphitheatre') : rt === 'lab' ? t('scheduleConfig.roomTypeLab') : t('scheduleConfig.roomTypeRoom')}</option>)}
                    </select>
                    <input type="number" value={r.capacity} min="1" onChange={e=>updateRoom(i,'capacity',e.target.value)}/>
                    <button className="sc-btn-del" onClick={()=>removeRoom(i)}></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ── Course Staff Assignment Tab ── */
        <div className="sc-staff-tab">
          <p className="sc-card-hint" style={{marginBottom:12}}>
            {t('scheduleConfig.staffTabHint')}
          </p>

          {/* Staff-tab filter bar */}
          <div className="sc-staff-filter-bar">
            <span className="sc-gen-filter-label">{t('scheduleConfig.showCoursesFor')}</span>
            <select
              value={filterYear}
              onChange={e => setFilterYear(e.target.value)}
              className="sc-gen-select"
            >
              <option value="">{t('scheduleConfig.allYears')}</option>
              <option value="1">{t('common.yearN', { n: 1 })}</option>
              <option value="2">{t('common.yearN', { n: 2 })}</option>
              <option value="3">{t('common.yearN', { n: 3 })}</option>
              <option value="4">{t('common.yearN', { n: 4 })}</option>
            </select>
            <select
              value={filterSemester}
              onChange={e => setFilterSemester(e.target.value)}
              className="sc-gen-select"
            >
              <option value="">{t('scheduleConfig.allSemesters')}</option>
              <option value="Fall">{t('common.fall')}</option>
              <option value="Spring">{t('common.spring')}</option>
              <option value="Summer">{t('common.summer')}</option>
            </select>
            <span className="sc-staff-count">
              {t('scheduleConfig.coursesCountLabel', { count: courses.filter(c => (!filterYear || String(c.year) === String(filterYear)) && (!filterSemester || c.semester === filterSemester)).length })}
            </span>
          </div>

          {courses.length === 0 ? (
            <div className="sc-rooms-empty">{t('courses.noCoursesFound')}</div>
          ) : courses
              .filter(c =>
                (!filterYear     || String(c.year)    === String(filterYear)) &&
                (!filterSemester || c.semester === filterSemester)
              )
              .map(course => (
            <div key={course._id} className="sc-course-card">
              <div className="sc-course-header">
                <span className="sc-course-code">{course.courseCode}</span>
                <span className="sc-course-name">{course.courseName}</span>
                <span className="sc-course-meta">
                  <span className="sc-badge sc-badge--info">Y{course.year} · {course.semester}</span>
                  {course.status === 'completed' && <span className="sc-badge sc-badge--gray">{t('courses.completed')}</span>}
                  {course.status !== 'completed' && <span className="sc-badge sc-badge--green">{t('common.active')}</span>}
                </span>
                <span className="sc-course-badges">
                  <span className={`sc-badge ${course.scheduleDoctors?.length?'sc-badge--ok':'sc-badge--warn'}`}>
 {course.scheduleDoctors?.length||0} {t('common.doctor')}
                  </span>
                  <span className={`sc-badge ${course.scheduleAssistants?.length?'sc-badge--ok':'sc-badge--warn'}`}>
 {course.scheduleAssistants?.length||0} {t('common.assistant')}
                  </span>
                </span>
              </div>
              <div className="sc-course-body">
                <div className="sc-staff-col">
                  <p className="sc-staff-col-label">{t('scheduleConfig.doctorsMax2')}</p>
                  <div className="sc-staff-pills">
                    {allDoctors.map(d => {
                      const active = (course.scheduleDoctors||[]).some(s=>(s._id||s)===d._id||(s._id||s)===d._id?.toString()||(s._id||s).toString()===d._id?.toString());
                      const atMax  = (course.scheduleDoctors||[]).length >= 2 && !active;
                      return (
                        <button key={d._id}
                          className={`sc-pill ${active?'sc-pill--active':''} ${atMax?'sc-pill--disabled':''}`}
                          onClick={()=>!atMax&&toggleCourseStaff(course._id, d._id, 'doctor', course.scheduleDoctors||[])}
                          disabled={atMax}>
                          {d.firstName} {d.lastName}
                        </button>
                      );
                    })}
                    {allDoctors.length===0&&<span className="sc-empty-pill">{t('scheduleConfig.noDoctors')}</span>}
                  </div>
                </div>
                <div className="sc-staff-col">
                  <p className="sc-staff-col-label">{t('scheduleConfig.assistantsMin1')}</p>
                  <div className="sc-staff-pills">
                    {allAssts.map(a => {
                      const active = (course.scheduleAssistants||[]).some(s=>(s._id||s).toString()===a._id?.toString());
                      return (
                        <button key={a._id}
                          className={`sc-pill ${active?'sc-pill--active':''}`}
                          onClick={()=>toggleCourseStaff(course._id, a._id, 'assistant', course.scheduleAssistants||[])}
                        >
                          {a.firstName} {a.lastName}
                        </button>
                      );
                    })}
                    {allAssts.length===0&&<span className="sc-empty-pill">{t('scheduleConfig.noAssistants')}</span>}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {config.version && (
        <p className="sc-version">Config v{config.version} · {config.updatedAt ? new Date(config.updatedAt).toLocaleString() : ''}</p>
      )}
    </div>
  );
};

export default ScheduleConfig;

