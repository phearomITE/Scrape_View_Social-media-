import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { isContentPulseView } from './views.js';
import { fetchPublicVideoMetrics, generateCompetitorSummary, generateMarketingAi } from '../lib/api.js';
import { readEventWorkbook } from './eventWorkbook.js';
import dashboardHtml from './content-pulse.html?raw';
import dashboardStyles from './dashboard.css?raw';
import analysisScript from './analysis.js?raw';
import analysisStyles from './analysis.css?raw';

export default function ContentPulsePage({ view, onViewChange, ownerEmail, brightData, onPostTracked }) {
  const frameRef = useRef(null);
  const selectedLookups = useRef(new Set());
  const reduceMotion = useReducedMotion();
  const storageKey = `content-pulse:${ownerEmail}`;
  const [storageError, setStorageError] = useState(false);
  const [documentHtml] = useState(() => {
    let savedState = null;
    try {
      savedState = localStorage.getItem(storageKey);
    } catch {
      // The analytics page can still start with an empty account.
    }

    const initialState = JSON.stringify({ savedState, view }).replace(/</g, '\\u003c');
    return dashboardHtml
      .replace('/* ContentPulse styles */', () => dashboardStyles + '\n' + analysisStyles)
      .replace('/* Analysis pages */', () => analysisScript)
      .replace('/* Dashboard state */', () => `const initialState = ${initialState};`);
  });

  useEffect(() => {
    function receiveMessage(event) {
      if (event.source !== frameRef.current?.contentWindow || event.origin !== 'null') return;

      if (event.data?.type === 'content-pulse:marketing-ai' && event.ports.length === 1) {
        const [port] = event.ports;
        generateMarketingAi(event.data.metrics)
          .then(result => port.postMessage(result))
          .catch(error => port.postMessage({ error: error.message || 'AI report unavailable.' }))
          .finally(() => port.close());
        return;
      }

      if (event.data?.type === 'content-pulse:competitor-summary' && event.ports.length === 1) {
        const [port] = event.ports;
        generateCompetitorSummary(event.data.metrics)
          .then(result => port.postMessage(result))
          .catch(error => port.postMessage({ error: error.status === 404
            ? 'AI requires the updated production Worker.' : error.message }))
          .finally(() => port.close());
        return;
      }

      if (event.data?.type === 'content-pulse:read-event-workbook' && event.ports.length === 1) {
        const [port] = event.ports;
        readEventWorkbook(event.data.buffer)
          .then(rows => port.postMessage({ rows }))
          .catch(error => port.postMessage({ error: error.message }))
          .finally(() => port.close());
        return;
      }

      if (event.data?.type === 'content-pulse:video-metrics' &&
          typeof event.data.url === 'string' && event.ports.length === 1) {
        const [port] = event.ports;
        const controller = new AbortController();
        selectedLookups.current.add(controller);
        const timeout = setTimeout(() => controller.abort(), 30_000);
        fetchPublicVideoMetrics(event.data.url, {
          signal: controller.signal
        })
          .then(metrics => {
            port.postMessage({ metrics });
          })
          .catch(error => port.postMessage({
            error: controller.signal.aborted
              ? 'No result within 30 seconds. Try again or enter the metrics manually.'
              : error.message
          }))
          .finally(() => {
            clearTimeout(timeout);
            selectedLookups.current.delete(controller);
            port.close();
          });
        return;
      }

      if (event.data?.type === 'content-pulse:view-change' && isContentPulseView(event.data.view)) {
        onViewChange(event.data.view);
      }

      if (event.data?.type === 'content-pulse:save' && typeof event.data.state === 'string') {
        try {
          localStorage.setItem(storageKey, event.data.state);
          setStorageError(false);
        } catch {
          setStorageError(true);
        }
      }
    }

    window.addEventListener('message', receiveMessage);
    return () => window.removeEventListener('message', receiveMessage);
  }, [brightData, onPostTracked, onViewChange, storageKey]);

  useEffect(() => {
    const pending = selectedLookups.current;
    return () => {
      pending.forEach(controller => controller.abort());
    };
  }, []);

  function showSelectedView() {
    frameRef.current?.contentWindow?.postMessage({ type: 'content-pulse:select-view', view }, '*');
  }

  useEffect(() => {
    frameRef.current?.contentWindow?.postMessage({ type: 'content-pulse:select-view', view }, '*');
  }, [view]);

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.24, ease: 'easeOut' }}
    >
      <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">ContentPulse events and brands are saved in this browser. Link Extractor posts and usage reports are stored on the server.</p>
      {storageError && (
        <p role="alert" className="mb-2 text-sm text-rose-600">
          ContentPulse could not save your changes to this browser.
        </p>
      )}
      <iframe
        ref={frameRef}
        title="ContentPulse weekly content and competitor analytics"
        sandbox="allow-scripts allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox"
        srcDoc={documentHtml}
        onLoad={showSelectedView}
        className="block h-[calc(100dvh-7rem)] min-h-[25rem] w-full rounded-2xl border border-slate-200 bg-[#f4f7f5] shadow-sm dark:border-white/10 sm:h-[calc(100dvh-8rem)]"
      />
    </motion.div>
  );
}
