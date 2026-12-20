import React from 'react';
import { FiLoader, FiSquare, FiVolume2 } from 'react-icons/fi';
import { useVocabAudio } from './AudioProvider';
import { formatTextForSpeech } from '../utils/speechFormat';

interface AudioButtonProps {
  text: string;
  keyId?: string;
  size?: 'xs' | 'sm' | 'md';
  label?: string;
  className?: string;
}

export const AudioButton: React.FC<AudioButtonProps> = ({
  text,
  keyId,
  size = 'sm',
  label,
  className = '',
}) => {
  const { activeKey, status, play } = useVocabAudio();
  const cleanText = formatTextForSpeech(text);
  const resolvedKey = keyId ?? cleanText.toLowerCase();
  const isCurrent = Boolean(cleanText) && activeKey === resolvedKey;
  const isLoading = isCurrent && status === 'loading';
  const isPlaying = isCurrent && status === 'playing';

  if (!cleanText) return null;

  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 rounded-md'
      : size === 'md'
        ? 'h-9 px-3.5 gap-1.5 rounded-xl text-[12.5px] font-medium'
        : 'h-7 w-7 rounded-lg';

  const iconClass = size === 'xs' ? 'h-3 w-3' : size === 'md' ? 'h-3.5 w-3.5' : 'h-3.5 w-3.5';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void play(cleanText, resolvedKey);
      }}
      disabled={false}
      aria-label={
        isLoading
          ? `Loading audio for ${cleanText}`
          : isPlaying
            ? `Stop audio for ${cleanText}`
            : `Listen to ${cleanText}`
      }
      title={isPlaying ? 'Stop audio' : `Pronounce "${cleanText}"`}
      data-audio-state={isLoading ? 'loading' : isPlaying ? 'playing' : 'idle'}
      className={`inline-flex shrink-0 items-center justify-center border transition-colors ${sizeClass} ${
        isPlaying
          ? 'border-[#3de0d6]/65 bg-[#3de0d6]/18 text-[#c2f8f4]'
          : isLoading
            ? 'border-[#ffb86c]/55 bg-[#ff8a3d]/18 text-[#ffd9b3]'
            : 'border-[#ffe8d6]/12 bg-[#140c09]/55 text-[#cbb9ac] hover:border-[#ffb86c]/45 hover:bg-[#ff8a3d]/14 hover:text-[#fff4ea]'
      } ${className}`}
    >
      {isLoading ? (
        <FiLoader className={`${iconClass} animate-spin`} aria-hidden="true" />
      ) : isPlaying ? (
        <FiSquare className={`${iconClass} fill-current`} aria-hidden="true" />
      ) : (
        <FiVolume2 className={iconClass} aria-hidden="true" />
      )}
      {label && <span>{isLoading ? 'Loading…' : isPlaying ? 'Stop' : label}</span>}
    </button>
  );
};
