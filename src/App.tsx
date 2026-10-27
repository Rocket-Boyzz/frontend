import { Link, Route, Routes } from 'react-router';

function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-6 text-stone-900">
      <div className="max-w-xl rounded-2xl border border-stone-200 bg-white p-10 shadow-sm">
        <p className="text-sm font-semibold text-emerald-700">내일의 장 · Frontend</p>
        <h1 className="mt-3 text-3xl font-bold">프론트엔드 환경 설정</h1>
        <p className="mt-4 leading-7 text-stone-600">이제 기능별 화면을 만들어 보세요.</p>
      </div>
    </main>
  );
}

function NotFound() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">페이지를 찾을 수 없습니다.</h1>
      <Link className="mt-4 inline-block text-emerald-700 underline" to="/">
        홈으로 돌아가기
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
