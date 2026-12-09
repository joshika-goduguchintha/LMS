import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  FiBarChart2,
  FiDownload,
  FiFileText,
  FiTrendingUp,
  FiBook,
  FiDollarSign,
  FiRepeat,
} from 'react-icons/fi';

export default function Reports() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      setLoading(true);
      const res = await api.getReportOverview();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to generate library reports');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (type, format) => {
    try {
      setExporting(true);
      const blob = format === 'csv' ? await api.exportCSV(type) : await api.exportPDF(type);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `library_${type}_report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Export failed: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Reports & Intelligence</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Export circulation metrics, inventory audits, and overdue statements.</p>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Export Actions Card */}
      <div className="card" style={{ padding: 24, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Export Data Files</h2>
        <div className="grid grid-3" style={{ gap: 16 }}>
          <div style={{ border: '1px solid var(--gray-200)', borderRadius: 8, padding: 16 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>Books Catalog</h3>
            <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 14 }}>Complete inventory catalog including ISBN and availability.</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => handleExport('books', 'csv')}
                className="btn btn-sm btn-secondary"
                disabled={exporting}
              >
                <FiDownload /> CSV
              </button>
              <button
                onClick={() => handleExport('books', 'pdf')}
                className="btn btn-sm btn-primary"
                disabled={exporting}
              >
                <FiFileText /> PDF
              </button>
            </div>
          </div>

          <div style={{ border: '1px solid var(--gray-200)', borderRadius: 8, padding: 16 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>Circulation & Loans</h3>
            <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 14 }}>Historical and active book loans with return stamps.</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => handleExport('loans', 'csv')}
                className="btn btn-sm btn-secondary"
                disabled={exporting}
              >
                <FiDownload /> CSV
              </button>
              <button
                onClick={() => handleExport('loans', 'pdf')}
                className="btn btn-sm btn-primary"
                disabled={exporting}
              >
                <FiFileText /> PDF
              </button>
            </div>
          </div>

          <div style={{ border: '1px solid var(--gray-200)', borderRadius: 8, padding: 16 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>Fines & Revenue</h3>
            <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 14 }}>Collected fines, outstanding balances, and waiver logs.</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => handleExport('fines', 'csv')}
                className="btn btn-sm btn-secondary"
                disabled={exporting}
              >
                <FiDownload /> CSV
              </button>
              <button
                onClick={() => handleExport('fines', 'pdf')}
                className="btn btn-sm btn-primary"
                disabled={exporting}
              >
                <FiFileText /> PDF
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Insights */}
      <div className="grid grid-2" style={{ gap: 24 }}>
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Most Borrowed Books</h2>
          {data?.popularBooks?.length === 0 ? (
            <p style={{ color: 'var(--gray-500)', fontSize: 14 }}>No borrowing history recorded yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th style={{ textAlign: 'right' }}>Total Borrows</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.popularBooks?.map((b, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 500 }}>{b.title}</td>
                      <td>
                        <span className="badge badge-info">{b.category || 'General'}</span>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--primary-color)' }}>
                        {b.borrow_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Overdue Summary</h2>
          {data?.overdueLoans?.length === 0 ? (
            <p style={{ color: 'var(--gray-500)', fontSize: 14 }}>Great news! No loans are currently overdue.</p>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Book</th>
                    <th>Borrower</th>
                    <th>Days Overdue</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.overdueLoans?.map((l, i) => {
                    const days = Math.max(
                      1,
                      Math.floor((new Date() - new Date(l.due_date)) / (1000 * 60 * 60 * 24))
                    );
                    return (
                      <tr key={i}>
                        <td style={{ fontWeight: 500 }}>{l.title}</td>
                        <td>{l.member_name}</td>
                        <td>
                          <span className="badge badge-error">{days} days</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
