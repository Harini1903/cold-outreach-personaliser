import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  History,
  MailPlus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { TableSkeleton } from '../components/Loading';
import { useNotification } from '../hooks/useNotification';
import { ApiClientError, outreachApi } from '../services/api';
import type { EmailHistoryItem } from '../types/outreach';
import { formatDateTime, formatShortDate } from '../utils/emailParser';

const PAGE_LIMIT = 20;

export default function EmailHistory() {
  const navigate = useNavigate();
  const location = useLocation();
  const { notify } = useNotification();

  const [items, setItems] = useState<EmailHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<EmailHistoryItem | null>(null);
  const [copiedField, setCopiedField] = useState<'email' | 'followUp' | null>(null);

  const loadHistory = useCallback(async (pageSkip: number) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await outreachApi.getHistory(pageSkip, PAGE_LIMIT);
      setItems(response.items);
      setTotal(response.total);
      setHasMore(response.hasMore);
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to load email history from the backend.';
      setErrorMessage(message);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory(skip);
  }, [skip, loadHistory]);

  // Support deep-linking a selected item from Dashboard
  useEffect(() => {
    const state = location.state as { selectedId?: number | string } | null;
    if (state?.selectedId !== undefined && items.length > 0) {
      const match = items.find((item) => String(item.id) === String(state.selectedId));
      if (match) {
        setSelectedItem(match);
      }
    }
  }, [location.state, items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.company.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  async function copyContent(text: string, type: 'email' | 'followUp', label: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(type);
      notify({
        type: 'success',
        title: 'Copied to clipboard',
        message: `${label} copied.`,
        durationMs: 2500,
      });
      window.setTimeout(() => {
        setCopiedField((curr) => (curr === type ? null : curr));
      }, 2000);
    } catch {
      notify({
        type: 'error',
        title: 'Copy unavailable',
        message: 'Clipboard access was blocked by your browser.',
      });
    }
  }

  const pageNumber = Math.floor(skip / PAGE_LIMIT) + 1;
  const startRange = items.length === 0 ? 0 : skip + 1;
  const endRange = skip + items.length;

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900">
            Email Generation History
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Browse generated outreach emails, inspect full email copy and follow-ups, or schedule a calendar event.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search prospect or company..."
              aria-label="Search by prospect name or company"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void loadHistory(skip)}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw
              className={`h-4 w-4 text-slate-500 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-medium">Unable to load history</p>
              <p className="mt-0.5 text-red-800">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadHistory(skip)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-800 hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table / Skeleton / Empty State */}
      {isLoading ? (
        <TableSkeleton rows={7} />
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center shadow-2xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <History className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
            {searchQuery ? 'No matching email records' : 'No email history found'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            {searchQuery
              ? `No records on this page matched "${searchQuery}". Try clearing your search filter.`
              : 'Generated outreach emails stored by your backend will appear here.'}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear Search
              </button>
            ) : (
              <Link
                to="/generate"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <MailPlus className="h-4 w-4" aria-hidden="true" />
                <span>Generate First Email</span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Prospect Name
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Job Title
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Company
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Email Subject
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Tone
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    AI Provider
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Generated Date
                  </th>
                  <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                    View Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {item.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-[180px] truncate">
                      {item.jobTitle}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {item.company}
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-[260px] truncate">
                      {item.subject}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {item.tone}
                    </td>
                    <td className="px-4 py-3 font-medium text-indigo-700 whitespace-nowrap">
                      {item.aiProvider}
                    </td>
                    <td className="px-4 py-3 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(item.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-600 tabular-nums">
              Showing {startRange}–{endRange}
              {total >= endRange ? ` of ${total}` : ''} · Page {pageNumber}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSkip((prev) => Math.max(0, prev - PAGE_LIMIT))}
                disabled={skip === 0 || isLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => setSkip((prev) => prev + PAGE_LIMIT)}
                disabled={!hasMore || isLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Details Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-detail-title"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <h3
                  id="history-detail-title"
                  className="font-display text-lg font-semibold text-slate-900 truncate"
                >
                  {selectedItem.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedItem.jobTitle} at {selectedItem.company}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{selectedItem.tone}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-medium text-indigo-700">
                    {selectedItem.aiProvider} ({selectedItem.aiModel})
                  </span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">ID #{selectedItem.id}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close email details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
              <div className="px-6 py-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Subject Line
                </p>
                <p className="mt-1.5 text-sm font-medium text-slate-900">
                  {selectedItem.subject}
                </p>
              </div>

              <div className="px-6 py-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Email Body
                </p>
                <div className="mt-2 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">
                  {selectedItem.body || 'No email body available.'}
                </div>
              </div>

              <div className="bg-slate-50/60 px-6 py-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Follow-up Message
                </p>
                <div className="mt-2 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">
                  {selectedItem.followUp || 'No follow-up message available.'}
                </div>
              </div>

              <div className="px-6 py-3 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Generated: <span className="tabular-nums">{formatDateTime(selectedItem.createdAt)}</span>
                </span>
                {selectedItem.senderName && (
                  <span>
                    Sender: {selectedItem.senderName}
                    {selectedItem.senderCompany ? ` (${selectedItem.senderCompany})` : ''}
                  </span>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void copyContent(
                      `Subject: ${selectedItem.subject}\n\n${selectedItem.body}`,
                      'email',
                      'Generated email'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedField === 'email' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  )}
                  <span>Copy Generated Email</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void copyContent(
                      selectedItem.followUp,
                      'followUp',
                      'Follow-up message'
                    )
                  }
                  disabled={!selectedItem.followUp}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {copiedField === 'followUp' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  )}
                  <span>Copy Follow-up</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  navigate('/calendar', {
                    state: {
                      emailHistoryId: selectedItem.id,
                      prospectName: selectedItem.name,
                      company: selectedItem.company,
                      subject: selectedItem.subject,
                    },
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
              >
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Schedule Follow-up</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
