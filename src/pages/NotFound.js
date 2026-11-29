import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth, isAnyAdmin } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Icon from '../components/Icon';
import './NotFound.css';

const NotFound = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const homePath = user
    ? (isAnyAdmin(user) ? '/admin/dashboard' : '/dashboard')
    : '/login';

  return (
    <main className="nf-page">
      <div className="nf-card">
        <span className="nf-code">404</span>
        <div className="nf-icon-wrap">
          <Icon name="warning" size={28} />
        </div>
        <h1>{t('notFound.title')}</h1>
        <p>{t('notFound.subtitle')}</p>
        <Link to={homePath} className="nf-btn">
          <Icon name="home" size={16} />
          <span>{user ? t('notFound.backHome') : t('notFound.backLogin')}</span>
        </Link>
      </div>
    </main>
  );
};

export default NotFound;
