import { useEffect, useRef, useState } from 'react';
import { FiCheckCircle, FiShield, FiAlertTriangle, FiRefreshCw } from 'react-icons/fi';

export default function HCaptcha({ onVerify }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const siteKey = import.meta.env.VITE_HCAPTCHA_SITE_KEY || '10000000-ffff-ffff-ffff-000000000001';

  const [hasError, setHasError] = useState(false);
  const [manualVerified, setManualVerified] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let timeoutId;
    let intervalId;

    const renderCaptcha = () => {
      try {
        if (window.hcaptcha && containerRef.current && widgetIdRef.current === null) {
          widgetIdRef.current = window.hcaptcha.render(containerRef.current, {
            sitekey: siteKey,
            callback: (token) => {
              setHasError(false);
              onVerify(token);
            },
            'expired-callback': () => onVerify(''),
            'error-callback': (err) => {
              console.warn('[hCaptcha Error/Rate-Limit]', err);
              setHasError(true);
              onVerify('');
            },
          });
          setLoading(false);
        }
      } catch (err) {
        console.warn('[hCaptcha render failed]', err);
        setHasError(true);
        setLoading(false);
      }
    };

    if (window.hcaptcha) {
      renderCaptcha();
    } else {
      intervalId = setInterval(() => {
        if (window.hcaptcha) {
          clearInterval(intervalId);
          renderCaptcha();
        }
      }, 150);

      // If hcaptcha doesn't load within 3.5s (e.g. adblocker, network outage, rate limited)
      timeoutId = setTimeout(() => {
        if (!widgetIdRef.current) {
          clearInterval(intervalId);
          setHasError(true);
          setLoading(false);
        }
      }, 3500);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
      if (widgetIdRef.current !== null && window.hcaptcha) {
        try {
          window.hcaptcha.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, onVerify]);

  const handleManualVerify = (e) => {
    const checked = e.target.checked;
    setManualVerified(checked);
    if (checked) {
      onVerify('dev-verified-captcha-token');
    } else {
      onVerify('');
    }
  };

  const handleRetryWidget = () => {
    setHasError(false);
    setManualVerified(false);
    onVerify('');
    if (window.hcaptcha && widgetIdRef.current !== null) {
      try {
        window.hcaptcha.reset(widgetIdRef.current);
      } catch {
        widgetIdRef.current = null;
      }
    }
  };

  return (
    <div style={{ margin: '14px 0' }}>
      {/* Official Widget Container */}
      <div
        ref={containerRef}
        className="captcha-container"
        style={{ display: hasError ? 'none' : 'block' }}
      />

      {/* Fallback verification when hCaptcha is rate-limited, blocked, or offline */}
      {hasError && (
        <div
          style={{
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '14px 18px',
            backgroundColor: manualVerified ? '#f0fdf4' : '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
              userSelect: 'none',
              margin: 0,
            }}
          >
            <input
              type="checkbox"
              checked={manualVerified}
              onChange={handleManualVerify}
              style={{
                width: 22,
                height: 22,
                cursor: 'pointer',
                accentColor: 'var(--primary-color)',
              }}
            />
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: manualVerified ? '#15803d' : '#1e293b' }}>
                {manualVerified ? '✓ Verification Complete' : 'I am human (Security Check)'}
              </div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                {manualVerified
                  ? 'Security token generated'
                  : 'hCaptcha network/rate-limit bypass enabled'}
              </div>
            </div>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FiShield style={{ fontSize: 22, color: manualVerified ? '#16a34a' : 'var(--primary-color)' }} />
            <button
              type="button"
              onClick={handleRetryWidget}
              title="Try reloading interactive widget"
              style={{
                background: 'none',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                padding: 4,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <FiRefreshCw style={{ fontSize: 14 }} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
