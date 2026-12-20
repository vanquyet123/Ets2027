import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FiLock, FiLogIn, FiX } from 'react-icons/fi';
import { KEYBOARD_SHORTCUTS, RELEASE_NOTES_3_0 } from '../data/dataset';
import { MiraAvatar, SaturnPlanet } from './SidebarArtwork';

interface ReleaseNotesModalProps {
  open: boolean;
  onClose: () => void;
}

export const ReleaseNotesModal: React.FC<ReleaseNotesModalProps> = ({ open, onClose }) => (
  <AnimatePresence>
    {open && (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="release-notes-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-[#070403]/80"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="curved-sidebar-shell relative z-10 w-full max-w-xl overflow-hidden rounded-[28px] p-6 sm:p-7"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#a9988c]">
                  WHAT&apos;S NEW · {RELEASE_NOTES_3_0.date}
                </p>
                <h2
                  id="release-notes-title"
                  className="mt-1 font-serif text-[36px] font-medium italic leading-none text-[#faf2ea]"
                >
                  Release {RELEASE_NOTES_3_0.version}
                </h2>
              </div>
              <SaturnPlanet className="hidden h-16 w-20 sm:block" />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close release notes"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#ffe8d6]/16 bg-[#170f0b]/70 text-[#cbb9ac] hover:border-[#ffe8d6]/30 hover:text-white"
            >
              <FiX className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-4 text-[13.5px] leading-relaxed text-[#d6c6b9]">
            {RELEASE_NOTES_3_0.summary}
          </p>

          <ul className="mt-4 space-y-2 border-t border-[#ffe8d6]/10 pt-4 text-[13px] leading-relaxed text-[#ebe0d6]">
            {RELEASE_NOTES_3_0.highlights.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#ffb86c]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-5 border-t border-[#ffe8d6]/10 pt-4">
            <h3 className="text-[12px] font-semibold text-[#c7b4a6]">Keyboard shortcuts</h3>
            <div className="mt-2.5 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[12px] sm:grid-cols-2">
              {KEYBOARD_SHORTCUTS.map((sc) => (
                <div key={sc.keys} className="flex items-center justify-between gap-2 py-0.5">
                  <span className="text-[#b5a397]">{sc.action}</span>
                  <kbd className="rounded border border-[#ffe8d6]/16 bg-[#120b08] px-1.5 py-0.5 font-mono text-[10.5px] text-[#f5ece4]">
                    {sc.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#ffb86c]/45 bg-[#ff8a3d]/20 px-4 py-2 text-[12.5px] font-medium text-[#fff4ea] hover:bg-[#ff8a3d]/30"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

interface LogoutModalProps {
  open: boolean;
  isSignedIn: boolean;
  accountLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const LogoutModal: React.FC<LogoutModalProps> = ({
  open,
  isSignedIn,
  accountLabel,
  onCancel,
  onConfirm,
}) => (
  <AnimatePresence>
    {open && (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
          className="absolute inset-0 bg-[#070403]/80"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="curved-sidebar-shell relative z-10 w-full max-w-sm rounded-[26px] p-6"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ffe8d6]/16 bg-[#170f0b]/75 text-[#ffb86c]">
              <FiLock className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 id="logout-title" className="text-[16px] font-semibold text-[#faf3ec]">
                {isSignedIn ? 'Đăng xuất khỏi tài khoản?' : 'Khóa không gian học tập?'}
              </h2>
              <p className="truncate font-mono text-[11.5px] text-[#9c8b80] tabular-nums">
                {accountLabel}
              </p>
            </div>
          </div>

          <p className="mt-4 text-[13px] leading-relaxed text-[#cbb9ac]">
            {isSignedIn
              ? 'Hệ thống sẽ lưu toàn bộ câu trả lời, từ vựng, vị trí bài học và thẻ Flashcard hiện tại lên đám mây trước khi đăng xuất. Khi đăng nhập lại, bạn sẽ tiếp tục đúng chỗ đang dừng.'
              : 'Tiến độ và vị trí bài học gần nhất vẫn được lưu cục bộ trên trình duyệt này.'}
          </p>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-[#ffe8d6]/14 px-4 py-2 text-[12.5px] font-medium text-[#e8d5c4] hover:border-[#ffe8d6]/30 hover:text-white"
            >
              Ở lại
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="rounded-xl border border-[#ffb86c]/45 bg-[#ff8a3d]/22 px-4 py-2 text-[12.5px] font-medium text-[#fff5ec] hover:bg-[#ff8a3d]/32"
            >
              {isSignedIn ? 'Lưu & Đăng xuất' : 'Khóa phiên'}
            </button>
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

export const LockedScreen: React.FC<{
  onResume: () => void;
  onSignIn?: () => void;
  lastSummary?: string;
}> = ({ onResume, onSignIn, lastSummary }) => (
  <div className="relative z-10 flex min-h-screen items-center justify-center p-6">
    <div className="curved-sidebar-shell flex w-full max-w-[360px] flex-col items-center rounded-[34px] px-8 py-10 text-center">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#ffe8d6]/22 bg-[#ffe8d6]/[0.09] text-sm font-semibold text-white">
          C
        </span>
        <span className="text-[15px] font-semibold text-[#faf3ec]">CodeXr</span>
      </div>

      <div className="mt-8">
        <MiraAvatar className="h-20 w-20" />
      </div>

      <div className="mt-4 flex items-center gap-2">
        <h1 className="text-[17px] font-medium text-white">TOEIC Workspace</h1>
        <span className="rounded-full bg-[#e8d5c4] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#1b120d]">
          STUDIO
        </span>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-[#b5a397]">
        {lastSummary || 'Tiến độ học tập của bạn đã được lưu an toàn.'}
      </p>

      {onSignIn && (
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#ffb86c]/55 bg-[#ff8a3d]/24 px-5 py-2.5 text-[13.5px] font-medium text-[#fff5ec] transition-colors hover:bg-[#ff8a3d]/34"
        >
          <FiLogIn className="h-4 w-4" />
          Đăng nhập Google &amp; Tiếp tục học
        </button>
      )}

      <button
        type="button"
        onClick={onResume}
        className={`${onSignIn ? 'mt-3' : 'mt-6'} inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#ffe8d6]/18 bg-[#180f0b]/60 px-5 py-2.5 text-[13px] font-medium text-[#e8d5c4] transition-colors hover:border-[#ffe8d6]/32 hover:text-white`}
      >
        Tiếp tục với bản lưu trên máy
      </button>
    </div>
  </div>
);
