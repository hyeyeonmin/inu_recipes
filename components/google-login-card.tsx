"use client";

import React from "react";

interface GoogleLoginCardProps {
  onGoogleLogin?: () => void;
  onClose?: () => void;
}

export function GoogleLoginCard({
  onGoogleLogin,
  onClose,
}: GoogleLoginCardProps) {
  return (
    <div className="w-full max-w-sm rounded-2xl border border-[#f3e8c8] bg-white shadow-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#f3e8c8] bg-[#fffbeb] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src="/image.png"
            alt="털어먹자 로고"
            className="w-7 h-7 rounded-xl object-cover shadow-2xs"
          />
          <span className="text-sm font-bold text-slate-900">털어먹자!</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-sm cursor-pointer"
            aria-label="닫기"
          >
            ✕
          </button>
        )}
      </div>

      <div className="p-6 text-center space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-slate-900">
            간편하게 시작하기
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            식재료 우선 소진 레시피 추천 서비스
            <br />
            Google 계정으로 바로 로그인하세요.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoogleLogin}
          className="w-full h-11 px-4 rounded-xl border border-[#f3e8c8] bg-white hover:bg-[#fffbeb] text-sm font-medium text-slate-800 shadow-2xs flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>Google로 계속하기</span>
        </button>

        <p className="text-[11px] text-slate-400">
          별도의 회원가입 없이 Google 계정으로 이용 가능합니다.
        </p>
      </div>
    </div>
  );
}
