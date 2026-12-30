import {Component, type ErrorInfo, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{children: ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false, message: ''};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unknown rendering error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Vanguard render error:', error, info);
  }

  handleReset = () => {
    try {
      localStorage.clear();
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#0B0D0F] text-[#ECEEF0] p-6 flex flex-col justify-center gap-4">
          <h1 className="text-xl font-bold text-[#E59A24]">Vanguard — พบข้อผิดพลาดขณะแสดงผล</h1>
          <p className="text-sm text-[#939CA5] font-mono break-words">{this.state.message}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-lg bg-[#E59A24] text-[#0B0D0F] text-sm font-semibold cursor-pointer"
            >
              โหลดหน้าจอใหม่
            </button>
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[44px] px-5 rounded-lg bg-[#1B2025] border border-white/15 text-sm font-medium text-[#ECEEF0] cursor-pointer"
            >
              ล้างค่าที่บันทึกและเริ่มใหม่
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  rootEl.setAttribute('data-vanguard-mounted', '1');
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>,
  );
}
