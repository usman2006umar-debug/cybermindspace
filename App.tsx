import { useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { ArticleReader } from './components/ArticleReader';
import { AppView, Navbar } from './components/Navbar';
import { PublicWebsite } from './components/PublicWebsite';
import { DEFAULT_SITE_STATE } from './data/defaultSiteData';
import { useSeoHead } from './hooks/useSeoHead';
import { SiteState } from './types/cms';

const STORAGE_KEY = 'aegisgrid_cms_state_v3';
const PROGRESS_KEY = 'aegisgrid_lesson_progress_v1';

function loadInitialState(): SiteState {
  if (typeof window === 'undefined') return DEFAULT_SITE_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SITE_STATE;
    const parsed = JSON.parse(raw) as SiteState;
    if (parsed?.settings && Array.isArray(parsed?.articles) && parsed.articles.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_SITE_STATE;
}

function loadCompletedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [siteState, setSiteState] = useState<SiteState>(loadInitialState);
  const [completedIds, setCompletedIds] = useState<string[]>(loadCompletedIds);
  const [activeView, setActiveView] = useState<AppView>('public');
  const [activeArticleSlug, setActiveArticleSlug] = useState<string>('');
  const [adminTargetId, setAdminTargetId] = useState<string>('homepage');

  const activeArticle =
    activeView === 'article'
      ? siteState.articles.find((a) => a.slug === activeArticleSlug) ?? null
      : null;

  useSeoHead(siteState.settings, activeArticle);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(siteState));
    } catch {
      // Ignore storage quota errors
    }

    fetch('/api/site-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        robotsTxtContent: siteState.settings.robotsTxtContent,
        sitemapXmlContent: siteState.settings.sitemapXmlContent,
      }),
    }).catch(() => {
      // Non-blocking sync
    });
  }, [siteState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(completedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedIds]);

  const handleToggleComplete = (articleId: string) => {
    setCompletedIds((prev) =>
      prev.includes(articleId) ? prev.filter((id) => id !== articleId) : [...prev, articleId]
    );
  };

  const handleNavigateHome = (sectionId?: string) => {
    setActiveView('public');
    setActiveArticleSlug('');
    if (sectionId) {
      window.requestAnimationFrame(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectArticle = (slug: string) => {
    setActiveArticleSlug(slug);
    setActiveView('article');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdmin = (targetId = 'homepage') => {
    setAdminTargetId(targetId);
    setActiveView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetDefaults = () => {
    setSiteState(DEFAULT_SITE_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#090E1A] text-slate-100">
      <Navbar
        brandName={siteState.settings.brandName}
        activeView={activeView}
        onNavigateHome={handleNavigateHome}
        onOpenAdmin={() => handleOpenAdmin('homepage')}
      />

      {activeView === 'public' && (
        <PublicWebsite
          settings={siteState.settings}
          articles={siteState.articles}
          faqs={siteState.faqs}
          completedIds={completedIds}
          onToggleComplete={handleToggleComplete}
          onSelectArticle={handleSelectArticle}
          onOpenAdmin={() => handleOpenAdmin('homepage')}
        />
      )}

      {activeView === 'article' && activeArticle && (
        <ArticleReader
          article={activeArticle}
          allArticles={siteState.articles}
          isCompleted={completedIds.includes(activeArticle.id)}
          onToggleComplete={handleToggleComplete}
          onBack={() => handleNavigateHome('lessons')}
          onSelectArticle={handleSelectArticle}
          onEditInAdmin={(articleId) => handleOpenAdmin(articleId)}
        />
      )}

      {activeView === 'admin' && (
        <AdminPanel
          siteState={siteState}
          initialTargetId={adminTargetId}
          onUpdateState={setSiteState}
          onResetDefaults={handleResetDefaults}
          onViewPublicHome={() => handleNavigateHome()}
          onViewArticle={handleSelectArticle}
        />
      )}
    </div>
  );
}
