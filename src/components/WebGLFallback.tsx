import React from 'react';
import { RotateCcw } from 'lucide-react';

interface WebGLFallbackProps {
  reason: string;
  onRetry?: () => void;
}

export const WebGLFallback: React.FC<WebGLFallbackProps> = ({ reason, onRetry }) => {
  return (
    <div className="w-full h-full flex items-center justify-center bg-black p-6 text-white">
      <div className="max-w-md w-full bg-[#080808] border border-white/15 rounded-[2px] p-6">
        <h1 className="text-base font-mono uppercase tracking-[0.16em] text-white mb-2">
          WebGL 2 Unavailable
        </h1>
        <p className="text-xs text-neutral-400 leading-relaxed mb-4">
          Enable hardware acceleration in a WebGL 2 compatible browser to run the 3D viewport.
        </p>
        <div className="bg-black border border-white/12 rounded-[2px] p-3 font-mono text-[11px] text-neutral-400 mb-5">
          {reason}
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-[11px] font-mono uppercase tracking-wider bg-white hover:bg-neutral-200 text-black font-semibold rounded-[2px] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry
          </button>
        )}
      </div>
    </div>
  );
};
