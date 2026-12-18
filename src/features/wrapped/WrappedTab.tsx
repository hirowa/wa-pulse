import { Sparkles, Clock, Award, Calendar, Smile, MessageCircle } from 'lucide-react';
import type { WrappedSummary } from '../../types/analytics';

interface WrappedTabProps {
  chatName: string;
  wrapped: WrappedSummary;
  isDark?: boolean;
}

export function WrappedTab({ chatName, wrapped, isDark = true }: WrappedTabProps) {
  const cardCls = isDark
    ? 'rounded-xl border border-white/10 bg-black/25 p-4 backdrop-blur'
    : 'rounded-xl border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div
        className={`relative overflow-hidden rounded-2xl border p-8 ${
          isDark
            ? 'border-emerald-500/30 bg-gradient-to-br from-[#0f2419] via-[#0f1620] to-[#0c1a2b] shadow-2xl'
            : 'border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-sky-50 shadow-sm'
        }`}
      >
        <div
          className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-widest ${
            isDark ? 'text-emerald-400' : 'text-emerald-600'
          }`}
        >
          <Sparkles className="h-4 w-4" /> WhatsApp Wrapped
        </div>
        <h2
          className={`mt-2 text-3xl font-extrabold tracking-tight ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          {chatName}
        </h2>
        <p className={`mt-1 text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          {wrapped.totalMessages.toLocaleString()} messages across{' '}
          {wrapped.totalDays.toLocaleString()} active days (~
          {wrapped.estimatedReadingHours.toFixed(1)} hours of reading)
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className={cardCls}>
            <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-emerald-300' : 'text-emerald-600'}`}>
              <Award className="h-4 w-4" /> Top Chatter
            </div>
            <p className={`mt-2 truncate text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {wrapped.topChatter ?? 'N/A'}
            </p>
          </div>

          <div className={cardCls}>
            <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-sky-300' : 'text-sky-600'}`}>
              <Calendar className="h-4 w-4" /> Busiest Day Ever
            </div>
            <p className={`mt-2 text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {wrapped.busiestDate}
            </p>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {wrapped.busiestDateCount.toLocaleString()} messages
            </p>
          </div>

          <div className={cardCls}>
            <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-amber-300' : 'text-amber-600'}`}>
              <Clock className="h-4 w-4" /> Peak Rhythm
            </div>
            <p className={`mt-2 text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {wrapped.peakWeekday}s @ {String(wrapped.peakHour).padStart(2, '0')}:00
            </p>
          </div>

          <div className={cardCls}>
            <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
              <Smile className="h-4 w-4" /> Signature Emoji &amp; Word
            </div>
            <p className={`mt-2 text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {wrapped.topEmoji ?? '—'}{' '}
              <span className={`ml-2 text-lg ${isDark ? 'text-emerald-300' : 'text-emerald-600'}`}>
                "{wrapped.topWord ?? '—'}"
              </span>
            </p>
          </div>

          <div className={cardCls}>
            <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-violet-300' : 'text-violet-600'}`}>
              <MessageCircle className="h-4 w-4" /> Fastest Responder
            </div>
            <p className={`mt-2 truncate text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {wrapped.fastestResponder ?? 'N/A'}
            </p>
            {wrapped.fastestResponseMinutes !== null && (
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {wrapped.fastestResponseMinutes.toFixed(1)} min median reply
              </p>
            )}
          </div>

          <div className={cardCls}>
            <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-cyan-300' : 'text-cyan-600'}`}>
              <Sparkles className="h-4 w-4" /> Conversation Starter
            </div>
            <p className={`mt-2 truncate text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {wrapped.conversationStarter ?? 'N/A'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
