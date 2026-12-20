import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Workspace ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0c0806] p-6 text-[#f5ece4]">
          <div className="curved-sidebar-shell w-full max-w-md rounded-[28px] p-7 text-center">
            <h1 className="text-[18px] font-semibold text-[#faf2ea]">
              Không thể tải không gian học tập
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-[#cbb9ac]">
              Đã xảy ra lỗi tạm thời khi đồng bộ dữ liệu. Tiến độ lưu cục bộ của bạn vẫn an toàn.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl border border-[#ffb86c]/50 bg-[#ff8a3d]/22 px-4 py-2 text-[13px] font-medium text-[#fff6ee] hover:bg-[#ff8a3d]/32"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
