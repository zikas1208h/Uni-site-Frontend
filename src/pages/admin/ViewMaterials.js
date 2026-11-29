import React, { useState, useEffect, useCallback } from 'react';
import { ChevronUp, ChevronDown, Trash2 } from 'lucide-react';
import { materialAPI, courseAPI, downloadFile, pageCache } from '../../services/api';
import { useAuth, isAnyAdmin } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useFeedback } from '../../context/FeedbackContext';
import Icon from '../../components/Icon';
import './ViewMaterials.css';

const TYPE_ICONS   = { Lecture: 'courses', Section: 'assignments', Video: 'lab', Extra: 'materials', lecture: 'courses', assignment: 'assignments', reading: 'courses', video: 'lab', other: 'materials' };
const TYPE_COLORS  = { Lecture:'#667eea', Section:'#f6ad55', Video:'#fc8181', Extra:'#68d391', lecture:'#667eea', assignment:'#f6ad55', reading:'#68d391', video:'#fc8181', other:'#a0aec0' };
const DISPLAY_TYPES = ['Lecture','Section','Video','Extra'];

const normalizeType = (type) => {
  if (!type) return 'Other';
  const map = { lecture:'Lecture', section:'Section', video:'Video', extra:'Extra', assignment:'Section', reading:'Lecture', other:'Extra' };
  return map[type.toLowerCase()] || type;
};

const MATERIALS_PAGE_LIMIT = 24;

const ViewMaterials = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast, confirm } = useFeedback();
  const isAdmin = isAnyAdmin(user);

  const [materials, setMaterials]           = useState([]);
  const [courses, setCourses]               = useState([]);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState('');
  const [filter, setFilter]                 = useState({ course: '', type: '', search: '' });
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage]                     = useState(1);
  const [total, setTotal]                   = useState(0);
  const [totalPages, setTotalPages]         = useState(1);
  const [expandedCourses, setExpandedCourses] = useState({});

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(filter.search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(id);
  }, [filter.search]);

  // ── fetchData defined FIRST before any useEffect that references it ──────
  const fetchData = useCallback(async () => {
    setError('');
    try {
      if (isAdmin) {
        const [materialsRes, coursesData] = await Promise.all([
          materialAPI.getAllMaterials({
            paginated: '1',
            page,
            limit: MATERIALS_PAGE_LIMIT,
            ...(filter.course ? { courseId: filter.course } : {}),
            ...(filter.type ? { type: filter.type } : {}),
            ...(debouncedSearch ? { q: debouncedSearch } : {}),
          }),
          new Promise((resolve, reject) => {
            pageCache(
              `vm:courses:${user?._id}`,
              async () => (await courseAPI.getAllCourses()).data || [],
              (d) => resolve(Array.isArray(d) ? d : [])
            ).catch(reject);
          }),
        ]);
        const payload = materialsRes.data || {};
        const mats = Array.isArray(payload.items) ? payload.items : (Array.isArray(payload) ? payload : []);
        setMaterials(mats);
        setCourses(coursesData);
        setTotal(payload.total ?? mats.length);
        setTotalPages(payload.totalPages ?? 1);
        const expanded = {};
        mats.forEach(m => { if (m.course?._id) expanded[m.course._id] = true; });
        setExpandedCourses(expanded);
        setLoading(false);
        return;
      }

      await pageCache(`viewmaterials:${user?._id}:student`, async () => {
        const [materialsRes, coursesRes] = await Promise.all([
          materialAPI.getMyMaterials(),
          courseAPI.getEnrolledCourses(),
        ]);
        return {
          mats: Array.isArray(materialsRes.data) ? materialsRes.data : [],
          courses: Array.isArray(coursesRes.data) ? coursesRes.data : [],
        };
      }, (data) => {
        setMaterials(data.mats);
        setCourses(data.courses);
        setTotal(data.mats.length);
        setTotalPages(1);
        const expanded = {};
        data.mats.forEach(m => { if (m.course?._id) expanded[m.course._id] = true; });
        setExpandedCourses(expanded);
        setLoading(false);
      });
    } catch (err) {
      console.error('Error fetching data:', err);
      setError(`Failed to load materials: ${err.response?.data?.message || err.message}`);
      setLoading(false);
    }
  }, [isAdmin, user?._id, page, filter.course, filter.type, debouncedSearch]);

  useEffect(() => { fetchData(); }, [fetchData]);


  const handleDelete = async (id) => {
    if (!(await confirm(t('viewMaterials.deleteConfirm'), { danger: true }))) return;
    try {
      await materialAPI.deleteMaterial(id);
      setMaterials(prev => prev.filter(m => m._id !== id));
    } catch { toast(t('common.error'), 'error'); }
  };

  const toggleCourse = (courseId) =>
    setExpandedCourses(prev => ({ ...prev, [courseId]: !prev[courseId] }));

  const filteredMaterials = isAdmin
    ? materials
    : materials.filter(m => {
        const matchesCourse = !filter.course || m.course?._id === filter.course;
        const matchesType   = !filter.type   || normalizeType(m.type) === filter.type;
        const matchesSearch = !filter.search ||
          m.title?.toLowerCase().includes(filter.search.toLowerCase()) ||
          m.course?.courseName?.toLowerCase().includes(filter.search.toLowerCase());
        return matchesCourse && matchesType && matchesSearch;
      });

  const groupedMaterials = filteredMaterials.reduce((acc, m) => {
    const key = m.course?._id || 'uncategorized';
    if (!acc[key]) acc[key] = { course: m.course, materials: [] };
    acc[key].materials.push(m);
    return acc;
  }, {});

  if (loading) return (
    <div className="vm-loading"><div className="vm-spinner"></div><p>{t('common.loading')}</p></div>
  );

  const TYPE_LABEL_KEYS = { Lecture: 'viewMaterials.typeLecture', Section: 'viewMaterials.typeSection', Video: 'viewMaterials.typeVideo', Extra: 'viewMaterials.typeExtra' };

  return (
    <div className="view-materials">
      <div className="vm-header">
        <div>
          <h1><Icon name="materials" size={22} /> {t('viewMaterials.title')}</h1>
          <p>{isAdmin ? t('viewMaterials.adminSub') : t('viewMaterials.studentSub')}</p>
        </div>
        <div className="vm-header-stats">
          <div className="vm-stat"><span>{isAdmin ? total : materials.length}</span><small>{t('viewMaterials.totalFiles')}</small></div>
          <div className="vm-stat"><span>{Object.keys(groupedMaterials).length}</span><small>{t('common.courses')}</small></div>
        </div>
      </div>

      {error && (
        <div className="vm-error"><Icon name="error" size={16} /> {error}
          <button onClick={fetchData} className="vm-retry-btn">{t('gradeStats.retry')}</button>
        </div>
      )}

      <div className="vm-filters">
        <input type="text" placeholder={t('viewMaterials.searchPlaceholder')}
          value={filter.search} onChange={e => setFilter(f => ({ ...f, search: e.target.value }))} className="vm-search" />
        <select value={filter.course} onChange={e => { setPage(1); setFilter(f => ({ ...f, course: e.target.value })); }}>
          <option value="">{t('viewMaterials.allCourses')}</option>
          {courses.map(course => (
            <option key={course._id} value={course._id}>{course.courseCode} - {course.courseName}</option>
          ))}
        </select>
        <select value={filter.type} onChange={e => { setPage(1); setFilter(f => ({ ...f, type: e.target.value })); }}>
          <option value="">{t('viewMaterials.allTypes')}</option>
          <option value="Lecture">{t('viewMaterials.typeLecture')}</option>
          <option value="Section">{t('viewMaterials.typeSection')}</option>
          <option value="Video">{t('viewMaterials.typeVideo')}</option>
          <option value="Extra">{t('viewMaterials.typeExtra')}</option>
        </select>
        {(filter.course || filter.type || filter.search) && (
          <button className="vm-clear-btn" onClick={() => { setPage(1); setDebouncedSearch(''); setFilter({ course:'', type:'', search:'' }); }}>{t('viewMaterials.clear')}</button>
        )}
      </div>

      {Object.keys(groupedMaterials).length === 0 ? (
        <div className="vm-empty">
          <div className="vm-empty-icon"><Icon name="materials" size={32} /></div>
          <h3>{t('viewMaterials.noMaterials')}</h3>
        </div>
      ) : (
        <div className="vm-groups">
          {Object.values(groupedMaterials).map(({ course: grpCourse, materials: courseMaterials }) => (
            <div key={grpCourse?._id || 'uncategorized'} className="vm-course-group">
              <div className="vm-course-header" onClick={() => toggleCourse(grpCourse?._id || 'uncategorized')}>
                <div className="vm-course-title">
                  <span className="vm-course-code">{grpCourse?.courseCode || 'N/A'}</span>
                  <span className="vm-course-name">{grpCourse?.courseName || t('viewMaterials.uncategorized')}</span>
                </div>
                <div className="vm-course-meta">
                  <span className="vm-count-badge">{t('viewMaterials.fileCount', { count: courseMaterials.length })}</span>
                  <span className="vm-chevron">{expandedCourses[grpCourse?._id || 'uncategorized'] ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}</span>
                </div>
              </div>
              {expandedCourses[grpCourse?._id || 'uncategorized'] && (
                <div className="vm-materials-list">
                  {DISPLAY_TYPES.map(dtype => {
                    const typeItems = courseMaterials.filter(m => normalizeType(m.type) === dtype);
                    if (typeItems.length === 0) return null;
                    return (
                      <div key={dtype} className="vm-type-group">
                        <div className="vm-type-label" style={{ color: TYPE_COLORS[dtype] }}>
                          <Icon name={TYPE_ICONS[dtype] || 'materials'} size={15} /> {t(TYPE_LABEL_KEYS[dtype] || dtype)}
                          <span className="vm-type-count">({typeItems.length})</span>
                        </div>
                        {typeItems.map(material => (
                          <div key={material._id} className="vm-material-card">
                            <div className="vm-material-icon" style={{ background: TYPE_COLORS[normalizeType(material.type)] + '20', color: TYPE_COLORS[normalizeType(material.type)] }}>
                              <Icon name={TYPE_ICONS[normalizeType(material.type)] || 'pdf'} size={18} />
                            </div>
                            <div className="vm-material-info">
                              <div className="vm-material-title">{material.title}</div>
                              {material.description && <div className="vm-material-desc">{material.description}</div>}
                              <div className="vm-material-meta">
                                <span>{material.fileSize ? `${(material.fileSize/(1024*1024)).toFixed(2)} MB` : 'N/A'}</span>
                                <span>·</span>
                                <span>{new Date(material.createdAt).toLocaleDateString()}</span>
                                {material.uploadedBy && (
                                  <><span>·</span>
                                  <span>{t('viewMaterials.uploadedBy')} {typeof material.uploadedBy === 'object' ? `${material.uploadedBy?.firstName||''} ${material.uploadedBy?.lastName||''}`.trim() : material.uploadedBy}</span></>
                                )}
                              </div>
                            </div>
                            <div className="vm-material-actions">
                                <button
                                  type="button"
                                  onClick={() => downloadFile(`/materials/download/${material._id}`, material.fileName).catch(() => toast(t('dashboard.downloadFailed'), 'error'))}
                                  className="vm-btn-download"
                                >
                                  <Icon name="download" size={14} /> {t('viewMaterials.download')}
                                </button>
                                {isAdmin && (
                                  <button onClick={() => handleDelete(material._id)} className="vm-btn-delete" aria-label={t('common.delete')}>
                                    <Trash2 size={14} aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
      )}

      {isAdmin && totalPages > 1 && (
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
    </div>
  );
};

export default ViewMaterials;

