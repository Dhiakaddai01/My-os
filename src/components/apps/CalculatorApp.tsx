import React, { useCallback, useEffect, useState } from 'react';
import { Delete } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

export const CalculatorApp: React.FC<{ windowId?: string }> = () => {
  const { settings } = useOS();
  const s = useStrings(settings.language);

  const [display, setDisplay] = useState('0');
  const [prevValue, setPrevValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const compute = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '×':
        return a * b;
      case '÷':
        return b === 0 ? NaN : a / b;
      default:
        return b;
    }
  };

  const formatNum = (val: number): string => {
    if (!Number.isFinite(val)) return 'Error';
    const rounded = Math.round(val * 1e10) / 1e10;
    return String(rounded);
  };

  const inputDigit = useCallback(
    (digit: string) => {
      if (waitingForOperand || display === 'Error') {
        setDisplay(digit);
        setWaitingForOperand(false);
      } else {
        setDisplay(display === '0' ? digit : display + digit);
      }
    },
    [display, waitingForOperand],
  );

  const inputDot = useCallback(() => {
    if (waitingForOperand || display === 'Error') {
      setDisplay('0.');
      setWaitingForOperand(false);
    } else if (!display.includes('.')) {
      setDisplay(display + '.');
    }
  }, [display, waitingForOperand]);

  const clearAll = useCallback(() => {
    setDisplay('0');
    setPrevValue(null);
    setOperator(null);
    setWaitingForOperand(false);
  }, []);

  const backspace = useCallback(() => {
    if (waitingForOperand || display === 'Error') return;
    setDisplay(display.length <= 1 ? '0' : display.slice(0, -1));
  }, [display, waitingForOperand]);

  const handleOperator = useCallback(
    (nextOp: string) => {
      const current = parseFloat(display);
      if (Number.isNaN(current)) return;

      if (prevValue === null) {
        setPrevValue(current);
      } else if (operator && !waitingForOperand) {
        const result = compute(prevValue, current, operator);
        const formatted = formatNum(result);
        setDisplay(formatted);
        setPrevValue(Number.isFinite(result) ? result : null);
      }

      setOperator(nextOp);
      setWaitingForOperand(true);
    },
    [display, operator, prevValue, waitingForOperand],
  );

  const handleEquals = useCallback(() => {
    if (operator === null || prevValue === null) return;
    const current = parseFloat(display);
    if (Number.isNaN(current)) return;
    const result = compute(prevValue, current, operator);
    const formatted = formatNum(result);
    setHistory((prev) => [`${prevValue} ${operator} ${current} = ${formatted}`, ...prev].slice(0, 12));
    setDisplay(formatted);
    setPrevValue(null);
    setOperator(null);
    setWaitingForOperand(true);
  }, [display, operator, prevValue]);

  const handlePercent = () => {
    const val = parseFloat(display);
    if (!Number.isNaN(val)) setDisplay(formatNum(val / 100));
  };

  const handleToggleSign = () => {
    const val = parseFloat(display);
    if (!Number.isNaN(val) && val !== 0) setDisplay(formatNum(-val));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') {
        return;
      }
      if (/^[0-9]$/.test(e.key)) inputDigit(e.key);
      else if (e.key === '.') inputDot();
      else if (e.key === '+') handleOperator('+');
      else if (e.key === '-') handleOperator('-');
      else if (e.key === '*') handleOperator('×');
      else if (e.key === '/') {
        e.preventDefault();
        handleOperator('÷');
      } else if (e.key === 'Enter' || e.key === '=') handleEquals();
      else if (e.key === 'Backspace') backspace();
      else if (e.key === 'Escape') clearAll();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inputDigit, inputDot, handleOperator, handleEquals, backspace, clearAll]);

  const btnBase =
    'h-12 rounded-xl text-base font-medium flex items-center justify-center transition-colors cursor-pointer active:scale-95';
  const btnNum =
    `${btnBase} bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-mono-tabular`;
  const btnFn =
    `${btnBase} bg-slate-200/80 hover:bg-slate-300/80 dark:bg-slate-700/70 dark:hover:bg-slate-600/70 text-slate-800 dark:text-slate-100`;

  return (
    <div dir="ltr" className="flex flex-col h-full p-4 gap-3 bg-white dark:bg-slate-900">
      {/* Display */}
      <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between min-h-[104px]">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => setShowHistory((p) => !p)}
            className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {s.calcHistory} ({history.length})
          </button>
          <span className="font-mono-tabular">
            {prevValue !== null && operator ? `${prevValue} ${operator}` : ''}
          </span>
        </div>
        <div className="text-right font-mono-tabular text-3xl font-semibold text-slate-900 dark:text-white truncate mt-2">
          {display}
        </div>
      </div>

      {showHistory ? (
        <div className="flex-1 overflow-y-auto os-scroll rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {s.calcHistory}
            </span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-xs text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                {s.calcClearHistory}
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">{s.calcEmptyHistory}</p>
          ) : (
            <div className="space-y-1.5 font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
              {history.map((item, i) => (
                <div key={i} className="py-1 border-b border-slate-100 dark:border-slate-800 text-right">
                  {item}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2 flex-1 content-end">
          <button type="button" onClick={clearAll} className={btnFn}>AC</button>
          <button type="button" onClick={handleToggleSign} className={btnFn}>±</button>
          <button type="button" onClick={handlePercent} className={btnFn}>%</button>
          <button
            type="button"
            onClick={() => handleOperator('÷')}
            className={`${btnBase} text-white`}
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            ÷
          </button>

          {['7', '8', '9'].map((d) => (
            <button key={d} type="button" onClick={() => inputDigit(d)} className={btnNum}>{d}</button>
          ))}
          <button
            type="button"
            onClick={() => handleOperator('×')}
            className={`${btnBase} text-white`}
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            ×
          </button>

          {['4', '5', '6'].map((d) => (
            <button key={d} type="button" onClick={() => inputDigit(d)} className={btnNum}>{d}</button>
          ))}
          <button
            type="button"
            onClick={() => handleOperator('-')}
            className={`${btnBase} text-white`}
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            −
          </button>

          {['1', '2', '3'].map((d) => (
            <button key={d} type="button" onClick={() => inputDigit(d)} className={btnNum}>{d}</button>
          ))}
          <button
            type="button"
            onClick={() => handleOperator('+')}
            className={`${btnBase} text-white`}
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            +
          </button>

          <button type="button" onClick={() => inputDigit('0')} className={btnNum}>0</button>
          <button type="button" onClick={inputDot} className={btnNum}>.</button>
          <button type="button" onClick={backspace} className={btnFn} aria-label="Backspace">
            <Delete className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleEquals}
            className={`${btnBase} bg-slate-900 dark:bg-white text-white dark:text-slate-900`}
          >
            =
          </button>
        </div>
      )}
    </div>
  );
};
