import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { reportService } from '../services/financeService';
import { MonthlyReportData } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { Loader } from '../components/ui/Loader';
import { getApiErrorMessage } from '../services/api';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const currency = user?.currency || 'USD';

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [report, setReport] = useState<MonthlyReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await reportService.getMonthly(month);
      setReport(data);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to generate monthly report');
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [month, pushToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const blob = await reportService.downloadPdf(month);
      downloadBlob(blob, `expense-tracker-report-${month}.pdf`);
      pushToast('Monthly PDF report downloaded', 'success');
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to export PDF report'), 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadCsv = async () => {
    setDownloadingCsv(true);
    try {
      const blob = await reportService.downloadCsv(month);
      downloadBlob(blob, `expense-tracker-transactions-${month}.csv`);
      pushToast('Monthly CSV statement downloaded', 'success');
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to export CSV statement'), 'error');
    } finally {
      setDownloadingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly Financial Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Review monthly executive summaries and export archival PDF statements or CSV
            spreadsheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Report month"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <Button variant="secondary" onClick={handleDownloadCsv} isLoading={downloadingCsv}>
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={handleDownloadPdf} isLoading={downloadingPdf}>
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadReport} />
      ) : loading ? (
        <Loader label="Preparing monthly statement..." />
      ) : (
        report && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card title="Monthly Income">
                <p className="text-2xl font-bold text-emerald-600">
                  {formatCurrency(report.summary.totalIncome, currency)}
                </p>
              </Card>
              <Card title="Monthly Expenses">
                <p className="text-2xl font-bold text-rose-600">
                  {formatCurrency(report.summary.totalExpenses, currency)}
                </p>
              </Card>
              <Card title="Net Savings / Cash Flow">
                <p
                  className={`text-2xl font-bold ${
                    report.summary.netSavings >= 0 ? 'text-indigo-600' : 'text-amber-600'
                  }`}
                >
                  {formatCurrency(report.summary.netSavings, currency)}
                </p>
              </Card>
              <Card title="Savings Rate">
                <p className="text-2xl font-bold text-slate-900 dark:text-white">
                  {report.summary.savingsRate}%
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {report.summary.transactionCount} transaction(s)
                </p>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card title="Top Spending Categories" subtitle={`Period ${report.month}`}>
                {report.topCategories.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No category expenses recorded for this month.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {report.topCategories.map((cat) => (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {cat.category} ({cat.count})
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {formatCurrency(cat.total, currency)} ({cat.percentage}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{ width: `${Math.min(100, cat.percentage)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card title="Budget & Goals Snapshot">
                <div className="space-y-4">
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                      Budgets ({report.budgets.length})
                    </h3>
                    {report.budgets.length === 0 ? (
                      <p className="text-xs text-slate-500">No budgets for {report.month}.</p>
                    ) : (
                      <div className="space-y-2">
                        {report.budgets.map((b) => (
                          <div key={b._id} className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {b.category}
                            </span>
                            <span>
                              {formatCurrency(b.spent, currency)} /{' '}
                              {formatCurrency(b.limit, currency)} ({b.percentUsed}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <h3 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                      Savings Goals ({report.goals.length})
                    </h3>
                    {report.goals.length === 0 ? (
                      <p className="text-xs text-slate-500">No active savings goals.</p>
                    ) : (
                      <div className="space-y-2">
                        {report.goals.map((g) => (
                          <div key={g._id} className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {g.title}
                            </span>
                            <span>
                              {formatCurrency(g.currentAmount, currency)} /{' '}
                              {formatCurrency(g.targetAmount, currency)} ({g.completionPercentage}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </div>

            <Card
              title="Transaction Statement"
              subtitle={`All ${report.transactions.length} transactions in ${report.month}`}
              action={<FileText className="h-4 w-4 text-slate-400" />}
            >
              {report.transactions.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No transactions recorded for {report.month}.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                      <tr>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Title</th>
                        <th className="py-2 pr-4">Category</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {report.transactions.map((tx) => (
                        <tr key={tx._id}>
                          <td className="py-2.5 pr-4 text-slate-500">{formatDate(tx.date)}</td>
                          <td className="py-2.5 pr-4 capitalize">{tx.type}</td>
                          <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">
                            {tx.title}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-500">{tx.category}</td>
                          <td
                            className={`py-2.5 text-right font-semibold ${
                              tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : '-'}
                            {formatCurrency(tx.amount, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )
      )}
    </div>
  );
};

export default ReportsPage;
