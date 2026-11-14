import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';

export const metadata: Metadata = {
  title: 'Qwen 3.8 27B Chat Studio',
  description:
    'ChatGPT & Gemini-level conversational AI interface with context persistence and Kaggle Ngrok tunnel integration.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#090c12] text-zinc-100 min-h-screen overflow-hidden font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
