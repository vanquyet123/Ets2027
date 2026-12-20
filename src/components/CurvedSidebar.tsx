import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiCalendar,
  FiChevronDown,
  FiChevronRight,
  FiFolder,
  FiHome,
  FiInbox,
  FiLogOut,
  FiSearch,
  FiSettings,
  FiTrendingUp,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import type { NavTab, ProjectFilter } from '../types/toeic';
import { MiraAvatar, SaturnPlanet } from './SidebarArtwork';

interface CurvedSidebarProps {
  activeTab: NavTab;
  projectFilter: ProjectFilter;
  onSelectTab: (tab: NavTab) => void;
  onSelectProjectFilter: (filter: ProjectFilter) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  inboxCount: number;
  projectCount: number;
  userDisplayName?: string | null;
  userEmail?: string | null;
  isSignedIn?: boolean;
  onSignIn?: () => void;
  onOpenReleaseNotes: () => void;
  onOpenLogout: () => void;
  isMobileDrawer?: boolean;
  onCloseMobile?: () => void;
}

const CollapseBarIcon: React.FC<{ collapsed: boolean }> = ({ collapsed }) => (
  <svg
    viewBox="0 0 18 18"
    fill="none"
    className={`h-4 w-4 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
    aria-hidden="true"
  >
    <path d="M4 3.75V14.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M13.5 9H7.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path
      d="M10.25 6L7.25 9L10.25 12"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const PROJECT_BRANCHES: { id: ProjectFilter; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'archived', label: 'Archived' },
  { id: 'terminated', label: 'Terminated' },
];

export const CurvedSidebar: React.FC<CurvedSidebarProps> = ({
  activeTab,
  projectFilter,
  onSelectTab,
  onSelectProjectFilter,
  collapsed,
  onToggleCollapse,
  searchQuery,
  onSearchChange,
  searchInputRef,
  inboxCount,
  projectCount,
  userDisplayName,
  userEmail,
  isSignedIn = false,
  onSignIn,
  onOpenReleaseNotes,
  onOpenLogout,
  isMobileDrawer = false,
  onCloseMobile,
}) => {
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const isCompact = collapsed && !isMobileDrawer;

  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    if (isMobileDrawer && onCloseMobile) onCloseMobile();
  };

  const handleProjectBranch = (filter: ProjectFilter) => {
    onSelectProjectFilter(filter);
    if (isMobileDrawer && onCloseMobile) onCloseMobile();
  };

  const handleProjectsToggle = () => {
    if (isCompact) {
      onToggleCollapse();
      setProjectsExpanded(true);
      onSelectTab('projects');
      return;
    }
    if (activeTab !== 'projects') {
      onSelectProjectFilter('all');
      setProjectsExpanded(true);
    } else {
      setProjectsExpanded((prev) => !prev);
    }
  };

  const renderActivePill = (layoutId = 'curved-active-nav') => (
    <motion.span
      layoutId={isMobileDrawer ? `${layoutId}-mobile` : layoutId}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      aria-hidden="true"
      className="curved-nav-active pointer-events-none absolute inset-0 rounded-[17px]"
    />
  );

  return (
    <motion.aside
      aria-label="Primary workspace navigation"
      initial={false}
      animate={{ width: isCompact ? 86 : isMobileDrawer ? 320 : 308 }}
      transition={{ type: 'spring', stiffness: 360, damping: 34 }}
      className={`curved-sidebar-shell relative flex flex-col overflow-hidden rounded-[34px] text-[#f5ece4] ${
        isMobileDrawer
          ? 'mx-auto max-h-[calc(100dvh-28px)] w-[320px] max-w-[calc(100vw-24px)]'
          : 'h-[calc(100vh-36px)] shrink-0'
      }`}
    >
      {/* Top specular inner glow edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#ffe4cc]/45 to-transparent"
      />

      {/* A. Top Header Bar */}
      <div
        className={`flex items-center ${
          isCompact
            ? 'flex-col gap-3 px-3 pt-5 pb-4'
            : isMobileDrawer
              ? 'justify-between px-5 pt-3.5 pb-2.5'
              : 'justify-between px-5 pt-5 pb-4'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="flex items-center gap-2.5 rounded-xl text-left focus-visible:outline-none"
          aria-label="CodeXr Overview"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#ffe8d6]/22 bg-[#ffe8d6]/[0.09] text-sm font-semibold text-[#fff7f0] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
            C
          </span>
          {!isCompact && (
            <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#faf3ec] whitespace-nowrap">
              CodeXr
            </span>
          )}
        </button>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#ffe8d6]/14 bg-[#1c120d]/55 text-[#d6c5b8] transition-colors hover:border-[#ffe8d6]/28 hover:text-white"
          >
            <FiX className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCompact ? 'Expand sidebar ([)' : 'Collapse sidebar ([)'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#ffe8d6]/14 bg-[#1c120d]/55 text-[#cbb9ac] transition-colors hover:border-[#ffe8d6]/28 hover:bg-[#2c1d16]/70 hover:text-white"
          >
            <CollapseBarIcon collapsed={isCompact} />
          </button>
        )}
      </div>

      {/* Hairline horizontal divider */}
      <div className="mx-5 h-px bg-gradient-to-r from-transparent via-[#ffe8d6]/14 to-transparent" />

      {/* B. User Profile Block */}
      <div
        className={`flex flex-col items-center ${
          isCompact ? 'px-2 pt-3 pb-2.5' : isMobileDrawer ? 'px-5 pt-2.5 pb-2' : 'px-5 pt-3.5 pb-3'
        }`}
      >
        <div className="relative">
          <MiraAvatar
            className={isCompact ? 'h-11 w-11' : isMobileDrawer ? 'h-[50px] w-[50px]' : 'h-[60px] w-[60px]'}
          />
          <span
            title="Online"
            className={`absolute right-0.5 bottom-0.5 rounded-full border-2 border-[#231712] bg-[#22c55e] ${
              isCompact ? 'h-2.5 w-2.5' : isMobileDrawer ? 'h-3 w-3' : 'h-3.5 w-3.5'
            }`}
          />
        </div>

        {!isCompact && (
          <>
            <div className={`${isMobileDrawer ? 'mt-1.5' : 'mt-2'} flex items-center gap-2 max-w-full`}>
              <span className="truncate text-[15px] font-medium tracking-[-0.01em] text-white">
                {isSignedIn ? userDisplayName || userEmail?.split('@')[0] || 'Learner' : 'Mira'}
              </span>
              <span className="shrink-0 rounded-full bg-[#e8d5c4] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#1b120d]">
                {isSignedIn ? 'SYNCED' : 'STUDIO'}
              </span>
            </div>
            {isSignedIn ? (
              <p className="mt-0.5 max-w-full truncate font-mono text-[11px] tracking-[0.01em] text-[#9c8b80]">
                {userEmail}
              </p>
            ) : (
              <div className="mt-0.5 flex items-center gap-2">
                <p className="font-mono text-[11.5px] tracking-[0.02em] text-[#9c8b80] tabular-nums">
                  ST-48213
                </p>
                {onSignIn && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="text-[11px] font-medium text-[#ffb86c] hover:text-[#ffd6ad] underline-offset-2 hover:underline"
                  >
                    Sign in
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* C. Search Input */}
      <div className={isCompact ? 'px-3 pb-2.5' : isMobileDrawer ? 'px-5 pb-2' : 'px-5 pb-3'}>
        {isCompact ? (
          <button
            type="button"
            onClick={() => {
              onToggleCollapse();
              window.setTimeout(() => searchInputRef.current?.focus(), 120);
            }}
            aria-label="Search vocabulary and questions"
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#140c09]/65 text-[#b5a397] transition-colors hover:border-[#ffe8d6]/25 hover:text-white"
          >
            <FiSearch className="h-4 w-4" />
          </button>
        ) : (
          <div className="relative flex items-center">
            <FiSearch
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#9c8b80]"
            />
            <label htmlFor={isMobileDrawer ? 'sidebar-search-mobile' : 'sidebar-search'} className="sr-only">
              Search TOEIC questions and vocabulary
            </label>
            <input
              ref={isMobileDrawer ? undefined : searchInputRef}
              id={isMobileDrawer ? 'sidebar-search-mobile' : 'sidebar-search'}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search"
              className={`${
                isMobileDrawer ? 'h-9' : 'h-10'
              } w-full rounded-xl border border-white/10 bg-[#120b08]/68 pl-9 pr-9 text-[13px] text-[#f5ece4] placeholder:text-[#9c8b80] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)] transition-colors focus:border-[#ffb86c]/45 focus:bg-[#160d09]/85 focus:outline-none`}
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 flex h-5 w-5 items-center justify-center rounded-md text-[#b5a397] hover:bg-white/10 hover:text-white"
              >
                <FiX className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 flex h-5 min-w-[20px] items-center justify-center rounded-md border border-white/12 bg-white/[0.06] px-1 font-mono text-[10px] text-[#a9988c]"
              >
                /
              </kbd>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Navigation + Promo Area */}
      <div className="thin-scroll flex-1 overflow-y-auto overflow-x-hidden px-3.5 pb-2">
        <nav aria-label="Workspace sections" className="space-y-0.5">
          {/* 1. Overview */}
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            aria-current={activeTab === 'overview' && !searchQuery ? 'page' : undefined}
            title={isCompact ? 'Overview' : undefined}
            className={`group relative flex w-full items-center rounded-[17px] transition-colors duration-150 ${
              isCompact ? 'justify-center px-0 py-2' : isMobileDrawer ? 'gap-3 px-3 py-1.5' : 'gap-3 px-3 py-2'
            } ${
              activeTab === 'overview' && !searchQuery
                ? 'text-[#fff8f2]'
                : 'text-[#d2c1b4] hover:bg-[#ffe8d6]/[0.05] hover:text-white'
            }`}
          >
            {activeTab === 'overview' && !searchQuery && renderActivePill()}
            <span
              className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border transition-colors ${
                activeTab === 'overview' && !searchQuery
                  ? 'border-[#ffe4cc]/30 bg-[#ffe4cc]/[0.16] text-[#fff6ee] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                  : 'border-transparent bg-transparent text-[#bdaaa0] group-hover:text-[#f5ece4]'
              }`}
            >
              <FiHome className="h-[15px] w-[15px]" />
            </span>
            {!isCompact && (
              <span className="relative z-10 flex-1 text-left text-[13.5px] font-medium whitespace-nowrap">
                Overview
              </span>
            )}
          </button>

          {/* 2. Projects (expandable tree) */}
          <div>
            <button
              type="button"
              onClick={handleProjectsToggle}
              aria-expanded={isCompact ? undefined : projectsExpanded}
              aria-current={activeTab === 'projects' && !searchQuery ? 'page' : undefined}
              title={isCompact ? `Projects (${projectCount})` : undefined}
              className={`group relative flex w-full items-center rounded-[17px] transition-colors duration-150 ${
                isCompact ? 'justify-center px-0 py-2' : isMobileDrawer ? 'gap-3 px-3 py-1.5' : 'gap-3 px-3 py-2'
              } ${
                activeTab === 'projects' && !searchQuery
                  ? 'text-[#fff8f2]'
                  : 'text-[#d2c1b4] hover:bg-[#ffe8d6]/[0.05] hover:text-white'
              }`}
            >
              {activeTab === 'projects' && !searchQuery && renderActivePill()}
              <span
                className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border transition-colors ${
                  activeTab === 'projects' && !searchQuery
                    ? 'border-[#ffe4cc]/30 bg-[#ffe4cc]/[0.16] text-[#fff6ee]'
                    : 'border-transparent text-[#bdaaa0] group-hover:text-[#f5ece4]'
                }`}
              >
                <FiFolder className="h-[15px] w-[15px]" />
              </span>
              {!isCompact && (
                <>
                  <span className="relative z-10 flex-1 text-left text-[13.5px] font-medium whitespace-nowrap">
                    Projects
                  </span>
                  <span className="relative z-10 mr-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-[#ffe8d6]/16 bg-[#ffe8d6]/[0.1] px-1.5 font-mono text-[10.5px] text-[#e8d5c4] tabular-nums">
                    {projectCount}
                  </span>
                  <FiChevronDown
                    className={`relative z-10 h-3.5 w-3.5 text-[#a9988c] transition-transform duration-200 ${
                      projectsExpanded ? 'rotate-0' : '-rotate-90'
                    }`}
                  />
                </>
              )}
            </button>

            <AnimatePresence initial={false}>
              {!isCompact && projectsExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div
                    className={`relative ml-[25px] ${
                      isMobileDrawer ? 'mt-0.5 mb-1' : 'mt-1 mb-1.5'
                    } space-y-0.5 border-l border-[#ffe8d6]/16 pl-4`}
                  >
                    {PROJECT_BRANCHES.map((branch) => {
                      const isBranchSelected =
                        (activeTab === 'projects' && projectFilter === branch.id) ||
                        (branch.id === 'active' && activeTab !== 'projects');
                      const isExactCurrent =
                        activeTab === 'projects' && projectFilter === branch.id && !searchQuery;
                      return (
                        <button
                          key={branch.id}
                          type="button"
                          onClick={() => handleProjectBranch(branch.id)}
                          className={`group relative flex w-full items-center rounded-xl px-2.5 py-1 text-left text-[12.5px] transition-colors ${
                            isExactCurrent
                              ? 'bg-[#ffe8d6]/[0.08] font-medium text-[#fff4ea]'
                              : isBranchSelected
                                ? 'text-[#f2e2d4] hover:bg-[#ffe8d6]/[0.05]'
                                : 'text-[#a8968a] hover:bg-[#ffe8d6]/[0.04] hover:text-[#efe2d7]'
                          }`}
                        >
                          {/* Connector node dot */}
                          <span
                            aria-hidden="true"
                            className={`absolute -left-[20px] top-1/2 h-[7px] w-[7px] -translate-y-1/2 rounded-full border transition-colors ${
                              isExactCurrent
                                ? 'border-[#ffd6ad] bg-[#ff9b52] shadow-[0_0_8px_rgba(255,155,82,0.75)]'
                                : branch.id === 'active'
                                  ? 'border-[#ffb86c]/70 bg-[#ffb86c]/80'
                                  : 'border-[#ffe8d6]/26 bg-[#241812] group-hover:border-[#ffe8d6]/55'
                            }`}
                          />
                          <span className="whitespace-nowrap">{branch.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 3. Inbox */}
          <button
            type="button"
            onClick={() => handleNavClick('inbox')}
            aria-current={activeTab === 'inbox' && !searchQuery ? 'page' : undefined}
            title={isCompact ? `Inbox (${inboxCount})` : undefined}
            className={`group relative flex w-full items-center rounded-[17px] transition-colors duration-150 ${
              isCompact ? 'justify-center px-0 py-2' : isMobileDrawer ? 'gap-3 px-3 py-1.5' : 'gap-3 px-3 py-2'
            } ${
              activeTab === 'inbox' && !searchQuery
                ? 'text-[#fff8f2]'
                : 'text-[#d2c1b4] hover:bg-[#ffe8d6]/[0.05] hover:text-white'
            }`}
          >
            {activeTab === 'inbox' && !searchQuery && renderActivePill()}
            <span
              className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border transition-colors ${
                activeTab === 'inbox' && !searchQuery
                  ? 'border-[#ffe4cc]/30 bg-[#ffe4cc]/[0.16] text-[#fff6ee]'
                  : 'border-transparent text-[#bdaaa0] group-hover:text-[#f5ece4]'
              }`}
            >
              <FiInbox className="h-[15px] w-[15px]" />
            </span>
            {!isCompact ? (
              <>
                <span className="relative z-10 flex-1 text-left text-[13.5px] font-medium whitespace-nowrap">
                  Inbox
                </span>
                <span
                  data-testid="sidebar-inbox-count"
                  className="relative z-10 flex h-5 min-w-[22px] items-center justify-center rounded-full border border-[#ffe4cc]/24 bg-[#e8d5c4]/[0.18] px-1.5 font-mono text-[10.5px] font-medium text-[#fff4ea] tabular-nums"
                >
                  {inboxCount}
                </span>
              </>
            ) : (
              inboxCount > 0 && (
                <span
                  data-testid="sidebar-inbox-count-compact"
                  className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[#ff9b52]"
                  aria-label={`${inboxCount} items in inbox`}
                />
              )
            )}
          </button>

          {/* 4. Clients, 5. Schedule, 6. Reports */}
          {(
            [
              { id: 'clients', label: 'Clients', Icon: FiUsers },
              { id: 'schedule', label: 'Schedule', Icon: FiCalendar },
              { id: 'reports', label: 'Reports', Icon: FiTrendingUp },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive = activeTab === id && !searchQuery;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                aria-current={isActive ? 'page' : undefined}
                title={isCompact ? label : undefined}
                className={`group relative flex w-full items-center rounded-[17px] transition-colors duration-150 ${
                  isCompact ? 'justify-center px-0 py-2' : isMobileDrawer ? 'gap-3 px-3 py-1.5' : 'gap-3 px-3 py-2'
                } ${
                  isActive
                    ? 'text-[#fff8f2]'
                    : 'text-[#d2c1b4] hover:bg-[#ffe8d6]/[0.05] hover:text-white'
                }`}
              >
                {isActive && renderActivePill()}
                <span
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border transition-colors ${
                    isActive
                      ? 'border-[#ffe4cc]/30 bg-[#ffe4cc]/[0.16] text-[#fff6ee]'
                      : 'border-transparent text-[#bdaaa0] group-hover:text-[#f5ece4]'
                  }`}
                >
                  <Icon className="h-[15px] w-[15px]" />
                </span>
                {!isCompact && (
                  <>
                    <span className="relative z-10 flex-1 text-left text-[13.5px] font-medium whitespace-nowrap">
                      {label}
                    </span>
                    <FiChevronRight className="relative z-10 h-3.5 w-3.5 text-[#9c8b80] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#e8d5c4]" />
                  </>
                )}
              </button>
            );
          })}
        </nav>

        {/* E. Promo / Release Notes Glass Card */}
        {!isCompact && (
          <div className={`${isMobileDrawer ? 'mt-2' : 'mt-3'} px-1`}>
            <button
              type="button"
              onClick={onOpenReleaseNotes}
              aria-label="What's new in 3.0 release notes, 19 November 2026"
              className={`promo-glass-card group relative block w-full overflow-hidden rounded-2xl px-4 ${
                isMobileDrawer ? 'py-2.5' : 'py-3'
              } text-left transition-all duration-200 hover:border-[#ffd7b0]/28`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="relative z-10 min-w-0">
                  <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#a9988c]">
                    WHAT&apos;S NEW
                  </p>
                  <p
                    className={`mt-0.5 font-serif ${
                      isMobileDrawer ? 'text-[30px]' : 'text-[34px]'
                    } font-medium italic leading-[0.95] tracking-[-0.02em] text-[#faf1e8]`}
                  >
                    3.0
                  </p>
                  <p className={`${isMobileDrawer ? 'mt-1' : 'mt-1.5'} text-[11.5px] text-[#cbb9ac]`}>
                    Release notes
                  </p>
                  <p className="mt-0.5 font-mono text-[9px] tracking-[0.08em] text-[#968478] tabular-nums">
                    19 NOV 2026
                  </p>
                </div>

                <div className="relative -mr-2 -mt-1 shrink-0 transition-transform duration-300 group-hover:scale-[1.04]">
                  <SaturnPlanet className={isMobileDrawer ? 'h-[66px] w-[74px]' : 'h-[78px] w-[86px]'} />
                </div>
              </div>

              <div className={`${isMobileDrawer ? 'mt-0.5' : 'mt-1'} flex items-center justify-end`}>
                <span className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#e8d5c4] transition-colors group-hover:text-[#ffb86c]">
                  READ MORE <FiChevronRight className="h-3 w-3" />
                </span>
              </div>
            </button>
          </div>
        )}
      </div>

      {/* F. Footer Nav */}
      <div className="mx-5 h-px bg-gradient-to-r from-transparent via-[#ffe8d6]/12 to-transparent" />
      <div className={`space-y-0.5 ${isMobileDrawer ? 'py-2' : 'py-2.5'} ${isCompact ? 'px-3' : 'px-3.5'}`}>
        <button
          type="button"
          onClick={() => handleNavClick('settings')}
          aria-current={activeTab === 'settings' && !searchQuery ? 'page' : undefined}
          title={isCompact ? 'Settings' : undefined}
          className={`group relative flex w-full items-center rounded-2xl transition-colors ${
            isCompact ? 'justify-center px-0 py-1.5' : 'gap-3 px-3 py-1.5'
          } ${
            activeTab === 'settings' && !searchQuery
              ? 'bg-[#ffe8d6]/[0.09] text-white'
              : 'text-[#cbb9ac] hover:bg-[#ffe8d6]/[0.05] hover:text-white'
          }`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center text-[#b5a397] group-hover:text-[#f5ece4]">
            <FiSettings className="h-[15px] w-[15px]" />
          </span>
          {!isCompact && (
            <>
              <span className="flex-1 text-left text-[13px] font-medium">Settings</span>
              <FiChevronRight className="h-3.5 w-3.5 text-[#9c8b80] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#e8d5c4]" />
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenLogout}
          title={isCompact ? 'Log out' : undefined}
          className={`group flex w-full items-center rounded-2xl text-[#cbb9ac] transition-colors hover:bg-[#ffe8d6]/[0.05] hover:text-white ${
            isCompact ? 'justify-center px-0 py-1.5' : 'gap-3 px-3 py-1.5'
          }`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center text-[#b5a397] group-hover:text-[#f5ece4]">
            <FiLogOut className="h-[15px] w-[15px]" />
          </span>
          {!isCompact && (
            <span className="flex-1 text-left text-[13px] font-medium">
              {isSignedIn ? 'Log out' : 'Lock / Sign in'}
            </span>
          )}
        </button>
      </div>
    </motion.aside>
  );
};
