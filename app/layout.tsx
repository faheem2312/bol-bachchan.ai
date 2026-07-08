import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BolBachchan.ai — Local Pronunciation Coach',
  description: 'Upload or record 30–45s of English speech and get instant AI pronunciation feedback.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-gradient-to-br from-emerald-400 via-green-400 to-lime-300 bg-fixed bg-no-repeat text-stone-900 font-body antialiased min-h-screen relative overflow-x-hidden">
        {/* Abstract glowing mesh elements in the background to add premium depth, fixed to screen bounds */}
        <div className="fixed top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-300/40 blur-[120px] pointer-events-none" />
        <div className="fixed bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-lime-300/40 blur-[120px] pointer-events-none" />
        <div className="relative z-10">
          {children}
        </div>
      </body>
    </html>
  );
}
